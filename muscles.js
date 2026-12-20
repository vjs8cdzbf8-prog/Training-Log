const Muscles=(()=>{
  const NAMES={chest:"Chest",shoulders:"Shoulders",biceps:"Biceps",triceps:"Triceps",forearms:"Forearms",core:"Core",traps:"Traps",upperback:"Upper back",lowerback:"Lower back",glutes:"Glutes",quads:"Quads",hamstrings:"Hamstrings",calves:"Calves"};
  const DEFAULTS={
    squat:{main:["quads","glutes"],also:["hamstrings","core"]},
    row:{main:["upperback"],also:["biceps","shoulders","forearms"]},
    floor:{main:["chest","triceps"],also:["shoulders"]},
    rdl:{main:["hamstrings","glutes"],also:["lowerback","forearms"]},
    ohp:{main:["shoulders"],also:["triceps","traps"]},
    plank:{main:["core"],also:["shoulders","glutes","quads"]},
    deadbug:{main:["core"],also:["quads"]}};
  const SWIM={main:["upperback","shoulders"],also:["chest","triceps","core","glutes","quads","hamstrings"]};
  const BODY=["M50 25L57 29Q74 33 76 44L72 70Q69 85 70 98L72 108L50 112Z","M72 35Q84 38 85 50L88 76Q89 92 91 108L84 111Q79 92 76 76L71 50Z","M51 106L72 104Q77 128 72 152Q74 172 67 197L58 197Q58 170 56 154Q51 130 51 106Z"];
  const ARM={shoulders:"M67 34Q80 35 83 50Q76 53 72 47Q72 39 67 34Z",forearms:"M78 78Q84 75 87 80Q89 92 89 104L84 106Q80 92 78 78Z"};
  const UPPER="M74 54Q81 52 83.5 60L85 74Q79 77 77 72Z",CALF="M59 158Q69 154 71 164Q70 180 65 192L60 192Z";
  const FRONT={...ARM,biceps:UPPER,calves:CALF,traps:"M52 29L57 30L66 34L51 36Z",chest:"M51 38Q62 34 70 40Q72 52 66 57Q57 60 51 56Z",core:"M51 60L64 60Q67 75 66 92Q60 102 51 106Z",quads:"M53 112L70 110Q75 130 70 149Q62 154 58 148Q53 130 53 112Z"};
  const BACK={...ARM,triceps:UPPER,calves:CALF,traps:"M50 28L56 29L67 34Q60 40 57 50L50 62Z",upperback:"M59 47Q64 42 71 48Q72 62 67 75Q60 79 54 72L52 65Z",lowerback:"M50 72L54 76Q60 81 66 80L67 93Q58 95 50 97Z",glutes:"M51 99Q62 94 69 98Q74 110 69 117Q58 122 51 116Z",hamstrings:"M53 122Q62 124 71 120Q74 135 70 149Q62 153 58 149Z"};
  const list=s=>String(s||"").toLowerCase().split(",").map(x=>x.replace(/[^a-z]/g,"")).filter(x=>NAMES[x]);
  const of=(key,text)=>{const[a,b]=String(text||"").split("|"),main=list(a),also=list(b);return main.length||also.length?{main,also}:DEFAULTS[key]||{main:[],also:[]}};
  const merge=all=>{const main=[...new Set(all.flatMap(m=>m.main))];return{main,also:[...new Set(all.flatMap(m=>m.also))].filter(x=>!main.includes(x))}};
  const names=l=>l.map(x=>NAMES[x]).join(", ");
  const label=m=>[names(m.main),m.also.length?"also "+names(m.also).toLowerCase():""].filter(Boolean).join(" · ");
  function side(parts,m,x){
    const p=(d,c)=>`<path class="${c}" d="${d}"/>`,half=BODY.map(d=>p(d,"mbase")).join("")+Object.keys(parts).map(k=>p(parts[k],m.main.includes(k)?"mmain":m.also.includes(k)?"malso":"moff")).join("");
    return`<g transform="translate(${x} 0)"><circle class="mbase" cx="50" cy="15" r="11"/><g>${half}</g><g transform="translate(100 0) scale(-1 1)">${half}</g></g>`}
  const svg=(m,cls)=>`<svg class="body ${cls||""}" viewBox="5 0 190 200" role="img" aria-label="Front and back view. ${label(m)}">${side(FRONT,m,0)}${side(BACK,m,100)}</svg>`;
  const text=m=>`<div class="mtxt">${m.main.length?`<b>${names(m.main)}</b>`:""}${m.also.length?`<span>also ${names(m.also).toLowerCase()}</span>`:""}</div>`;
  const block=(m,cls)=>m.main.length||m.also.length?`<div class="mus">${svg(m,cls)}<div class="mtxt">${m.main.length?`<b>${names(m.main)}</b>`:""}${m.also.length?`<span>also ${names(m.also).toLowerCase()}</span>`:""}</div></div>`:"";
  function tapSide(parts,m,x,marks,front){
    const half=(sd,mir)=>BODY.map(d=>`<path class="mbase" d="${d}"/>`).join("")+Object.keys(parts).map(k=>{const id=k+":"+sd,on=marks.includes(id);return`<path class="${m.main.includes(k)?"mmain":m.also.includes(k)?"malso":"moff"}${on?" mmark":""}" d="${parts[k]}" data-mk="${id}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${(sd==="L"?"Left ":"Right ")+NAMES[k].toLowerCase()}"/>`}).join("");
    return`<g transform="translate(${x} 0)"><circle class="mbase" cx="50" cy="15" r="11"/><g>${half(front?"L":"R")}</g><g transform="translate(100 0) scale(-1 1)">${half(front?"R":"L")}</g></g>`}
  const tap=(m,marks)=>`<svg class="body tap" viewBox="5 0 190 200"><text x="50" y="199" class="mlbl">Front</text><text x="150" y="199" class="mlbl">Back</text>${tapSide(FRONT,m,0,marks||[],true)}${tapSide(BACK,m,100,marks||[],false)}</svg>`;
  const markText=marks=>{const by={};(marks||[]).forEach(id=>{const[k,sd]=id.split(":");if(NAMES[k])(by[k]=by[k]||new Set).add(sd)});return Object.keys(by).map(k=>(by[k].size>1?"both ":by[k].has("L")?"left ":"right ")+NAMES[k].toLowerCase()).join(", ")};
  return{of,merge,label,svg,block,names:text,SWIM,tap,markText,NAMES,raw:{BODY,FRONT,BACK}}
})();
