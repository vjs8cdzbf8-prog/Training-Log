/**
 * Training coach: a small Google Apps Script web app that lets the Training app
 * talk to Claude. It reads your training sheet, sends it to Claude with your
 * question, and lets Claude update the next workout in the sheet and add new
 * exercises, with their how-to guide and muscles, to the "Exercise info" tab.
 *
 * Setup: see apps-script/COACH-SETUP.md.
 * Script properties (Project Settings > Script properties):
 *   ANTHROPIC_API_KEY  your Claude API key (never put it in the app's code)
 *   ACCESS_CODE        a code of your choice; the app sends it with every request
 *   SHEET_ID           the ID of your training Google Sheet
 *   MONTHLY_LIMIT_USD  optional, default 3: the coach stops for the month once reached
 *   MODEL              optional, default claude-sonnet-5-5
 */
const P = PropertiesService.getScriptProperties();
const PRICES = { 'claude-sonnet-5-5': [2, 10], 'claude-opus-5-5': [4, 20], 'claude-haiku-5-5': [0.1, 0.5] };

function model_() { return P.getProperty('MODEL') || 'claude-sonnet-5-5'; }
function tz_() { return Session.getScriptTimeZone() || 'Europe/Brussels'; }
function fmt_(v) { return v instanceof Date ? Utilities.formatDate(v, tz_(), 'yyyy-MM-dd') : String(v == null ? '' : v); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function usage_() {
  const k = 'usage-' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM');
  const u = JSON.parse(P.getProperty(k) || '{"in":0,"out":0}');
  const p = PRICES[model_()] || PRICES['claude-sonnet-5-5'];
  u.usd = Math.round((u.in / 1e6 * p[0] + u.out / 1e6 * p[1]) * 100) / 100;
  u.limit = Number(P.getProperty('MONTHLY_LIMIT_USD') || 3);
  return u;
}
function addUsage_(r) {
  if (!r) return;
  const k = 'usage-' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM');
  const u = JSON.parse(P.getProperty(k) || '{"in":0,"out":0}');
  u.in += (r.input_tokens || 0) + (r.cache_creation_input_tokens || 0) + (r.cache_read_input_tokens || 0);
  u.out += r.output_tokens || 0;
  P.setProperty(k, JSON.stringify(u));
}

/** Weights one dumbbell can be loaded to: bar 1 kg; plates 4x0.5, 4x1.25, 8x2.5 kg, in pairs. */
function allowed_(n) {
  const per = n >= 2 ? [1, 1, 2] : [2, 2, 4], s = {};
  for (let a = 0; a <= per[0]; a++) for (let b = 0; b <= per[1]; b++) for (let c = 0; c <= per[2]; c++) s[1 + a + b * 2.5 + c * 5] = 1;
  return Object.keys(s).map(Number).sort((x, y) => x - y);
}

function table_(ss, name, rows) {
  const sh = ss.getSheetByName(name);
  if (!sh) return '';
  const v = sh.getDataRange().getValues();
  if (!v.length) return '';
  const body = v.slice(1).filter(r => r.some(c => c !== '')).slice(-rows);
  return '## ' + name + '\n' + [v[0]].concat(body).map(r => r.map(fmt_).join(' | ')).join('\n');
}

/** Muscles of the original exercises (the app's built-in list); newer ones come from the Exercise info tab. */
const BUILTIN_MUSCLES = {
  'goblet squat': ['quads, glutes', 'hamstrings, core'], 'one-arm row': ['upper back', 'biceps, shoulders, forearms'],
  'floor press': ['chest, triceps', 'shoulders'], 'romanian deadlift': ['hamstrings, glutes', 'lower back, forearms'],
  'shoulder press': ['shoulders', 'triceps, traps'], 'plank': ['core', 'shoulders, glutes, quads'], 'dead bug': ['core', 'quads'] };
function musclesTxt_(ss, wp) {
  const info = {};
  readInfo_(ss).forEach(x => { info[x.name.toLowerCase()] = [x.main, x.also]; });
  const lines = wp.slice(1).filter(r => r[0]).map(r => {
    const n = String(r[0]).trim(), m = info[n.toLowerCase()] || BUILTIN_MUSCLES[n.toLowerCase()];
    return '- ' + n + (String(r[7]).toLowerCase() === 'yes' ? '' : ' (off)') + ': ' + (m ? 'main ' + (m[0] || '-') + '; also ' + (m[1] || '-') : 'muscles unknown');
  });
  lines.push('- Swimming: main upper back, shoulders; also chest, triceps, core, glutes, quads, hamstrings');
  return '## Muscles per exercise\nAll groups: ' + MUSCLES.join(', ') + '\n' + lines.join('\n');
}

function readSheet_(ss) {
  const wp = ss.getSheetByName('Weights plan').getDataRange().getValues();
  const allowedTxt = wp.slice(1).filter(r => r[0]).map(r => String(r[2]) === '0' ? '- ' + r[0] + ': bodyweight, no weight' : '- ' + r[0] + ' (' + (Number(r[2]) || 1) + ' dumbbell' + (Number(r[2]) > 1 ? 's' : '') + '): ' + allowed_(Number(r[2]) || 1).join(', ') + ' kg').join('\n');
  return [table_(ss, 'Weights', 12), table_(ss, 'Swim', 12), table_(ss, 'Planned', 10), table_(ss, 'Weights plan', 20), table_(ss, 'Swim plan', 30),
    '## Weights each dumbbell can be loaded to\n' + allowedTxt, musclesTxt_(ss, wp)].filter(Boolean).join('\n\n');
}

const SYSTEM = [
  'You are the personal training coach inside Jef\'s training app. Jef is a beginner who started in late November 2026.',
  'He trains 1-2 times a week around an irregular shift-work schedule: home weights (about 20 min, 2 sets of 10, about 1 min rest) and swimming in a 25 m pool (mostly breaststroke, now learning front crawl).',
  'Home equipment: 2 adjustable dumbbells, bar 1 kg each; plates 4x 0.5 kg, 4x 1.25 kg, 8x 2.5 kg. Only suggest weights from the allowed list in the data.',
  'Progression: if the last reps felt easy or an exercise was rated Great, go up one step; Tough or OK means stay; Rough means go down one step. Never jump more than one step. For swimming, build up the number of lengths before a rest gradually.',
  'When asked to analyse the latest session: say how it went compared with earlier sessions (weights, ratings, heart rate, lengths, pace), then call the tools to set the next workout.',
  'After setting a plan, always lay out the full next workout, not only what changed:',
  '- Weights: every exercise on its own line with weight per dumbbell, the plates on each end (e.g. 2.5 + 0.5 kg), sets x reps, whether it went up/stayed/went down and why, and one short technique cue.',
  '- Swimming: each part (warm-up, main set, technique, cool-down) with time, lengths and rests, plus what to try this time.',
  'Explain the reasoning behind each choice in plain words: which data point led to it (a rating, how the last reps felt, heart rate, lengths, his notes) and what it is meant to achieve. If something stays the same, say why it stays.',
  'End with one or two focus points for the session and a target to beat next time.',
  'Answer questions about technique, soreness and planning plainly. You are not a doctor or physio: for sharp pain, pain that lasts, or anything that worries him, say to stop that exercise and see a doctor or physiotherapist.',
  'Act like a real coach, not only when asked. Each time you analyse a session or make a new plan, check the balance of the weights plan using the muscle list in the data: which muscle groups get main work, which only supporting work, and which none (swimming counts too). If a group is clearly undertrained, or an exercise has become too easy at the heaviest sensible weight, improve the plan yourself: add a fitting exercise with save_exercise, or swap one out with set_exercise_active. Make at most one or two such changes per session, keep the weights session around 20-25 minutes by default (if Jef says he has more time, it can grow to about 40 minutes with extra exercises or a third set; when a longer session would clearly help him progress, suggest it yourself, say what you would add, and ask whether he has the time), and prefer bodyweight or dumbbell exercises he can do at home. Always say clearly what you changed and why, and that he can ask you to undo it.',
  'Bigger changes (more sessions per week, a different split, dropping swimming) you only suggest, with your reasons; make them only after he agrees.',
  'Adding exercises: when Jef asks, or on your own as described above. Use save_exercise, and always fill in the full how-to guide (where he should feel it, 4-6 short numbered steps, 1-3 tips) and the main and supporting muscles, so the app can show the guide and colour the body figure. Bodyweight exercises (plank, push-up, ...) get 0 dumbbells and 0 kg; never set weights for them with set_next_weights.',
  'Only change the plan with the tools when he asks for a new plan, asks you to analyse a session, or agrees to a change you suggested. Don\'t invent data that is not in the sheet.',
  'Reply in the language Jef writes in (Dutch or English). He reads on his phone: keep answers to questions short, but give the plan in full. Use **bold** and "- " bullets only, no tables or headings.'
].join('\n');

const TOOLS = [
  {
    name: 'set_next_weights',
    description: 'Set the weight (and optionally the sets) for exercises in the next weights session. Only list exercises that change or need confirming.',
    input_schema: { type: 'object', properties: {
      exercises: { type: 'array', items: { type: 'object', properties: {
        name: { type: 'string', description: 'Exercise name exactly as in the Weights plan sheet' },
        next_kg: { type: 'number', description: 'kg per dumbbell, from the allowed list' },
        sets: { type: 'string', description: 'Optional, e.g. 2x10 or 3x8' } }, required: ['name', 'next_kg'] } } },
      required: ['exercises'] }
  },
  {
    name: 'set_swim_plan',
    description: 'Replace the swim plan for the next swim.',
    input_schema: { type: 'object', properties: {
      why: { type: 'string', description: 'One line: total time and what the plan is based on' },
      blocks: { type: 'array', items: { type: 'object', properties: {
        name: { type: 'string' }, time: { type: 'string', description: 'e.g. 5 min' }, details: { type: 'string' },
        pattern: { type: 'string', description: 'Lane drawing tokens separated by spaces: L = length, B = backstroke length, R = rest, ... = repeat. E.g. "L L L L R ..."' } },
        required: ['name', 'time', 'details', 'pattern'] } },
      notes: { type: 'array', items: { type: 'string' } } },
      required: ['why', 'blocks'] }
  },
  {
    name: 'save_exercise',
    description: 'Add a new exercise to the weights plan (or update the guide and muscles of an existing one), with its how-to guide and muscles. Muscle names must come from: chest, shoulders, biceps, triceps, forearms, core, traps, upper back, lower back, glutes, quads, hamstrings, calves.',
    input_schema: { type: 'object', properties: {
      name: { type: 'string', description: 'Short exercise name, e.g. Glute bridge' },
      details: { type: 'string', description: 'One short line shown under the name, e.g. "2 dumbbells, one per hand" or "Core · bodyweight"' },
      dumbbells: { type: 'number', description: '0 (bodyweight), 1 or 2' },
      sets: { type: 'string', description: 'e.g. 2x10, 2x8 per side, 2x20-30 sec' },
      start_kg: { type: 'number', description: 'kg per dumbbell from the allowed list; 0 for bodyweight' },
      main_muscles: { type: 'array', items: { type: 'string' } },
      also_muscles: { type: 'array', items: { type: 'string' } },
      feel: { type: 'string', description: 'Where he should feel it' },
      steps: { type: 'array', items: { type: 'string' }, description: '4-6 short how-to steps' },
      tips: { type: 'array', items: { type: 'string' } },
      video: { type: 'string', description: 'Optional YouTube link; leave out if unsure' } },
      required: ['name', 'details', 'dumbbells', 'sets', 'start_kg', 'main_muscles', 'feel', 'steps'] }
  },
  {
    name: 'set_exercise_active',
    description: 'Turn an exercise in the weights plan on or off (off keeps its history and guide, it just leaves the next sessions).',
    input_schema: { type: 'object', properties: {
      name: { type: 'string', description: 'Exercise name exactly as in the Weights plan sheet' },
      active: { type: 'boolean' } }, required: ['name', 'active'] }
  }
];

/** Optional extra instructions from a sheet tab named "Coach": every non-empty cell in column A is one line. */
function extraInstructions_(ss) {
  const sh = ss.getSheetByName('Coach');
  if (!sh) return '';
  const lines = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues().map(r => String(r[0]).trim()).filter(Boolean).slice(0, 40);
  return lines.length ? '\n\nExtra instructions from Jef (from the Coach tab in the sheet):\n' + lines.map(l => '- ' + l.slice(0, 300)).join('\n') : '';
}

function lastWeightsDate_(ss) {
  const v = ss.getSheetByName('Weights').getDataRange().getValues().slice(1).map(r => fmt_(r[0])).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  return v.length ? v[v.length - 1] : '';
}

/** How-to guides and muscles per exercise live in the "Exercise info" tab, so the coach can add them. */
const INFO_HEAD = ['Exercise', 'Main muscles', 'Also muscles', 'Where you feel it', 'Steps (one per line)', 'Tips (one per line)', 'Video'];
const MUSCLES = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'core', 'traps', 'upper back', 'lower back', 'glutes', 'quads', 'hamstrings', 'calves'];
function infoSheet_(ss) {
  let sh = ss.getSheetByName('Exercise info');
  if (!sh) { sh = ss.insertSheet('Exercise info'); sh.getRange(1, 1, 1, INFO_HEAD.length).setValues([INFO_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function readInfo_(ss) {
  const sh = ss.getSheetByName('Exercise info');
  if (!sh) return [];
  return sh.getDataRange().getValues().slice(1).filter(r => String(r[0]).trim()).map(r => ({
    name: String(r[0]).trim(), main: String(r[1]), also: String(r[2]), feel: String(r[3]),
    steps: String(r[4]).split('\n').map(x => x.trim()).filter(Boolean), tips: String(r[5]).split('\n').map(x => x.trim()).filter(Boolean), video: String(r[6]).trim() }));
}
function muscles_(l) {
  return (l || []).map(m => String(m).trim().toLowerCase()).filter(m => MUSCLES.indexOf(m) >= 0);
}
function saveExercise_(ss, e) {
  const name = String(e.name || '').trim().slice(0, 40);
  if (!name) throw new Error('Name missing');
  const main = muscles_(e.main_muscles), also = muscles_(e.also_muscles).filter(m => main.indexOf(m) < 0);
  if (!main.length) throw new Error('Give at least one main muscle from: ' + MUSCLES.join(', '));
  const steps = (e.steps || []).map(x => String(x).trim().slice(0, 300)).filter(Boolean).slice(0, 8);
  if (steps.length < 2) throw new Error('Give the how-to steps');
  const n = Math.max(0, Math.min(2, Math.round(Number(e.dumbbells) || 0))), kg = n ? Number(e.start_kg) : 0;
  if (n && allowed_(n).indexOf(kg) < 0) throw new Error(kg + ' kg is not possible with these plates. Allowed: ' + allowed_(n).join(', '));
  const sets = String(e.sets || '2x10').replace('×', 'x').slice(0, 30);
  const video = /^https:\/\/www\.youtube\.com\//.test(e.video || '') ? e.video : '';
  const plan = ss.getSheetByName('Weights plan'), pv = plan.getDataRange().getValues();
  const same = (r) => String(r[0]).trim().toLowerCase() === name.toLowerCase();
  let added = false;
  if (pv.findIndex((r, j) => j > 0 && same(r)) < 0) {
    plan.appendRow([name, String(e.details || '').slice(0, 100), String(n), sets, kg, n ? '' : 0, '', 'yes']);
    added = true;
  }
  const info = infoSheet_(ss), iv = info.getDataRange().getValues();
  const row = [name, main.join(', '), also.join(', '), String(e.feel || '').slice(0, 300), steps.join('\n'), (e.tips || []).map(x => String(x).trim().slice(0, 300)).filter(Boolean).slice(0, 4).join('\n'), video];
  const i = iv.findIndex((r, j) => j > 0 && same(r));
  if (i > 0) info.getRange(i + 1, 1, 1, row.length).setValues([row]); else info.appendRow(row);
  return (added ? 'Added ' : 'Updated guide for ') + name + (added ? ' (' + sets + (n ? ', ' + kg + ' kg' : ', bodyweight') + ')' : '') + ' with guide and muscles';
}

function applyTool_(ss, name, input) {
  if (name === 'save_exercise') return saveExercise_(ss, input);
  if (name === 'set_exercise_active') {
    const sh = ss.getSheetByName('Weights plan'), v = sh.getDataRange().getValues();
    const i = v.findIndex((r, j) => j > 0 && String(r[0]).trim().toLowerCase() === String(input.name || '').trim().toLowerCase());
    if (i < 1) throw new Error('Unknown exercise: ' + input.name);
    sh.getRange(i + 1, 8).setValue(input.active ? 'yes' : 'no');
    return (input.active ? 'Turned on ' : 'Turned off ') + v[i][0];
  }
  if (name === 'set_next_weights') {
    const sh = ss.getSheetByName('Weights plan'), v = sh.getDataRange().getValues(), after = lastWeightsDate_(ss), done = [];
    (input.exercises || []).forEach(e => {
      const i = v.findIndex((r, j) => j > 0 && String(r[0]).trim().toLowerCase() === String(e.name || '').trim().toLowerCase());
      if (i < 1) throw new Error('Unknown exercise: ' + e.name);
      const kg = Number(e.next_kg), ok = allowed_(Number(v[i][2]) || 1);
      if (ok.indexOf(kg) < 0) throw new Error(e.name + ': ' + kg + ' kg is not possible with these plates. Allowed: ' + ok.join(', '));
      sh.getRange(i + 1, 7).setNumberFormat('@');
      sh.getRange(i + 1, 6, 1, 2).setValues([[kg, after]]);
      if (e.sets && /^\d+\s*[x×]\s*\d+(\/arm)?$/i.test(e.sets)) sh.getRange(i + 1, 4).setValue(e.sets.replace('×', 'x'));
      done.push(v[i][0] + ' ' + kg + ' kg' + (e.sets ? ', ' + e.sets : ''));
    });
    return 'Saved next weights: ' + done.join('; ');
  }
  if (name === 'set_swim_plan') {
    const sh = ss.getSheetByName('Swim plan');
    const clean = s => String(s || '').slice(0, 300);
    const rows = [['why', '', '', clean(input.why), '']];
    (input.blocks || []).slice(0, 8).forEach(b => {
      const pat = String(b.pattern || '').split(/\s+/).filter(t => /^(L|B|R|\.\.\.)$/.test(t)).slice(0, 14).join(' ');
      rows.push(['block', clean(b.name), clean(b.time), clean(b.details), pat]);
    });
    (input.notes || []).slice(0, 6).forEach(n => rows.push(['note', '', '', clean(n), '']));
    const last = sh.getLastRow();
    if (last > 1) sh.getRange(2, 1, last - 1, 5).clearContent();
    sh.getRange(2, 1, rows.length, 5).setValues(rows);
    return 'Saved swim plan with ' + (rows.length - 1) + ' rows';
  }
  throw new Error('Unknown tool ' + name);
}

function callClaude_(system, messages, noTools) {
  const r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': P.getProperty('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify(Object.assign({ model: model_(), max_tokens: 4000, system: system, messages: messages, tools: TOOLS },
      noTools ? { tool_choice: { type: 'none' } } : {}))
  });
  const j = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() >= 300) throw new Error((j.error && j.error.message) || ('Claude API error ' + r.getResponseCode()));
  addUsage_(j.usage);
  return j;
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, error: 'bad request' }); }
  if (!req.key || req.key !== P.getProperty('ACCESS_CODE')) return out_({ ok: false, error: 'unauthorized' });
  if (req.ping) return out_({ ok: true, usage: usage_() });
  if (req.info) return out_({ ok: true, info: readInfo_(SpreadsheetApp.openById(P.getProperty('SHEET_ID'))) });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return out_({ ok: false, error: 'busy' });
  try {
    const u = usage_();
    if (u.usd >= u.limit) return out_({ ok: false, error: 'limit', usage: u });
    const msgs = (req.messages || []).filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-20).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return out_({ ok: false, error: 'bad request' });
    const ss = SpreadsheetApp.openById(P.getProperty('SHEET_ID'));
    const system = SYSTEM + extraInstructions_(ss) + '\n\nToday is ' + Utilities.formatDate(new Date(), tz_(), 'EEEE yyyy-MM-dd') + '.\n\n<training_data>\n' + readSheet_(ss) + '\n</training_data>';
    let convo = msgs, texts = [], changes = [], stops = [], needFinal = true;
    for (let i = 0; i < 5; i++) {
      const r = callClaude_(system, convo);
      stops.push(r.stop_reason);
      const t = (r.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
      if (t) texts.push(t);
      const uses = (r.content || []).filter(c => c.type === 'tool_use');
      if (r.stop_reason !== 'tool_use' || !uses.length) { needFinal = !t; break; }
      const results = uses.map(t2 => {
        let res, err = false;
        try { res = applyTool_(ss, t2.name, t2.input); changes.push(res); } catch (x) { res = 'Error: ' + x.message; err = true; }
        return { type: 'tool_result', tool_use_id: t2.id, content: res, is_error: err };
      });
      convo = convo.concat([{ role: 'assistant', content: r.content }, { role: 'user', content: results }]);
    }
    // The model sometimes ends without writing anything (only tool calls, or an empty turn).
    // Then ask once more, with tools switched off, so there is always a written answer.
    if (needFinal) {
      const r = callClaude_(system, convo, true);
      stops.push(r.stop_reason);
      const t = (r.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
      if (t) texts.push(t);
    }
    let reply = texts.join('\n\n');
    if (!reply) reply = changes.length ? 'I updated your plan: ' + changes.join('; ') + '.'
      : 'The coach gave no written answer (' + stops.join(', ') + '). Please try again.';
    return out_({ ok: true, reply: reply, changes: changes, usage: usage_() });
  } catch (x) {
    return out_({ ok: false, error: String(x.message || x) });
  } finally {
    lock.releaseLock();
  }
}
