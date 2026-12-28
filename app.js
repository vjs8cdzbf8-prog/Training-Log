(()=>{
const STORE="training-app-v1",DEMO="training-demo-v1";
const store=(()=>{
  let cfg=null,base={sessions:[],planned:[],swimPlan:null,exercises:[],lanes:{},laneInfo:{}},queue=[],busy=false,again=false,memory=false;
  const empty=()=>({sessions:[],planned:[],swimPlan:null,exercises:[],lanes:{},laneInfo:{}});
  let demo=false;
  // Real data lives in STORE. In demo mode base and queue come from DEMO instead and never leave this device.
  function loadReal(){cfg=null;base=empty();queue=[];try{const s=JSON.parse(localStorage.getItem(STORE)||"null");if(s){cfg=s.cfg||null;base={...base,...s.base};queue=s.queue||[]}}catch(e){}}
  loadReal();
  try{const d=JSON.parse(localStorage.getItem(DEMO)||"null");if(d){demo=true;base={...empty(),...d.base};queue=d.queue||[]}}catch(e){}
  const persist=()=>{try{if(demo)localStorage.setItem(DEMO,JSON.stringify({base,queue}));else localStorage.setItem(STORE,JSON.stringify({cfg,base,queue}));memory=false}catch(e){memory=true;throw e}};
  const uid=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("");
  function view(){
    const v={...base,sessions:base.sessions.map(s=>({...s})),planned:base.planned.slice()};
    queue.forEach(o=>{if(o.c==="settings"){v.settings={...v.settings,[o.id]:o.data.value};return}const l=v[o.c],i=l.findIndex(x=>x.id===o.id);
      if(o.op==="set"&&i<0)l.push({id:o.id,...o.data});
      if(o.op==="update"&&i>=0){const n={...l[i],...o.data,fit:{...l[i].fit,...o.data.fit}};if(o.data.notes!==undefined)n.rawNotes=o.data.notes;[n,n.fit].forEach(x=>Object.keys(x).forEach(k=>x[k]===null&&delete x[k]));if(!Object.keys(n.fit).length)delete n.fit;l[i]=n}
      if(o.op==="delete"&&i>=0)l.splice(i,1)});
    return v}
  const listeners=[],status=[];
  const notify=()=>listeners.forEach(f=>f(view()));
  const say=t=>status.forEach(f=>f(t));
  const waiting=()=>queue.length?` · ${queue.length} change${queue.length===1?"":"s"} waiting`:"";
  async function post(c,ops,extra){
    const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),40000);
    try{const r=await fetch(c.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({key:c.key,ops,...extra}),signal:ctl.signal,credentials:"omit",referrerPolicy:"no-referrer"});return await r.json()}finally{clearTimeout(t)}}
  async function sync(){
    if(demo){notify();say("Demo mode · not saved to your sheet");return}
    if(!cfg)return;
    if(busy){again=true;return}
    busy=true;say("Syncing…");
    const sent=queue.slice(0,50);let text;
    try{
      const r=await post(cfg,sent);
      if(!r.ok)text=r.error==="unauthorized"?(String(cfg.key).startsWith("s_")?"Signed out: sign in again under Settings":"Access code refused: check Settings"):"Google Sheet reported an error";
      else{
        const done=new Set(r.results.filter(x=>x.ok).map(x=>x.opId)),bad=r.results.filter(x=>!x.ok);
        queue=queue.filter(o=>!done.has(o.opId));base={...base,...r.data};persist();
        text=bad.length?"Not saved: "+bad[0].error:"Up to date";
        if(sent.length===50&&done.size)again=true;
      }
    }catch(e){text=navigator.onLine===false?"Offline":"Can't reach the sheet"}
    busy=false;notify();say(text+waiting());
    if(again){again=false;sync()}
  }
  function push(op){
    queue.push({...op,opId:uid()});
    try{persist()}catch(e){queue.pop();throw e}
    setTimeout(()=>{notify();sync()},0)}
  return{
    get connected(){return!!cfg},get demo(){return demo},get current(){return view()},
    setDemo(on){if(on===demo)return;
      if(on){const v=view();demo=true;base=JSON.parse(JSON.stringify(v));queue=[]}
      else{demo=false;try{localStorage.removeItem(DEMO)}catch(e){}loadReal()}
      if(demo)persist();document.documentElement.toggleAttribute("data-demo",demo);notify();sync()},get google(){return!!cfg&&String(cfg.key).startsWith("s_")},get url(){return cfg?cfg.url:""},get pending(){return queue.length},
    on(f){listeners.push(f);f(view())},onStatus(f){status.push(f)},sync,refresh:notify,
    async connect(url,key){const c={url,key};const r=await post(c,[]);if(!r.ok)throw new Error(r.error==="unauthorized"?"Access code refused":"The sheet reported an error");cfg=c;base={...base,...r.data};persist();notify();sync()},
    async login(url,token,device){const r=await post({url},[],{login:token,device});if(!r.ok)throw new Error(r.error==="google"?"this Google account has no access":"the sheet reported an error");
      const keep=cfg&&cfg.url===url?queue:[];if(cfg)this.forget();queue=keep;cfg={url,key:r.session};base={...base,...r.data};persist();notify();sync()},
    forget(){if(demo)this.setDemo(false);if(cfg&&String(cfg.key).startsWith("s_"))post(cfg,[],{logout:true}).catch(()=>{});cfg=null;queue=[];base={sessions:[],planned:[],swimPlan:null,exercises:[],lanes:{},laneInfo:{}};try{localStorage.removeItem(STORE)}catch(e){}notify()},
    setting:(id,value)=>push({op:"set",c:"settings",id,data:{value}}),
    db:{collection:c=>({add:async data=>push({op:"set",c,id:uid(),data}),doc:id=>({update:async data=>push({op:"update",c,id,data}),delete:async()=>push({op:"delete",c,id})})})}
  }
})();
let EX=[];const exOf=k=>EX.find(e=>e[0]===k);const active=()=>EX.filter(e=>e[5]);
const PL={"2.5":{h:46,w:11,c:"var(--ink)"},"1.25":{h:36,w:9,c:"var(--pool)"},"0.5":{h:26,w:7,c:"var(--rope)"}};
function plateList(kg){let l=Math.round((kg-1)*100)/100,o=[];const c=Math.min(2,Math.floor(l/5+1e-9));for(let i=0;i<c;i++)o.push("2.5");l-=c*5;if(l>=2.5-1e-9){o.push("1.25");l-=2.5}if(l>=1-1e-9){o.push("0.5");l-=1}return o}
function lane(p){let x=4,s="",dir=1;const H=30,cy=15;p.forEach(t=>{if(t==="R"){s+=`<circle cx="${x+6}" cy="${cy}" r="5" fill="var(--rope)"/>`;x+=16}else if(t==="..."){s+=`<text x="${x+2}" y="${cy+5}" font-size="16" fill="var(--mute)">…</text>`;x+=20}else{const c=t==="B"?"var(--ink)":"var(--pool)",a=x,b=x+30;s+=dir>0?`<line x1="${a}" y1="${cy}" x2="${b-6}" y2="${cy}" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M${b-8} ${cy-6}L${b} ${cy}L${b-8} ${cy+6}Z" fill="${c}"/>`:`<line x1="${a+6}" y1="${cy}" x2="${b}" y2="${cy}" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M${a+8} ${cy-6}L${a} ${cy}L${a+8} ${cy+6}Z" fill="${c}"/>`;dir=-dir;x+=36}});return`<svg width="${x+4}" height="${H}" viewBox="0 0 ${x+4} ${H}" role="img" aria-label="Swim pattern">${s}</svg>`}
function bell(kg){const ps=plateList(kg),side=ps.reduce((a,p)=>a+PL[p].w+2,0),hw=34,W=2*(side+8)+hw,H=50,cy=H/2;let x0=W/2-hw/2,x1=W/2+hw/2,s=`<rect x="4" y="${cy-3}" width="${W-8}" height="6" rx="3" fill="var(--mute)"/>`;ps.forEach(p=>{const q=PL[p];x0-=q.w+2;s+=`<rect x="${x0}" y="${cy-q.h/2}" width="${q.w}" height="${q.h}" rx="2" fill="${q.c}"/>`;s+=`<rect x="${x1+2}" y="${cy-q.h/2}" width="${q.w}" height="${q.h}" rx="2" fill="${q.c}"/>`;x1+=q.w+2});return`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dumbbell: ${esc(ps.join(" + ")||"bar only")} kg on each end">${s}</svg>`}
let START={};
const STEPS=[1,2,3.5,4.5,6,7,8.5,9.5,11,12,13.5,14.5];
const mondayOf=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()-((d.getDay()+6)%7));const wkAdd=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);let W0=mondayOf(new Date()),REV0=wkAdd(W0,15);
let sessions=[],planned=[],swimPlan=null,db=store.db,tab="w";
const $=id=>document.getElementById(id);
const fmtPace=v=>{const n=Number(v);if(!Number.isFinite(n)||n<=0)return"";const t=Math.round(n);return Math.floor(t/60)+"'"+String(t%60).padStart(2,"0")+'"'};
const parsePace=v=>{const m=String(v).trim().match(/^(\d+)\s*[:'’′.]\s*(\d{1,2})/);return m?Number(m[1])*60+Number(m[2]):null};
const ICON={weights:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="1" y="9" width="2.6" height="6" rx="1"/><rect x="4.2" y="5.5" width="3.3" height="13" rx="1.2"/><rect x="7.5" y="10.8" width="9" height="2.4" rx="1"/><rect x="16.5" y="5.5" width="3.3" height="13" rx="1.2"/><rect x="20.4" y="9" width="2.6" height="6" rx="1"/></svg>',swim:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="17.5" cy="6.5" r="2.2" fill="currentColor" stroke="none"/><path d="M3 12.5l5.5-4 3.5 3.2 4.5-2.4"/><path d="M2 16.5c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3"/><path d="M2 20.5c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3"/></svg>'};
const ico=(t,cls)=>`<span class="ico ${t==="swim"?"i-swim":"i-w"}${cls?" "+cls:""}" role="img" aria-label="${t==="swim"?"Swim":"Weights"}" title="${t==="swim"?"Swim":"Weights"}">${ICON[t==="swim"?"swim":"weights"]}</span>`;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:null};
const pd=s=>{const[y,m,d]=String(s).split("-").map(Number);return new Date(y,(m||1)-1,d||1)};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const nice=s=>pd(s).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
const short=d=>d.toLocaleDateString("en-GB",{day:"numeric",month:"short"});
const today=()=>{const t=new Date();return new Date(t.getFullYear(),t.getMonth(),t.getDate())};
const BW={plank:"s",deadbug:"r"},bw=k=>{const x=EX.find(e=>e[0]===k);return x&&BW[String(x[1]).toLowerCase().replace(/[^a-z]/g,"")]||""},isT=k=>!!bw(k),isR=k=>bw(k)==="r",uo=k=>isR(k)?" reps":isT(k)?" s":" kg",amt=(k,v)=>v+uo(k),
  tgt=k=>{const x=EX.find(e=>e[0]===k);if(isR(k)){const r=String(x&&x[4]||"").match(/x\s*(\d+)(\s*per side)?/i);return r?(r[2]?2*r[1]:r[1])+" reps":"– reps"}const m=String(x&&x[4]||"").match(/(\d+(?:\s*[–-]\s*\d+)?)\s*(?:sec|s\b)/i);return m?m[1].replace(/\s/g,"")+" s":"– s"},
  bwOk=(k,v)=>num(v)>=(isR(k)?2:5),showAmt=(k,v)=>isT(k)&&!bwOk(k,v)?tgt(k):amt(k,v),
  stp=k=>isR(k)?2:5,upK=(k,v)=>isT(k)?(bwOk(k,v)?v+stp(k):v):up(v),downK=(k,v)=>isT(k)?(v-stp(k)>=stp(k)?v-stp(k):v):down(v);
const kgf=k=>String(k).replace(".",",")==String(k)?k+" kg":k+" kg";
function toast(t){const m=$("msg");m.textContent=t;m.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>m.style.display="none",2600)}
function plates(kg){let l=Math.round((kg-1)*100)/100,o=[];const c=Math.min(2,Math.floor(l/5+1e-9));for(let i=0;i<c;i++)o.push("2.5");l-=c*5;if(l>=2.5-1e-9){o.push("1.25");l-=2.5}if(l>=1-1e-9){o.push("0.5");l-=1}return o.length?"on each end: "+o.join(" + ")+" kg":"bar only"}
function up(k){const i=STEPS.findIndex(s=>s>k+1e-9);return i<0?k:STEPS[i]}
function down(k){const l=STEPS.filter(s=>s<k-1e-9);return l.length?l[l.length-1]:k}
const sorted=()=>sessions.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
function nextWeights(){
  const last=sorted().find(s=>s.type==="weights");
  if(!last)return{ex:active().map(([k])=>({k,kg:exOf(k)[6]!=null&&!exOf(k)[7]?exOf(k)[6]:START[k],up:false})),why:"Starting weights"};
  const easy=last.feel==="easy";
  return{ex:active().map(([k])=>{const prev=sorted().find(s=>s.type==="weights"&&num(s[k])!=null),cur=prev?num(prev[k]):START[k],x=exOf(k);if(x[6]!=null&&x[7]===last.date)return{k,kg:x[6],up:x[6]>cur};if(!prev)return{k,kg:cur,up:false};const r=num((prev.ratings||{})[k]);if(r===5)return{k,kg:upK(k,cur),up:upK(k,cur)>cur,note:isR(k)?"Great last time: 2 more reps":isT(k)?"Great last time: 5 s longer":"Great last time: one step heavier"};if(r===1)return{k,kg:downK(k,cur),up:false,note:isR(k)?"Rough last time: 2 fewer reps":isT(k)?"Rough last time: 5 s shorter":"Rough last time: one step lighter"};if(r)return{k,kg:cur,up:false,note:moodOf(r)[1]+(isR(k)?" last time: same reps":isT(k)?" last time: same time":" last time: same weight")};return{k,kg:easy?upK(k,cur):cur,up:easy}}),why:last.ratings&&Object.keys(last.ratings).length?"Based on how each exercise went":easy?"Last time felt easy, so the weights go up":"Last time you felt it at the end, so keep the same weights"};
}
function nextSwim(){
  if(swimPlan&&Array.isArray(swimPlan.lines))return{lines:swimPlan.lines,why:swimPlan.why||""};
  const last=sorted().find(s=>s.type==="swim");
  if(!last)return{lines:["Warm-up 5 min: 2 easy lengths","Main set 20 min: swim, rest 30–60 s, repeat","A few lengths backstroke","Cool-down: 1–2 very slow lengths"],why:"Starting plan"};
  const per=num(last.perRest)||2;
  return{lines:["Warm-up: 2 easy lengths",`Main set: ${per} lengths, then rest 30–60 s at the shallow end`,last.feel==="easy"||last.feel==="ok"?`Once or twice, try ${per+2} lengths before a rest`:`Keep ${per} lengths before each rest`,"A few lengths backstroke for variety","Cool-down: 1–2 very slow lengths",`Aim for about ${num(last.minutes)||35} minutes`],why:"Based on your last swim"};
}
function renderNext(){
  const t=iso(today());
  const up=planned.filter(p=>p.date>=t).sort((a,b)=>(a.date+(a.time||"")).localeCompare(b.date+(b.time||"")))[0];
  const el=$("next");
  if(up){
    const days=Math.round((pd(up.date)-today())/864e5);
    el.innerHTML=`${ico(up.type,"lg")}<div class="when">${esc(nice(up.date))}</div><div style="display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-top:4px">${up.time?`<div class="big" style="font-size:30px">${esc(up.time)}</div>`:""}<span class="kind" style="margin:0">Next session</span></div><p class="mute" style="margin:8px 0 0">${days===0?"Today":days===1?"Tomorrow":"In "+days+" days"}${up.location?" · "+esc(up.location):up.type==="swim"?"":" · at home"}</p>${up.type==="swim"?"":`<button type="button" class="pri sstart" data-start>${S?"Resume session":"Start session"}</button>`}`;
    tab=up.type==="swim"?"s":"w";
  }else{
    const n=sessions.length;
    el.innerHTML=`<span class="kind">Next session</span><div class="when">Not planned yet</div><p class="mute" style="margin:10px 0 0">${n} session${n===1?"":"s"} done so far. Add your next one below.</p><button type="button" class="pri sstart" data-start>${S?"Resume session":"Start session"}</button>`;
  }
  renderPlan();
}
const doneKg=k=>sorted().filter(s=>s.type==="weights"&&s[k]!=null&&num(s[k])!=null);
function trend(e){
  const l=doneKg(e.k);if(!l.length||isT(e.k)&&(!bwOk(e.k,e.kg)||!bwOk(e.k,l[0][e.k])))return"";
  const d=Number(e.kg)-num(l[0][e.k]),t=d>1e-9?["up",isR(e.k)?"more than last time":isT(e.k)?"longer than last time":"heavier than last time","M5 19L19 5M9 5H19V15"]:d<-1e-9?["down",isR(e.k)?"fewer than last time":isT(e.k)?"shorter than last time":"lighter than last time","M5 5L19 19M19 9V19H9"]:["flat","same as last time","M3 12H21M14 5L21 12L14 19"];
  return`<svg class="tr ${t[0]}" viewBox="0 0 24 24" role="img" aria-label="${t[1]}"><title>${t[1]}</title><path d="${t[2]}"/></svg>`}
function since(k){
  const l=doneKg(k).filter(x=>!isT(k)||bwOk(k,x[k]));if(l.length<2)return"";
  const f=l[l.length-1],d=Math.round((num(l[0][k])-num(f[k]))*100)/100;
  return`<span class="since">${d?(d>0?"+":"−")+Math.abs(d)+uo(k):"same"} since ${esc(short(pd(f.date)))}</span>`}
let selEx=null,hovEx=null;
function drawFigure(){
  let f=$("figure");if(!f){f=document.createElement("div");f.id="figure";$("next").appendChild(f)}
  if(tab==="w"&&!active().length){f.innerHTML="";return}
  const k=tab==="w"?hovEx||selEx:null,x=k&&exOf(k),m=x?x[8]:tab==="w"?Muscles.merge(active().map(e=>e[8])):Muscles.SWIM;
  f.innerHTML=Muscles.svg(m,"xl"+(x?" hot":""))+`<div class="cap"><b>${esc(x?x[1]:tab==="w"?"Full session":"Swimming")}</b>${Muscles.names(m)}${tab==="w"&&!x?'<span class="mute">Pick an exercise to see its muscles</span>':""}</div><p class="legend mkey"><span><i class="kmain"></i>main muscles</span><span><i class="kalso"></i>also working</span></p>`;
  document.querySelectorAll("#planBox .pick").forEach(e=>e.classList.toggle("sel",e.dataset.k===k))}
$("planBox").addEventListener("pointerover",e=>{if(e.pointerType!=="mouse")return;const x=e.target.closest(".pick"),k=x?x.dataset.k:null;if(k!==hovEx){hovEx=k;drawFigure()}});
$("planBox").addEventListener("pointerleave",()=>{if(hovEx){hovEx=null;drawFigure()}});
function pickEx(x){const k=x.dataset.k,kb=document.activeElement===x;selEx=selEx===k?null:k;hovEx=null;renderPlan();if(kb){const n=document.querySelector(`#planBox .pick[data-k="${k}"]`);if(n)n.focus({preventScroll:true})}}
const openG=new Set();
const guideBtn=(k,c,l)=>(window.Guides||{})[k]?`<button type="button" class="gbtn ${c}" data-g="${esc(k)}" aria-expanded="${openG.has(k)}">${openG.has(k)?"Hide":l}</button>`:"";
function guidePanel(k){const g=(window.Guides||{})[k];if(!g||!openG.has(k))return"";
  return`<div class="gpanel">${typeof Anim!=="undefined"?Anim.html(k,exOf(k)):""}<ol>${g.steps.map(t=>`<li>${esc(t)}</li>`).join("")}</ol>${g.feel?`<p><b>Where you should feel it:</b> ${esc(g.feel)}</p>`:""}${(g.tips||[]).length?`<ul>${g.tips.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`:""}${/^https:\/\/www\.youtube\.com\//.test(g.video||"")?`<a class="gvid" href="${esc(g.video)}" target="_blank" rel="noopener noreferrer">▶ Watch a short video</a>`:""}</div>`}
$("planBox").addEventListener("click",e=>{const g=e.target.closest(".gbtn");if(g){const k=g.dataset.g;openG.has(k)?openG.delete(k):openG.add(k);renderPlan();const n=[...document.querySelectorAll(`#planBox .gbtn[data-g="${k}"]`)].find(x=>x.offsetParent);if(n)n.focus({preventScroll:true});return}if(e.target.closest(".gpanel"))return;const x=e.target.closest(".pick");if(x)pickEx(x)});
$("planBox").addEventListener("keydown",e=>{if(e.target.closest(".gbtn,.gpanel"))return;const x=e.target.closest(".pick");if(x&&(e.key==="Enter"||e.key===" ")){e.preventDefault();pickEx(x)}});
function renderPlan(){
  $("tw").classList.toggle("on",tab==="w");$("ts").classList.toggle("on",tab==="s");
  const b=$("planBox");
  if(tab==="w"){const n=nextWeights();
    b.innerHTML=`<p class="mute" style="margin:0 0 6px">About 1 min rest · ${esc(n.why)}</p>`+n.ex.map(e=>{const d=EX.find(x=>x[0]===e.k);return`<div class="ex pick" data-k="${esc(e.k)}" role="button" tabindex="0" aria-pressed="${selEx===e.k}"><b>${esc(d[1])}${guideBtn(e.k,"gb-m","Guide")}</b><span class="kg"><span class="kgv">${trend(e)}${esc(showAmt(e.k,e.kg))}</span>${since(e.k)}</span>${guideBtn(e.k,"gb-d","Guide")}<small>${esc(d[4])} · ${esc(d[2])}${d[3]?" · "+esc(plates(e.kg)):""}</small><div class="bells">${Array.from({length:d[3]},()=>bell(e.kg)).join("")}${d[3]?`<span class="cnt">×${d[3]}</span>`:""}</div>${e.note?`<span class="why">${esc(e.note)}</span>`:""}${Muscles.names(d[8])}${guidePanel(e.k)}${selEx===e.k?`<div class="inl">${Muscles.svg(d[8],"lg hot")}</div>`:""}</div>`}).join("")+`<p class="legend"><i style="background:var(--ink);height:18px"></i>2.5 kg <i style="background:var(--pool);height:14px"></i>1.25 kg <i style="background:var(--rope);height:10px"></i>0.5 kg <span class="mute">· plates shown on each end of a 1 kg bar</span></p>`;
  }else if(swimPlan&&Array.isArray(swimPlan.blocks)){
    const notes=Array.isArray(swimPlan.notes)?swimPlan.notes:[];
    b.innerHTML=`<p class="mute" style="margin:0 0 6px">${esc(swimPlan.why||"")}</p>`+swimPlan.blocks.map(k=>`<div class="ex"><b>${esc(k.name)}</b><span class="kg">${esc(k.big||"")}</span><small>${esc(k.detail||"")}</small><div class="bells">${lane(Array.isArray(k.pattern)?k.pattern:[])}</div></div>`).join("")+`<p class="legend"><i style="background:var(--pool);height:6px;width:18px"></i>length <i style="background:var(--ink);height:6px;width:18px"></i>backstroke <i style="background:var(--rope);height:10px;width:10px;border-radius:50%"></i>rest 30–60 s at the shallow end</p>`+(notes.length?`<h3 style="font-size:22px;margin:16px 0 4px">Notes</h3><ul class="plan">${notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul>`:"");
  }else{const n=nextSwim();
    b.innerHTML=`<p class="mute" style="margin:0 0 6px">${esc(n.why)}</p><ul class="plan">${n.lines.map(l=>`<li>${esc(l)}</li>`).join("")}</ul>`;
  }
  drawFigure();
}
function renderWeeks(){
  const t=today();let html="";
  const lastDate=sessions.concat(planned).reduce((m,s)=>s.date>m?s.date:m,iso(t));
  const nW=Math.max(6,Math.ceil((pd(lastDate)-W0)/6048e5)+2);
  for(let i=0;i<nW;i++){
    const a=(wkAdd(W0,i*7)),z=wkAdd(a,6);
    const ai=iso(a),zi=iso(z);
    const done=sessions.filter(s=>s.date>=ai&&s.date<=zi),pl=planned.filter(p=>p.date>=ai&&p.date<=zi&&p.date>=iso(t));
    const rev=Array.from({length:12},(_,k)=>wkAdd(REV0,k*14)).find(r=>r>=a&&r<=z);
    html+=`<div class="wk${t>=a&&t<=z?" now":""}"><div class="d">${esc(short(a))} – ${esc(short(z))}</div><div class="dots">${done.map(s=>`<span class="dot ${s.type==="swim"?"s":"w"}"></span>`).join("")}${pl.map(()=>`<span class="dot p"></span>`).join("")}</div>${rev?`<div class="rev">Review ${esc(short(rev))}</div>`:""}</div>`;
  }
  $("weeks").innerHTML=html;
}
function renderPlanned(){
  const t=iso(today());const l=planned.filter(p=>p.date>=t).sort((a,b)=>(a.date+(a.time||"")).localeCompare(b.date+(b.time||"")));
  $("planned").innerHTML=l.length?l.map(p=>`<div class="row"><span class="t">${esc(p.time||"–")}</span><span>${ico(p.type)}<br><span class="mute">${esc(nice(p.date))}</span></span>${p.cal?`<span class="mute">From your calendar</span>`:`<button class="sm" data-del="${esc(p.id)}">Remove</button>`}</div>`).join(""):`<p class="empty">Nothing planned yet.</p>`;
}
function renderLog(){
  const t=today(),mon=new Date(t.getFullYear(),t.getMonth(),t.getDate()-((t.getDay()+6)%7)-7),from=iso(mon);
  const all=sorted(),l=all.filter(s=>String(s.date)>=from),older=all.length-l.length;
  $("log").innerHTML=(l.length?l.map(s=>{
    const f=s.fit||{};const fit=[num(f.min)!=null&&num(f.min)!==num(s.minutes)?f.min+" min":"",num(f.hr)!=null?f.hr+" bpm avg":"",num(f.kcal)!=null?f.kcal+" kcal":""].filter(Boolean);
    const feel=s.type==="swim"?"":({easy:"Felt easy",ok:"Felt it at the end",hard:"Hard"}[s.feel]||"");
    const body=s.type==="swim"?[s.lengths!=null?s.lengths+" lengths":"",s.meters!=null?s.meters+" m":"",s.minutes!=null?s.minutes+" min":"",num(s.pace100)?fmtPace(s.pace100)+" /100 m":"",s.longest!=null?s.longest+" lengths non-stop":"",s.perRest?s.perRest+" lengths per rest":"",s.rest?"rest "+s.rest:""]:[];
    return`<div class="log"><h3>${ico(s.type)} ${esc(nice(s.date))} ${moodTag(s.mood)}</h3><div class="chips">${body.filter(Boolean).map(c=>`<span class="chip">${esc(c)}</span>`).join("")}${fit.map(c=>`<span class="chip">${esc(c)}</span>`).join("")}</div>${exDetail(s)}<span class="mute">${esc([feel,s.notes].filter(Boolean).join(" · "))}</span>${fit.length?"":`<details><summary>+ Add Apple Fitness data</summary><form data-fit="${esc(s.id)}"><div class="grid"><label>Minutes<input type="number" name="min" min="0"></label><label>Avg heart rate<input type="number" name="hr" min="0"></label><label>Active kcal<input type="number" name="kcal" min="0"></label></div><button class="pri" type="submit">Save</button></form></details>`}${acts(s)}</div>`;
  }).join(""):`<p class="empty">No sessions last week or this week.</p>`)+(older?`<p class="note">${older} older session${older===1?"":"s"} in the <a href="#calendar">calendar</a>.</p>`:"");
}
let calM=new Date(today().getFullYear(),today().getMonth(),1),selDay=iso(today());
const FEEL={easy:"Easy",ok:"Felt it at the end",hard:"Hard"};
const MOOD=[[1,"Rough","#f9b9b9","#8f1a20","#e86a6a"],[2,"Tough","#fbcf9f","#7f3a00","#ef9a4e"],[3,"OK","#f7e27f","#5f4b00","#dcbc2c"],[4,"Good","#a9e2b7","#12572a","#5fc07a"],[5,"Great","#acd0f6","#104a85","#5f9fe4"]];
const moodOf=v=>MOOD.find(m=>m[0]===num(v));
function moodTag(v){const m=moodOf(v);return m?`<span class="mtag" style="background:${m[2]};color:${m[3]};border:1px solid ${m[4]}">${m[1]}</span>`:""}
function moodButtons(sel,id){const has=moodOf(sel);return MOOD.map(([v,l,c,t,b])=>`<button type="button" class="mb${num(sel)===v?" on":has?" dim":""}" style="background:${c};color:${t};border-color:${b};outline-color:${t}" data-mood="${v}"${id?` data-sid="${esc(id)}"`:""} aria-pressed="${num(sel)===v}" title="${l}">${num(sel)===v?"✓ ":""}${l}</button>`).join("")}
function kv(rows){const r=rows.filter(x=>x[1]!==""&&x[1]!=null);return r.length?`<div class="kv">${r.map(([k,v])=>`<span>${esc(k)}</span><span>${esc(v)}</span>`).join("")}</div>`:""}
const acts=s=>`<div class="acts"><button type="button" data-edit="${esc(s.id)}">Edit</button><button type="button" class="danger" data-rm="${esc(s.id)}">Delete</button></div>`;
function exDetail(s){
  if(s.type==="swim")return Muscles.block(Muscles.SWIM);
  const l=EX.filter(([k])=>num(s[k])!=null&&s[k]!=null);
  return l.length?`<div class="logx"><div class="exlist">${l.map(e=>`<div class="exl"><b>${esc(e[1])}</b><span class="lkg">${esc(amt(e[0],s[e[0]]))}${e[3]>1?" ×2":""}</span>${moodTag((s.ratings||{})[e[0]])}<small>${esc(Muscles.label(e[8]))}</small></div>`).join("")}</div>${Muscles.svg(Muscles.merge(l.map(e=>e[8])),"lg")}</div>`:""}
function sessHtml(s){const f=s.fit||{};
  const rows=s.type==="swim"?[["Lengths",s.lengths],["Distance",s.meters!=null?s.meters+" m":""],["Time",s.minutes!=null?s.minutes+" min":""],["Pace",num(s.pace100)?fmtPace(s.pace100)+" /100 m":""],["Longest without rest",s.longest!=null?s.longest+" lengths":""],["Lengths before rest",s.perRest],["Rest",s.rest],["Sets",s.sets]]:[["Sets",s.sets||"2 × 10"]];
  const fit=[["Time",f.min!=null&&num(f.min)!==num(s.minutes)?f.min+" min":""],["Avg heart rate",f.hr!=null?f.hr+" bpm":""],["Active energy",f.kcal!=null?f.kcal+" kcal":""]];
  return`<div class="sess">${ico(s.type)}${moodTag(s.mood)}${s.type==="swim"?"":exDetail(s)}${kv(rows.concat(fit,s.type==="swim"?[]:[["Last reps felt",FEEL[s.feel]||s.feel||""]]))}${s.notes?`<p class="note">${esc(s.notes)}</p>`:""}${s.type==="swim"?exDetail(s):""}${acts(s)}</div>`}
function renderDay(){
  const d=selDay,ss=sessions.filter(s=>s.date===d),pp=planned.filter(p=>p.date===d);
  $("dayBox").innerHTML=`<h3>${esc(nice(d))}</h3>`+(ss.length||pp.length?ss.map(sessHtml).join("")+pp.map(p=>`<div class="sess"><span class="kind" style="background:transparent;color:var(--pool);border:2px dashed var(--pool)">Planned ${p.type==="swim"?"swim":"weights"}</span>${kv([["Time",p.time||""],["Where",p.location||(p.type==="swim"?"":"Home")]])}</div>`).join(""):`<p class="empty">No sessions on this day.</p>`);
}
const SI={hr:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.5h2c.7-1.3 2.2-2.5 4.3-2.5 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>',time:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/></svg>',len:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h15l-3-3M20 16H5l3 3"/></svg>',db:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="8" width="3.5" height="8" rx="1"/><rect x="5.5" y="10.8" width="13" height="2.4"/><rect x="18.5" y="8" width="3.5" height="8" rx="1"/></svg>'};
const SHORT={squat:"Squat",row:"Row",floor:"Floor press",rdl:"Deadlift",ohp:"Shoulder"};
let tFilter="all";
const TR={up:["M5 19L19 5M9 5H19V15","Progress"],flat:["M3 12H21M14 5L21 12L14 19","About the same"],down:["M5 5L19 19M19 9V19H9","Lighter or shorter"]};
function sessTrend(s){
  const prev=sessions.filter(x=>x.type===s.type&&x.id!==s.id&&(x.date<s.date||x.date===s.date&&x.id<s.id)).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id))[0];
  if(!prev)return"";let d=0,why="";
  if(s.type==="swim"){
    const m=[["longest","lengths without rest",1],["lengths","lengths",1],["pace100","pace",-1]].find(([k])=>num(s[k])&&num(prev[k]));
    if(!m)return"";d=Math.sign((num(s[m[0]])-num(prev[m[0]]))*m[2]);why=m[1];
  }else{
    let u=0,w=0;EX.forEach(([k])=>{const a=num(s[k]),b=num(prev[k]);if(s[k]==null||prev[k]==null||a==null||b==null)return;if(a>b+1e-9)u++;else if(a<b-1e-9)w++});
    if(!u&&!w&&!EX.some(([k])=>s[k]!=null&&prev[k]!=null))return"";d=u&&!w?1:w&&!u?-1:0;why=u&&w?"some weights up, some down":"weights";
  }
  const t=d>0?"up":d<0?"down":"flat",l=`${TR[t][1]} vs ${short(pd(prev.date))} (${why})`;
  return`<svg class="tr ${t}" viewBox="0 0 24 24" role="img" aria-label="${esc(l)}"><title>${esc(l)}</title><path d="${TR[t][0]}"/></svg>`}
function renderTiles(){
  const l=sorted().filter(s=>tFilter==="all"||s.type===tFilter);
  const r=(ic,v,cls)=>`<span class="sr${cls?" "+cls:""}"><i>${SI[ic]}</i><span class="sn">${v}</span></span>`,rx=(name,w,x,reps)=>`<span class="sr srx"><i>${SI.db}</i><span class="sn">${name}</span><span class="sw">${w}</span><span class="sx">${x}</span><span class="sp">${reps}</span></span>`;
  $("sessTiles").innerHTML=l.length?l.map(s=>{const f=s.fit||{},m=moodOf(s.mood),hr=num(f.hr)!=null?esc(f.hr)+" bpm":"– bpm";
    const big=(v,l)=>`<span class="bv"><b>${v}</b><small>${l}</small></span>`;
    const body=s.type==="swim"?`<span class="bvs">${big(esc(s.lengths??"–"),"lengths")}${big(esc(num(s.minutes)??num(f.min)??"–")+" min","time")}${big(hr,"avg heart rate")}${big(num(s.pace100)?fmtPace(s.pace100):"–","pace /100 m")}${big(esc(s.longest??"–"),"lengths non-stop")}</span>`
      :EX.filter(([k])=>num(s[k])!=null).map(([k,,,c])=>rx(esc(SHORT[k]||exOf(k)[1]),`<b>${esc(amt(k,s[k]))}</b>`,c>1?"×2":"",isT(k)?"":esc(s.sets||"2×10"))).join("")+r("hr",`<b>${hr}</b>`,"hr");
    return`<button class="stile" data-day="${esc(s.date)}" style="${m?`border-color:${m[4]};`:""}"><span class="sth">${ico(s.type)}<b>${esc(pd(s.date).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"}))}</b>${sessTrend(s)}${moodTag(s.mood)}</span><span class="stv">${body}</span></button>`}).join(""):`<p class="empty">No ${tFilter==="all"?"sessions":tFilter==="swim"?"swims":"weights sessions"} yet.</p>`;
}
function renderCal(){
  const y=calM.getFullYear(),m=calM.getMonth();
  $("cTitle").textContent=calM.toLocaleDateString("en-GB",{month:"long",year:"numeric"});
  const first=new Date(y,m,1),off=(first.getDay()+6)%7,start=new Date(y,m,1-off),t=iso(today());
  let h=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>`<div class="dn">${d}</div>`).join("");
  for(let i=0;i<42;i++){const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),k=iso(d);
    if(i===35&&d.getMonth()!==m)break;
    const ss=sessions.filter(s=>s.date===k),pp=planned.filter(p=>p.date===k&&k>=t);
    h+=`<button class="cd${d.getMonth()!==m?" out":""}${k===t?" today":""}${k===selDay?" sel":""}" data-day="${k}" aria-label="${esc(nice(k))}"><span class="n">${d.getDate()}</span><span class="dots">${ss.map(s=>`<span class="dot ${s.type==="swim"?"s":"w"}"></span>`).join("")}${pp.map(()=>`<span class="dot p"></span>`).join("")}</span>${ss.filter(s=>moodOf(s.mood)).map(s=>`<span class="mbar" style="background:${moodOf(s.mood)[4]}"></span>`).join("")}</button>`}
  $("calgrid").innerHTML=h;renderDay();renderTiles();
}
const charts=[];
function line(el,pts,unit,color,fmt){fmt=fmt||(v=>Math.round(v*10)/10);const s=document.createElementNS("http://www.w3.org/2000/svg","svg");el.appendChild(s);
  const draw=()=>{const W=s.clientWidth,H=s.clientHeight;if(!W||!H)return;const L=34,R=14,T=14,B=24;
    if(!pts.length){s.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">No data yet</text>`;return}
    const ys=pts.map(p=>p.y),lo=Math.min(...ys),hi=Math.max(...ys),y0=lo>50?Math.floor(lo*0.8/10)*10:0,y1=hi>=10?Math.ceil(hi*1.15/5)*5:Math.ceil(hi*1.25);
    const xs=pts.map(p=>pd(p.x).getTime()),x0=Math.min(...xs),x1=Math.max(...xs);
    const X=t=>x1===x0?L+(W-L-R)/2:L+(t-x0)/(x1-x0)*(W-L-R),Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
    let g=`<line x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}" stroke="var(--line)"/>`;
    [y0,y1].forEach(v=>g+=`<text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${esc(fmt(v))}</text>`);
    g+=`<polyline fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" points="${pts.map(p=>X(pd(p.x).getTime())+","+Y(p.y)).join(" ")}"/>`;
    pts.forEach((p,i)=>{const cx=X(pd(p.x).getTime()),cy=Y(p.y);g+=`<circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}"/>`;if(i===pts.length-1||W>=520)g+=`<text x="${cx}" y="${cy-9}" text-anchor="${i===pts.length-1&&pts.length>1?"end":"middle"}">${esc(fmt(p.y))}${esc(unit)}</text>`});
    g+=`<text x="${L}" y="${H-6}">${esc(short(pd(pts[0].x)))}</text>`;if(pts.length>1)g+=`<text x="${W-R}" y="${H-6}" text-anchor="end">${esc(short(pd(pts[pts.length-1].x)))}</text>`;
    s.innerHTML=g};
  const ro=new ResizeObserver(draw);ro.observe(s);charts.push(ro);draw()}
function chartBox(host,title,sub,pts,unit,color,fmt){const d=document.createElement("div");d.className="chart";d.innerHTML=`<h3>${esc(title)}</h3><p class="note" style="margin:0 0 6px">${esc(sub)}</p><div class="fig"></div>`;host.appendChild(d);line(d.querySelector(".fig"),pts,unit,color,fmt)}
function renderStats(){
  charts.forEach(r=>r.disconnect());charts.length=0;
  const asc=sessions.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const sw=asc.filter(s=>s.type==="swim"),wt=asc.filter(s=>s.type==="weights");
  const m=iso(today()).slice(0,7),hr=asc.map(s=>s.fit&&num(s.fit.hr)).filter(v=>v!=null);
  const metres=sw.reduce((a,s)=>a+(num(s.meters)||0),0);
  const weeks=Math.max(1,Math.ceil((today()-W0+864e5)/6048e5));
  const tiles=[[asc.length,"sessions done"],[asc.filter(s=>String(s.date).startsWith(m)).length,"this month"],[(Math.round(asc.length/weeks*10)/10),"per week (goal 1–2)"],[metres?(metres/1000).toFixed(2).replace(/\.?0+$/,"")+" km":"0 km","swum in total"],[hr.length?Math.round(hr.reduce((a,b)=>a+b,0)/hr.length)+" bpm":"–","avg heart rate"]];
  $("tiles").innerHTML=tiles.map(([v,l])=>`<div class="tile"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("");
  const wc=$("wcharts");wc.innerHTML="";EX.forEach(([k,n,,c])=>chartBox(wc,n,isR(k)?"reps, both sides":isT(k)?"seconds held":c>1?"kg per dumbbell":"kg",wt.filter(s=>num(s[k])!=null).map(s=>({x:s.date,y:num(s[k])})),"","var(--wt)"));
  const sc=$("scharts");sc.innerHTML="";
  chartBox(sc,"Lengths per swim","25 m pool",sw.filter(s=>num(s.lengths)!=null).map(s=>({x:s.date,y:num(s.lengths)})),"","var(--pool)");
  chartBox(sc,"Pace per 100 m","lower is faster",sw.filter(s=>num(s.pace100)!=null).map(s=>({x:s.date,y:num(s.pace100)})),"","var(--pool)",fmtPace);
  chartBox(sc,"Longest without a rest","lengths in one go",sw.filter(s=>num(s.longest)!=null).map(s=>({x:s.date,y:num(s.longest)})),"","var(--pool)");
  chartBox(sc,"Lengths before a rest","the progress goal",sw.filter(s=>num(s.perRest)!=null).map(s=>({x:s.date,y:num(s.perRest)})),"","var(--pool)");
  chartBox(sc,"Average heart rate","from Apple Fitness, all sessions",asc.filter(s=>s.fit&&num(s.fit.hr)!=null).map(s=>({x:s.date,y:num(s.fit.hr)})),"","var(--rope)");
  let h="";const n=Math.max(4,weeks);
  for(let i=Math.max(0,n-10);i<n;i++){const a=(wkAdd(W0,i*7)),ai=iso(a),zi=iso(wkAdd(a,6));const ws=asc.filter(s=>s.date>=ai&&s.date<=zi);
    h+=`<div class="bar"><span>${esc(short(a))}</span><i>${ws.map(s=>`<b style="width:${100/3}%;background:${s.type==="swim"?"var(--pool)":"var(--wt)"}"></b>`).join("")}</i><span>${ws.length}</span></div>`}
  $("wkbars").innerHTML=h+`<p class="note">Each block is one session: orange for weights, blue for swims. The goal is 1–2 a week.</p>`;
}
let LANES={};
const isoWeek=d=>{const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const n=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-n);const y=new Date(Date.UTC(t.getUTCFullYear(),0,1));return Math.ceil(((t-y)/864e5+1)/7)};
const LT=i=>{const m=420+i*15;return Math.floor(m/60)+":"+String(m%60).padStart(2,"0")};
const laneKey=d=>{const w=d.getDay();return w===0||w===6?String(w):w+(isoWeek(d)%2?"o":"e")};
let lSel=null;
function renderLanes(){
  const t=today();if(!lSel)lSel=iso(t);
  let s="";for(let i=0;i<7;i++){const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()+i),k=iso(d);s+=`<button class="${k===lSel?"on":""}" data-ld="${k}" aria-pressed="${k===lSel}">${i===0?"Today":esc(d.toLocaleDateString("en-GB",{weekday:"short"}))}<small>${esc(short(d))}</small></button>`}
  $("lDays").innerHTML=s;
  const d=pd(lSel),key=laneKey(d),g=LANES[key]||"",wk=isoWeek(d),we=key.length===1;
  if(!g){$("lInfo").textContent="Connect the sheet to see the lane schedule.";$("lWin").innerHTML="";$("lGrid").innerHTML="";return}const rows=[];for(let i=0;i<62;i++)rows.push(g.slice(i*10,i*10+10));
  const fr=r=>(r.match(/W/g)||[]).length;
  const win=[];let st=-1;rows.forEach((r,i)=>{const ok=fr(r)>=2;if(ok&&st<0)st=i;if(!ok&&st>=0){win.push([st,i]);st=-1}});if(st>=0)win.push([st,62]);
  $("lInfo").textContent=nice(lSel)+" · "+(we?"same every week":"week "+wk+", "+(wk%2?"odd":"even")+" week")+" · good swim times (2+ free lanes):";
  $("lWin").innerHTML=win.length?win.map(([a,b])=>`<span>${LT(a)}–${LT(b)}</span>`).join(""):`<span>None</span>`;
  let ni=-1;if(lSel===iso(t)){const n=new Date();ni=Math.floor((n.getHours()*60+n.getMinutes()-420)/15)}
  let h="<span></span>"+Array.from({length:10},(_,i)=>`<span class="lh">${i}</span>`).join("")+`<span class="lh">free</span>`;
  rows.forEach((r,i)=>{if(r==="XXXXXXXXXX")return;const n=fr(r);h+=`<span class="lt${i%4===0?" hr":""}${i===ni?" now":""}">${i===ni?"now ":""}${LT(i)}</span>`+[...r].map(c=>`<span class="lc ${c}"></span>`).join("")+`<span class="lf${n>=2?" ok":""}">${n}</span>`});
  $("lGrid").innerHTML=h;
}
$("lDays").addEventListener("click",e=>{const b=e.target.closest("[data-ld]");if(b){lSel=b.dataset.ld;renderLanes()}});
function showView(){const v=(location.hash||"#plan").slice(1),ok=["plan","calendar","stats","lanes","settings","coach"].includes(v)?v:"plan";document.querySelectorAll(".v-coach").forEach(e=>e.hidden=ok!=="coach");document.querySelectorAll(".v-settings").forEach(e=>e.hidden=ok!=="settings");document.querySelectorAll(".v-lanes").forEach(e=>e.hidden=ok!=="lanes");if(ok==="lanes")renderLanes();
  document.querySelectorAll(".v-plan").forEach(e=>e.hidden=ok!=="plan");document.querySelectorAll(".v-calendar").forEach(e=>e.hidden=ok!=="calendar");document.querySelectorAll(".v-stats").forEach(e=>e.hidden=ok!=="stats");
  document.querySelectorAll("#views a").forEach(a=>a.classList.toggle("on",a.dataset.v===ok));if(ok==="stats")renderStats();if(ok==="calendar")renderCal()}
window.addEventListener("hashchange",showView);
$("cPrev").onclick=()=>{calM=new Date(calM.getFullYear(),calM.getMonth()-1,1);renderCal()};
$("cNext").onclick=()=>{calM=new Date(calM.getFullYear(),calM.getMonth()+1,1);renderCal()};
$("cToday").onclick=()=>{calM=new Date(today().getFullYear(),today().getMonth(),1);selDay=iso(today());renderCal()};
$("calgrid").addEventListener("click",e=>{const b=e.target.closest("[data-day]");if(b){selDay=b.dataset.day;renderCal()}});
$("tFilter").addEventListener("click",e=>{const b=e.target.closest("[data-f]");if(!b)return;tFilter=b.dataset.f;document.querySelectorAll("#tFilter button").forEach(x=>x.classList.toggle("on",x===b));renderTiles()});
$("sessTiles").addEventListener("click",e=>{const b=e.target.closest("[data-day]");if(!b)return;selDay=b.dataset.day;const d=pd(selDay);calM=new Date(d.getFullYear(),d.getMonth(),1);renderCal();$("calgrid").scrollIntoView({behavior:"smooth",block:"start"})});
function renderAll(){renderNext();renderWeeks();renderPlanned();renderLog();renderCal();if(!$("tiles").closest("[hidden]"))renderStats()}
let editing=null,formRatings={};
const rateStyle=v=>{const m=moodOf(v);return m?`background-color:${m[2]};color:${m[3]};border-color:${m[4]};font-weight:600`:""};
const rateSelect=(k,name)=>`<select data-rate="${k}" aria-label="${esc(name)}: how did it go?" style="${rateStyle(formRatings[k])}"><option value="">Rate</option>${MOOD.map(([v,l])=>`<option value="${v}"${formRatings[k]===v?" selected":""}>${l}</option>`).join("")}</select>`;
function formEx(){return editing?EX.filter(e=>e[5]||editing[e[0]]!=null):active()}
function buildWeightInputs(force){if($("fl").dataset.dirty&&!force)return;const n=nextWeights();
  $("lw").innerHTML=`<div class="exin exh" aria-hidden="true"><span>Exercise</span><span>kg / sec / reps</span><span>How did it go?</span></div>`+formEx().map(([k,name,,,,,,,m])=>{const v=editing?editing[k]??"":(x=>isT(k)&&!bwOk(k,x)?"":x)(n.ex.find(e=>e.k===k).kg);return`<div class="exin"><label for="w_${k}">${esc(name)}</label><input type="number" id="w_${k}" step="${isT(k)?1:0.5}" min="0" inputmode="decimal" placeholder="${isR(k)?"reps":isT(k)?"sec":""}" aria-label="${esc(name)} in ${isR(k)?"reps":isT(k)?"seconds":"kg"}" value="${esc(v)}">${rateSelect(k,name)}</div>`}).join("")}
$("lw").addEventListener("change",e=>{const b=e.target.closest("[data-rate]");if(!b)return;const k=b.dataset.rate,v=Number(b.value);if(v)formRatings[k]=v;else delete formRatings[k];$("fl").dataset.dirty="1";b.style.cssText=rateStyle(v)});
function resetForm(){editing=null;formRatings={};formMood=0;delete $("fl").dataset.dirty;$("fl").reset();$("ld").value=iso(today());$("lk").disabled=false;$("lk").onchange();drawFormMood();$("flTitle").textContent="Log a session";$("flSave").textContent="Save session";$("fl").hidden=true;$("flOpen").hidden=false;buildWeightInputs(true)}
const kind=t=>t==="swim"?"swim":"weights";
function openForm(t){resetForm();$("lk").value=kind(t);$("lk").onchange();$("flTitle").textContent="Log "+kind(t);$("fl").hidden=false;$("flOpen").hidden=true;$("ld").focus({preventScroll:true})}
$("flOpen").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openForm(b.dataset.open)});
function startEdit(s){
  resetForm();editing=s;formRatings={...s.ratings};formMood=num(s.mood)||0;drawFormMood();$("fl").dataset.dirty="1";
  $("lk").value=s.type;$("lk").disabled=true;$("lk").onchange();$("ld").value=s.date;$("lf").value=s.feel||"ok";$("ln").value=s.rawNotes??s.notes??"";
  const f=s.fit||{};[["fm",f.min],["fh",f.hr],["fk",f.kcal],["sl",s.lengths],["sm",s.meters],["sr",s.perRest],["sn",s.longest],["sx",s.rest],["sq",s.pace100?fmtPace(s.pace100).replace("'",":").replace('"',""):""]].forEach(([i,v])=>{$(i).value=v??""});
  buildWeightInputs(true);$("flTitle").textContent="Edit "+kind(s.type);$("flSave").textContent="Save changes";$("fl").hidden=false;$("flOpen").hidden=true;
  location.hash="#plan";setTimeout(()=>$("flTitle").scrollIntoView({behavior:"smooth",block:"start"}),60)}
$("flCancel").onclick=()=>resetForm();
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-edit],[data-rm]");if(!b)return;
  const s=sessions.find(x=>x.id===(b.dataset.edit||b.dataset.rm));if(!s)return;
  if(b.dataset.edit)return startEdit(s);
  if(!confirm(`Delete the ${s.type==="swim"?"swim":"weights session"} of ${nice(s.date)}? It is also removed from your Google Sheet.`))return;
  if(await save(()=>db.collection("sessions").doc(s.id).delete(),"Session deleted")&&editing&&editing.id===s.id)resetForm()});
$("tw").onclick=()=>{tab="w";renderPlan()};$("ts").onclick=()=>{tab="s";renderPlan()};
$("lk").onchange=()=>{const s=$("lk").value==="swim";$("lw").hidden=s;$("ls").hidden=!s};
$("ld").value=iso(today());
let formMood=0;const drawFormMood=()=>{$("lmood").innerHTML=moodButtons(formMood)};drawFormMood();
$("lmood").addEventListener("click",e=>{const b=e.target.closest("[data-mood]");if(!b)return;const v=Number(b.dataset.mood);formMood=formMood===v?0:v;$("fl").dataset.dirty="1";drawFormMood()});
document.addEventListener("click",async e=>{const b=e.target.closest("[data-sid]");if(!b)return;const v=Number(b.dataset.mood),s=sessions.find(x=>x.id===b.dataset.sid);if(!s||!db)return;await save(()=>db.collection("sessions").doc(s.id).update({mood:num(s.mood)===v?null:v}),"Saved")});
buildWeightInputs();
async function save(fn,ok){if(!store.connected){toast("Connect your sheet first, under Settings");return false}try{await fn();toast(ok);return true}catch(e){toast(e&&e.code==="quota_exceeded"?"Storage is full":"Couldn't save, try again");return false}}
$("fl").onsubmit=async e=>{e.preventDefault();
  const k=$("lk").value,d={type:k,date:$("ld").value,feel:$("lf").value,notes:$("ln").value.trim()};if(formMood)d.mood=formMood;
  const fit={};[["min","fm"],["hr","fh"],["kcal","fk"]].forEach(([a,b])=>{const v=num($(b).value);if($(b).value!==""&&v!=null)fit[a]=v});if(Object.keys(fit).length)d.fit=fit;
  if(k==="weights"){if(Object.keys(formRatings).length)d.ratings=Object.fromEntries(Object.entries(formRatings).filter(([x])=>$("w_"+x)&&$("w_"+x).value!==""));formEx().forEach(([x])=>{const el=$("w_"+x);if(!el)return;const v=num(el.value);if(el.value!==""&&v!=null)d[x]=v});const st=[...new Set(active().map(e=>e[4]))];if(st.length===1)d.sets=st[0]}
  else{[["lengths","sl"],["meters","sm"],["perRest","sr"],["longest","sn"]].forEach(([a,b])=>{const v=num($(b).value);if($(b).value!==""&&v!=null)d[a]=v});if($("sx").value.trim())d.rest=$("sx").value.trim();{const p=parsePace($("sq").value);if(p)d.pace100=p}}
  if(editing){
    const o=editing,c={},same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
    const put=(k,v,old)=>{if(!same(v,old))c[k]=v??null};
    put("date",d.date,o.date);put("feel",d.feel,o.feel||"ok");put("notes",d.notes,o.rawNotes??o.notes??"");put("mood",d.mood,num(o.mood)||undefined);
    if(k==="weights"){formEx().forEach(([x])=>put(x,d[x],o[x]));const r=x=>Object.entries(x||{}).sort().join();if(r(d.ratings)!==r(o.ratings))c.ratings=d.ratings||{}}
    else{["lengths","meters","perRest","longest"].forEach(x=>put(x,d[x],o[x]));put("rest",d.rest||"",o.rest||"");put("pace100",d.pace100,o.pace100)}
    const of=o.fit||{},cf={};["min","hr","kcal"].forEach(x=>{if(!same(fit[x],of[x]))cf[x]=fit[x]??null});
    if(Object.keys(cf).length){c.fit=cf;if(k==="swim"&&cf.min!=null&&o.minutes!=null)c.minutes=cf.min}
    if(!Object.keys(c).length){resetForm();toast("Nothing changed");return}
    if(await save(()=>db.collection("sessions").doc(o.id).update(c),"Changes saved"))resetForm();
    return}
  if(await save(()=>db.collection("sessions").add(d),"Session saved"))resetForm();
};
$("fp").onsubmit=async e=>{e.preventDefault();const d={date:$("pd").value,time:$("pt").value,type:$("pk").value};if(await save(()=>db.collection("planned").add(d),"Added to plan"))$("fp").reset()};
document.addEventListener("click",async e=>{const b=e.target.closest("[data-del]");if(b)await save(()=>db.collection("planned").doc(b.dataset.del).delete(),"Removed")});
document.addEventListener("submit",async e=>{const f=e.target.closest("[data-fit]");if(!f)return;e.preventDefault();const fit={};["min","hr","kcal"].forEach(n=>{const v=num(f.elements[n].value);if(f.elements[n].value!==""&&v!=null)fit[n]=v});if(Object.keys(fit).length)await save(()=>db.collection("sessions").doc(f.dataset.fit).update({fit}),"Fitness data added")});
showView();
$("fl").addEventListener("input",()=>{$("fl").dataset.dirty="1"});
store.onStatus(t=>{$("status").textContent=t});
// Guided weights session: one exercise at a time, then the closing details.
const SK="training-session-v1";let S=null,sTick=null;
try{S=JSON.parse(localStorage.getItem(SK)||"null")}catch(e){S=null}
const sKeep=()=>{try{S?localStorage.setItem(SK,JSON.stringify(S)):localStorage.removeItem(SK)}catch(e){};if(S)lvSoon()};
// Sets from "2x10" / "2×20–30 sec"; 1 when none (the same rule as the watch).
const nSets=k=>{const x=exOf(k),m=String(x&&x[4]||"").match(/^\s*(\d+)\s*[x×X]/);return m?Math.min(10,Math.max(1,+m[1])):1};
// The workout runs on the iPhone and the Apple Watch at the same time: each change goes to the other (native app only).
let lvApply=false,lvT=null;
const lvH=()=>{try{return window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.native}catch(e){return null}};
const LVS=["ex","rate","skip","end"];
// "Felt Row most in: …" for the muscles tapped on the figure; "" when none.
const feltTxt=e=>{const x=exOf(e.k),mt=x&&Muscles.markText(e.marks);if(!mt)return"";const exp=Muscles.label(x[8]);return`Felt ${x[1]} most in: ${mt}${exp?` (meant for ${exp.split(" · ")[0].toLowerCase()})`:""}`};
// Notes, muscles and skip details exist only on the iPhone: they go to the watch, which saves them when you finish there.
const lvOut=end=>({start:S.start,t:S.t,by:"phone",end:end||null,i:S.i,step:LVS.includes(S.step)?S.step:(LVS.includes(S.prev)?S.prev:"ex"),
  ex:S.ex.map(e=>{const v=num(e.v);return{k:e.k,v:e.v!==""&&v!=null?v:null,s:e.s||0,r:e.r||0,skip:!!e.skip,why:e.why||null,whyText:String(e.whyText||"").trim()||null,felt:feltTxt(e)||null}}),mood:S.end.mood||0,feel:S.end.feel||"ok",notes:String(S.end.notes||"").trim()||null});
const lvSend=end=>{const h=lvH();if(!h||!S)return;S.t=Date.now();try{localStorage.setItem(SK,JSON.stringify(S))}catch(e){}try{h.postMessage("live:"+JSON.stringify(lvOut(end)))}catch(e){}};
const lvSoon=()=>{if(lvApply||!lvH())return;clearTimeout(lvT);lvT=setTimeout(()=>lvSend(),250)};
// Native iPhone app: the screen stays on while the workout is open.
const awake=on=>{const h=lvH();if(h)try{h.postMessage("awake:"+(on?"on":"off"))}catch(e){}};
const lvEnd=end=>{clearTimeout(lvT);lvSend(end)};
function lvIn(o){if(!o||typeof o!=="object"||!Array.isArray(o.ex)||typeof o.start!=="number"||typeof o.t!=="number")return;
  if(o.end){if(S&&S.start===o.start){clearTimeout(lvT);S=null;sKeep();sClose();toast(o.end==="saved"?"Session saved on your Watch":"Session discarded on your Watch")}return}
  const fresh=!S||S.start!==o.start;
  if(Date.now()-o.t>6*36e5||(!fresh&&(S.t||0)>=o.t)||(fresh&&S&&(S.t||0)>o.t))return;
  const old={};if(!fresh)S.ex.forEach(e=>old[e.k]=e);
  const ex=o.ex.filter(x=>x&&exOf(x.k)).map(x=>{const e=old[x.k]||{k:x.k,marks:[]};e.v=x.v==null?"":x.v;e.s=x.s|0;e.r=x.r|0;e.skip=!!x.skip;e.why=x.why||"";return e});
  if(!ex.length)return;
  lvApply=true;
  try{const was=$("sess"),shown=!!(was&&!was.hidden),prevI=S&&S.i;
    if(fresh)S={start:o.start,i:0,step:"ex",ex:[],end:{}};
    S.ex=ex;S.i=Math.min(Math.max(0,o.i|0),ex.length-1);
    const st=LVS.includes(o.step)?o.step:"ex";if(S.step==="menu")S.prev=st;else S.step=st;
    S.end.mood=o.mood|0;if(o.feel)S.end.feel=o.feel;S.t=o.t;sKeep();
    if(fresh&&!shown)startSession();
    else if(shown){const a=document.activeElement;if(!(a&&was.contains(a)&&/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)))sRender();if(prevI!==S.i)was.scrollTop=0}
  }finally{lvApply=false}}
const CHIP={"2.5":"background:var(--ink);color:var(--bg)","1.25":"background:var(--pool);color:#fff","0.5":"background:var(--rope);color:#fff"};
const sKg=e=>{const kg=num(e.v);return`<span class="kgv">${e.v!==""&&kg!=null?trend({k:e.k,kg})+esc(amt(e.k,e.v)):esc(isT(e.k)?tgt(e.k):"–")}</span>${since(e.k)}`};
const sMid=(e,x)=>{if(!x[3]||isT(e.k))return`<input id="sAmt" class="sbig" type="number" min="0" step="1" inputmode="numeric" value="${esc(e.v)}" placeholder="${esc(tgt(e.k).replace(/\D+$/,""))}" aria-label="${esc(x[1])} in ${isR(e.k)?"reps":"seconds"}"><span class="mute">${isR(e.k)?"reps":"seconds"} · <span style="white-space:nowrap">target ${esc(tgt(e.k))}</span></span>`;
  const kg=num(e.v)||0,c={};plateList(kg).forEach(p=>c[p]=(c[p]||0)+1);
  return`<div class="sbl">${bell(kg)}${x[3]>1?`<span class="cnt">×${x[3]}</span>`:""}</div><div class="schips"><span class="mute">Each end:</span>${Object.keys(c).length?Object.keys(c).map(p=>`<span class="schip" style="${CHIP[p]}">${c[p]>1?c[p]+"× ":""}${p} kg</span>`).join(""):`<span class="mute">bar only</span>`}</div>`};
const sCard=(e,x)=>`<button type="button" class="sq" data-s="minus" aria-label="${isT(e.k)?"Less":"Lighter"}">−</button><div class="smid">${sMid(e,x)}</div><button type="button" class="sq" data-s="plus" aria-label="${isT(e.k)?"More":"Heavier"}">+</button>`;
const sUpd=(e,full)=>{const k=$("sKg");if(k)k.innerHTML=sKg(e);const c=$("sCard");if(c&&full)c.innerHTML=sCard(e,exOf(e.k))};
const SKIPS=["Pain or discomfort","No time","Too tired","Missing equipment","Other"];
const gHtml=k=>{const g=(window.Guides||{})[k];if(!g)return"";return`${typeof Anim!=="undefined"?Anim.html(k,exOf(k)):""}<ol>${g.steps.map(t=>`<li>${esc(t)}</li>`).join("")}</ol>${g.feel?`<p><b>Where you should feel it:</b> ${esc(g.feel)}</p>`:""}${(g.tips||[]).length?`<ul>${g.tips.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`:""}${/^https:\/\/www\.youtube\.com\//.test(g.video||"")?`<a class="gvid" href="${esc(g.video)}" target="_blank" rel="noopener noreferrer">▶ Watch a short video</a>`:""}`};
const sEl=()=>{let o=$("sess");if(!o){o=document.createElement("div");o.id="sess";o.className="sess";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Workout session");o.hidden=true;document.body.appendChild(o);o.addEventListener("click",sClick);o.addEventListener("input",sInput);o.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.dataset&&e.target.dataset.mk){e.preventDefault();e.target.dispatchEvent(new MouseEvent("click",{bubbles:true}))}})}return o};
const clock=()=>{const t=Math.max(0,Math.floor((Date.now()-S.start)/1000));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
function startSession(){
  if(!S){if(!active().length){toast("Connect your sheet first, under Settings");return}
    const n=nextWeights();S={start:Date.now(),i:0,step:"ex",ex:n.ex.map(e=>({k:e.k,v:isT(e.k)&&!bwOk(e.k,e.kg)?"":e.kg,marks:[]})),end:{}}}
  const o=sEl();o.hidden=false;document.body.classList.add("noscroll");awake(true);sKeep();sRender();
  clearInterval(sTick);sTick=setInterval(()=>{const c=$("sTime");if(c&&S)c.textContent=clock()},1000)}
function sClose(){awake(false);const o=$("sess");if(o){o.hidden=true;o.innerHTML=""}document.body.classList.remove("noscroll");clearInterval(sTick);renderNext()}
function sHead(label,pct){return`<div class="sh"><span>${esc(label)}</span><span class="stime" id="sTime" aria-label="Time since start">${clock()}</span><button type="button" class="sx" data-s="menu" aria-label="Pause or stop the session">✕</button></div><div class="sseg" aria-hidden="true">${S.ex.map((e,i)=>`<i class="${e.skip?"sk":e.r?"dn":""}${S.step!=="end"&&i===S.i?" cur":""}"></i>`).join("")}</div>`}
function sRender(){
  const o=sEl();if(!S)return sClose();
  if(S.step==="end")return sEnd(o);
  const N=S.ex.length,e=S.ex[S.i],x=exOf(e.k);if(!x){S.step="end";return sRender()}
  const ns=nSets(e.k),moreSets=(e.s||0)+1<ns,last=S.i===N-1,unit=isR(e.k)?"Reps":isT(e.k)?"Seconds":x[3]>1?"Kg per dumbbell":"Kg";
  let panel="";
  if(S.step==="rate")panel=`<div class="sp"><h3>How did ${esc(x[1])} go?</h3><div class="moods">${moodButtons(e.r)}</div><button type="button" class="slink" data-s="back">Back to the exercise</button></div>`;
  else if(S.step==="skip")panel=`<div class="sp"><h3>Why skip ${esc(x[1])}?</h3><p class="mute">Optional. The coach can use this later.</p><div class="chips">${SKIPS.map(r=>`<button type="button" class="chip${e.why===r?" on":""}" data-rs="${esc(r)}" aria-pressed="${e.why===r}">${esc(r)}</button>`).join("")}</div><label class="sfull">More detail<textarea id="sWhy" rows="2" placeholder="Left shoulder felt sharp on the way up">${esc(e.whyText||"")}</textarea></label><div class="srow"><button type="button" data-s="back">Back</button><button type="button" class="pri" data-s="skipok">Skip exercise</button></div></div>`;
  else if(S.step==="menu")panel=`<div class="sp"><h3>Pause the session?</h3><p class="mute">Your progress stays on this device. Pick it up again with Resume session.</p><div class="srow"><button type="button" data-s="back">Keep going</button><button type="button" class="pri" data-s="pause">Pause</button></div><button type="button" class="slink danger" data-s="discard">Discard this session</button></div>`;
  const mt=Muscles.markText(e.marks);
  o.innerHTML=`<div class="in">${sHead(`Exercise ${S.i+1} of ${N}`,S.i/N*100)}
  <div class="shd"><h2 class="sname">${esc(x[1])}${ns>1?`<span class="sdots" role="img" aria-label="Set ${Math.min((e.s||0)+1,ns)} of ${ns}">${Array.from({length:ns},(_,k)=>`<i class="${k<(e.s||0)?"on":k===(e.s||0)?"cur":""}"></i>`).join("")}</span>`:""}</h2><span class="kg skg" id="sKg">${sKg(e)}</span></div><p class="mute smeta">${esc(x[4])} · ${esc(x[2])}</p>
  <div class="scard" id="sCard">${sCard(e,x)}</div>
  <div class="sfig">${Muscles.tap(x[8],e.marks)}<p class="smarks" id="sMarks">${mt?"You feel it: "+esc(mt):""}</p></div>
  ${(window.Guides||{})[e.k]?`<details class="sguide"><summary>How to do it</summary><div class="gpanel">${gHtml(e.k)}</div></details>`:""}
  </div>${panel?`<div class="smodal" data-s="back"><div class="spanel" role="dialog" aria-modal="true">${panel}</div></div>`:""}
  ${S.step==="ex"?`<div class="sfoot">${S.i?`<button type="button" data-s="prev" aria-label="Previous exercise">‹</button>`:""}<button type="button" data-s="skip">Skip</button><button type="button" class="pri" data-s="done">${moreSets?"Next set":last?"Finish":"Next"}</button></div>`:""}`;
  if(panel){const p=o.querySelector(".spanel");const f=p.querySelector("button,textarea");if(f)f.focus({preventScroll:true})}}
function sNext(){if(S.i<S.ex.length-1){S.i++;S.step="ex"}else S.step="end";sKeep();sRender();$("sess").scrollTop=0}
function sEnd(o){
  const N=S.ex.length,mins=Math.max(1,Math.round((Date.now()-S.start)/6e4)),E=S.end;if(E.min==null)E.min=mins;
  o.innerHTML=`<div class="in">${sHead("Last step",100)}<h2 class="sname">Workout done</h2>
  <div class="ssum">${S.ex.map((e,i)=>{const x=exOf(e.k);return`<button type="button" class="sumrow" data-go="${i}"><span>${esc(x?x[1]:e.k)}</span><span>${e.skip?`<span class="mute">Skipped</span>`:`${esc(e.v===""?"–":amt(e.k,e.v))} ${moodTag(e.r)}`}</span></button>`}).join("")}</div>
  <fieldset class="moodset"><legend>How did it go?</legend><div class="moods" id="sMood">${moodButtons(E.mood)}</div></fieldset>
  <div class="grid">
    <label>Last reps felt<select id="sFeel">${[["easy","Easy"],["ok","OK, felt it"],["hard","Hard"]].map(([v,l])=>`<option value="${v}"${(E.feel||"ok")===v?" selected":""}>${l}</option>`).join("")}</select></label>
    <label>Minutes<input type="number" id="sMin" min="0" step="1" value="${esc(E.min)}"><small class="mute">Since you pressed Start</small></label>
    <label>Avg heart rate<input type="number" id="sHr" min="0" inputmode="numeric" value="${esc(E.hr??"")}"></label>
    <label>Active kcal<input type="number" id="sKcal" min="0" inputmode="numeric" value="${esc(E.kcal??"")}"></label>
  </div>
  <label class="sfull">Notes<textarea id="sNotes" rows="3">${esc(E.notes||"")}</textarea></label>
  ${sAuto().length?`<p class="mute sauto"><b>Added to your notes:</b> ${esc(sAuto().join(". "))}</p>`:""}
  </div><div class="sfoot"><button type="button" data-s="prevend">Back</button><button type="button" class="pri" data-s="save">Save session</button></div>`}
function sAuto(){const out=[];
  S.ex.forEach(e=>{const t=!e.skip&&feltTxt(e);if(t)out.push(t)});
  S.ex.filter(e=>e.skip).forEach(e=>{const x=exOf(e.k);out.push(`Skipped ${x?x[1]:e.k}${e.why||e.whyText?": "+[e.why,e.whyText].filter(Boolean).join(", ").toLowerCase():""}`)});
  return out}
async function sSave(){
  const E=S.end,d={type:"weights",date:iso(new Date(S.start)),feel:E.feel||"ok",notes:[String(E.notes||"").trim()].concat(sAuto()).filter(Boolean).join(". ")};
  if(E.mood)d.mood=E.mood;
  const fit={};[["min",E.min],["hr",E.hr],["kcal",E.kcal]].forEach(([a,v])=>{const n=num(v);if(v!==""&&v!=null&&n!=null)fit[a]=n});if(Object.keys(fit).length)d.fit=fit;
  const r={};S.ex.forEach(e=>{if(e.skip)return;const v=num(e.v);if(e.v!==""&&v!=null)d[e.k]=v;if(e.r&&d[e.k]!=null)r[e.k]=e.r});if(Object.keys(r).length)d.ratings=r;
  const st=[...new Set(active().map(e=>e[4]))];if(st.length===1)d.sets=st[0];
  if(!S.ex.some(e=>d[e.k]!=null)){toast("Nothing to save yet: every exercise was skipped");return}
  if(await save(()=>db.collection("sessions").add(d),"Session saved")){lvEnd("saved");S=null;sKeep();sClose()}}
function sInput(e){if(!S)return;const t=e.target,x=S.ex[S.i],E=S.end;
  if(t.id==="sAmt"){x.v=t.value;sUpd(x,false)}else if(t.id==="sWhy")x.whyText=t.value;
  else if(t.id==="sFeel")E.feel=t.value;else if(t.id==="sMin")E.min=t.value;else if(t.id==="sHr")E.hr=t.value;else if(t.id==="sKcal")E.kcal=t.value;else if(t.id==="sNotes")E.notes=t.value;
  else return;sKeep()}
function sClick(ev){if(!S)return;const t=ev.target,e=S.ex[S.i];
  const mk=t.closest("[data-mk]");if(mk&&S.step==="ex"){const id=mk.dataset.mk,i=e.marks.indexOf(id);i<0?e.marks.push(id):e.marks.splice(i,1);sKeep();
    mk.classList.toggle("mmark",i<0);mk.setAttribute("aria-pressed",String(i<0));const m=Muscles.markText(e.marks);$("sMarks").textContent=m?"You feel it: "+m:"";return}
  const mo=t.closest("[data-mood]");if(mo){const v=Number(mo.dataset.mood);
    if(S.step==="end"){S.end.mood=S.end.mood===v?0:v;sKeep();$("sMood").innerHTML=moodButtons(S.end.mood);return}
    if(S.step==="rate"){e.r=v;e.skip=false;sKeep();mo.closest(".moods").innerHTML=moodButtons(v);setTimeout(sNext,280);return}}
  const ch=t.closest("[data-rs]");if(ch){e.why=e.why===ch.dataset.rs?"":ch.dataset.rs;sKeep();ch.parentElement.querySelectorAll(".chip").forEach(c=>{const on=c.dataset.rs===e.why;c.classList.toggle("on",on);c.setAttribute("aria-pressed",String(on))});return}
  const go=t.closest("[data-go]");if(go){S.i=Number(go.dataset.go);S.step="ex";sKeep();sRender();$("sess").scrollTop=0;return}
  if(t.classList.contains("smodal")){S.step=S.step==="menu"&&S.prev==="end"?"end":"ex";sKeep();sRender();return}
  const b=t.closest("[data-s]");if(!b||b.classList.contains("smodal"))return;const a=b.dataset.s;
  if(a==="minus"||a==="plus"){const cur=e.v!==""&&num(e.v)!=null?num(e.v):(isT(e.k)?(parseInt(tgt(e.k))||0):0),nv=a==="plus"?(isT(e.k)?cur+stp(e.k):up(cur)):(isT(e.k)?Math.max(0,cur-stp(e.k)):down(cur));e.v=nv;const ai=$("sAmt");if(ai)ai.value=nv;sUpd(e,!ai);sKeep();return}
  if(a==="done"){const n=nSets(e.k);if((e.s||0)+1<n){e.s=(e.s||0)+1;sKeep();sRender();return}e.s=n;e.skip=false;S.step="rate"}
  else if(a==="skip")S.step="skip";
  else if(a==="skipok"){e.skip=true;e.r=0;S.step="ex";sNext();return}
  else if(a==="back"){if(S.step==="rate")e.s=Math.max(0,nSets(e.k)-1);S.step=S.step==="menu"&&S.prev==="end"?"end":"ex"}
  else if(a==="prev"){S.i=Math.max(0,S.i-1);S.step="ex"}
  else if(a==="prevend"){S.i=S.ex.length-1;S.step="ex"}
  else if(a==="menu"){S.prev=S.step;S.step="menu"}
  else if(a==="pause"){S.step=S.prev==="end"?"end":"ex";sKeep();sClose();toast("Session paused");return}
  else if(a==="discard"){if(!confirm("Discard this session? Nothing will be saved."))return;lvEnd("discarded");S=null;sKeep();sClose();toast("Session discarded");return}
  else if(a==="save"){sSave();return}
  sKeep();sRender()}
document.addEventListener("click",e=>{if(e.target.closest("[data-start]"))startSession()});
window.TrainingApp={get demo(){return store.demo},live:lvIn,
  // Demo mode on the Watch: its data, and the sessions it saves (only kept while demo mode is on).
  demoWatch:()=>{if(!store.demo)return null;const v=store.current;return{sheet:{sessions:v.sessions||[],planned:v.planned||[],swimPlan:v.swimPlan||null,settings:v.settings||null},weights:TrainingApp.widget(true)}},
  demoAdd:d=>{if(store.demo&&d&&typeof d==="object"&&(d.type==="weights"||d.type==="swim"))store.db.collection("sessions").add(d)},
  login:async(u,t,d)=>{await store.login(u,t,d);setBox()},sync:()=>store.sync(),refresh:()=>store.refresh(),widget:all=>{if(store.demo&&!all)return null;try{const n=nextWeights();return{why:n.why||"",steps:STEPS,ex:n.ex.map(e=>{const x=exOf(e.k)||[];return{k:e.k,name:String(x[1]||e.k),amt:showAmt(e.k,e.kg),up:!!e.up,kg:isT(e.k)&&!bwOk(e.k,e.kg)?null:num(e.kg),unit:isR(e.k)?"reps":isT(e.k)?"s":"kg",sets:String(x[4]||""),detail:String(x[2]||""),n:Number(x[3])||0}})}}catch(e){return null}}};
store.on(v=>{
  sessions=v.sessions;swimPlan=v.swimPlan;{const c=$("restWC");if(c)c.checked=!!(v.settings&&v.settings.restWarmCool)}
  planned=v.planned.filter(p=>!sessions.some(s=>s.date===p.date&&s.type===p.type));
  const G=window.Guides||(window.Guides={}),alias=e=>String(e.name||"").toLowerCase().replace(/[^a-z]/g,""),info=e=>(window.ExInfo||{})[alias(e)],
    mus=e=>{const i=info(e);if(i&&(i.main||i.also))return Muscles.of(e.key,i.main+"|"+i.also);const m=Muscles.of(e.key,e.muscles);return m.main.length||m.also.length?m:Muscles.of(alias(e),e.muscles)};
  v.exercises.forEach(e=>{const i=info(e);if(i&&i.steps&&i.steps.length)G[e.key]={feel:i.feel,steps:i.steps,tips:i.tips||[],video:i.video};else if(!G[e.key]&&G[alias(e)])G[e.key]=G[alias(e)]});
  EX=v.exercises.filter(e=>/^[a-z0-9_]+$/.test(e.key)).map(e=>[e.key,e.name,e.detail,Math.min(2,Math.max(0,Number(e.n)||0)),e.sets,e.active,e.next,e.after,mus(e)]);
  START=Object.fromEntries(v.exercises.map(e=>[e.key,e.start]));
  LANES=v.lanes||{};$("lPlace").textContent=(v.laneInfo||{}).place||"";$("lSource").textContent=(v.laneInfo||{}).source||"";
  W0=mondayOf(sessions.length?pd(sessions.map(s=>s.date).sort()[0]):today());REV0=wkAdd(W0,15);
  const open=!!document.activeElement?.closest?.("#log form");
  if(!open)renderAll();else{renderNext();renderWeeks();renderPlanned()}
  buildWeightInputs();showView();
});
const setBox=()=>{$("setUrl").value=store.url;$("setState").textContent=store.google?"Signed in with Google. Your sheet is connected.":store.connected?"Connected to your Google Sheet with an access code.":"Not connected yet."};setBox();
$("fs").onsubmit=async e=>{e.preventDefault();const url=$("setUrl").value.trim(),key=$("setKey").value.trim();
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)&&!/^http:\/\/localhost:\d+\/exec$/.test(url)){$("setState").textContent="The link should start with https://script.google.com/macros/s/ and end with /exec.";return}
  $("setState").textContent="Connecting…";
  try{await store.connect(url,key);$("setKey").value="";setBox();location.hash="#plan"}catch(x){$("setState").textContent="Couldn't connect: "+x.message}};
document.documentElement.toggleAttribute("data-demo",store.demo);$("demoOn").checked=store.demo;
$("demoOn").onchange=e=>{if(e.target.checked&&!store.connected){e.target.checked=false;toast("Connect your sheet first, under Settings");return}
  if(!e.target.checked&&!confirm("Leave demo mode? Everything you changed in demo mode is thrown away.")){e.target.checked=true;return}
  store.setDemo(e.target.checked);toast(e.target.checked?"Demo mode on: changes stay on this device":"Demo mode off: back to your real data")};
$("restWC").onchange=e=>{if(!store.connected){e.target.checked=!e.target.checked;toast("Connect your sheet first, under Settings");return}store.setting("restWarmCool",e.target.checked);toast("Saved. Swims are being worked out again")};
$("forget").onclick=()=>{if(confirm(store.pending?"Some changes are not in the sheet yet and will be lost. Disconnect this device?":"Disconnect this device? Your sheet keeps everything.")){store.forget();setBox()}};
const ld=$("loader"),hideLd=()=>{if(!ld||ld.dataset.h)return;ld.dataset.h=1;const p=document.documentElement.dataset.ld!=="gym"&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&ld.querySelector(".ld-pool");
  if(p)ld.classList.add("splash");else ld.classList.add("out");
  setTimeout(()=>ld.remove(),p?2300:800)};
store.on(()=>{try{const h=window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.native;if(h)h.postMessage("changed")}catch(e){}});store.onStatus(t=>{if(t!=="Syncing…")hideLd()});setTimeout(hideLd,20000);if(ld)ld.onclick=hideLd;
if(store.connected){$("status").textContent="Loading…";store.sync()}else{$("status").textContent="Not connected";location.hash="#settings";hideLd()}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)store.sync()});
window.addEventListener("online",()=>store.sync());
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
})();
