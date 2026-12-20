// Exercise animations: a simple moving pictogram next to the body figure,
// with the muscles lighting up at the moment you should feel them.
const Anim=(()=>{
  const R=d=>d*Math.PI/180,dv=(a,l)=>({x:Math.sin(R(a))*l,y:-Math.cos(R(a))*l}),add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
  const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,lerp=(a,b,t)=>a+(b-a)*t;
  const STAND={torso:4,th:178,sh:182,ft:90,ua:180,fa:180};
  const P=o=>({...STAND,...o});
  // Angles in degrees: 0 points up, 90 points to the right (the way the figure faces).
  // Far-side limbs (th2, sh2, ua2, fa2...) copy the near side unless given.
  const DEF={
    squat:{db:"goblet",anchor:["A",120,188],
      poses:[P({torso:5,ua:165,fa:25}),P({torso:35,th:92,sh:218,ua:178,fa:60})],
      seq:[[1,1.8,"Sit back and down",{quads:.95,glutes:.8,also:.6}],[1,.5,"Bottom: feel your thighs and glutes",{quads:1,glutes:.95,also:.65}],[0,1.4,"Push through your feet",{quads:.5,glutes:1,also:.4}],[0,.8,"Stand tall, squeeze your glutes",{quads:.2,glutes:.5,also:.2}]]},
    row:{db:"near",anchor:["A",96,188],prop:"bench",
      poses:[P({torso:78,th:168,sh:190,ua:180,fa:180,ua2:150,fa2:178}),P({torso:78,th:168,sh:190,ua:262,fa:182,ua2:150,fa2:178})],
      seq:[[1,1.2,"Pull your elbow up to your hip",{main:.9,also:.6}],[1,.5,"Squeeze your shoulder blade",{main:1,also:.6}],[0,1.6,"Lower slowly, arm long",{main:.45,also:.3}],[0,.6,"Back flat, look at the floor",{main:.2,also:.15}]]},
    floor:{db:"both",anchor:["H",108,184],wide:1,
      poses:[P({torso:270,head:272,th:38,sh:150,ft:90,ua:112,fa:2}),P({torso:270,head:272,th:38,sh:150,ft:90,ua:2,fa:2})],
      seq:[[1,1.2,"Press the dumbbells up",{main:.95,also:.6}],[1,.4,"Arms straight above your chest",{main:.7,also:.5}],[0,1.6,"Lower until your elbows touch the floor",{main:.6,also:.4}],[0,.4,"Pause, then press again",{main:.85,also:.5}]]},
    rdl:{db:"both",anchor:["A",104,188],
      poses:[P({torso:4,ua:182,fa:182}),P({torso:80,th:160,sh:186,ua:180,fa:180})],
      seq:[[1,1.8,"Push your hips back, back straight",{hamstrings:.95,glutes:.6,also:.5}],[1,.5,"Stretch in the back of your thighs",{hamstrings:1,glutes:.75,also:.6}],[0,1.4,"Drive your hips forward",{hamstrings:.7,glutes:1,also:.5}],[0,.7,"Stand tall, squeeze your glutes",{hamstrings:.2,glutes:.45,also:.15}]]},
    ohp:{db:"both",anchor:["A",120,188],vb:"52 -30 140 232",
      poses:[P({torso:3,ua:160,fa:6}),P({torso:2,ua:4,fa:2})],
      seq:[[1,1.2,"Press straight up",{main:.95,also:.6}],[1,.4,"Arms straight, ribs down",{main:.8,also:.7}],[0,1.6,"Lower slowly to your shoulders",{main:.55,also:.35}],[0,.5,"Brace your stomach",{main:.4,also:.3}]]},
    plank:{db:"none",anchor:["E",176,189],wide:1,
      poses:[P({torso:80.5,head:84,th:260.5,sh:260.5,ft:205,fl:9,ua:180,fa:90}),P({torso:79.5,head:84,th:259.5,sh:259.5,ft:205,fl:9,ua:180,fa:90})],
      seq:[[0,.8,"Elbows under your shoulders",{core:.5,also:.3}],[1,1.6,"Tighten your stomach and glutes",{core:1,also:.6}],[0,1.6,"Keep your body in one straight line",{core:.9,also:.6}],[1,1.6,"Breathe calmly, hold",{core:1,also:.65}]]},
    deadbug:{db:"none",anchor:["H",130,184],wide:1,
      poses:[P({torso:270,head:272,th:2,sh:92,ft:2,ua:0,fa:0}),
             P({torso:270,head:272,th:78,sh:84,ft:40,th2:2,sh2:92,ft2:2,ua:0,fa:0,ua2:282,fa2:280}),
             P({torso:270,head:272,th:2,sh:92,ft:2,th2:78,sh2:84,ft2:40,ua:282,fa:280,ua2:0,fa2:0})],
      seq:[[1,1.4,"Stretch one leg and the other arm",{core:1,also:.6}],[0,1,"Back to the start, lower back flat",{core:.5,also:.3}],[2,1.4,"Now the other side",{core:1,also:.6}],[0,1,"Back to the start",{core:.5,also:.3}]]},
    calf:{db:"none",anchor:["T",134,190],prop:"wall",
      poses:[P({torso:3,ua2:132,fa2:96}),P({torso:3,ft:128,ua2:128,fa2:94})],
      seq:[[1,1,"Rise onto the balls of your feet",{calves:.9}],[1,.6,"Squeeze at the top",{calves:1}],[0,1.4,"Lower slowly",{calves:.5}],[0,.5,"Heels down",{calves:.2}]]},
    curl:{db:"both",anchor:["A",120,188],
      poses:[P({torso:3,ua:182,fa:184}),P({torso:3,ua:176,fa:18})],
      seq:[[1,1.1,"Curl up, elbows by your sides",{biceps:.95,also:.6}],[1,.4,"Squeeze at the top",{biceps:1,also:.6}],[0,1.6,"Lower slowly",{biceps:.55,also:.35}],[0,.4,"Arms long",{biceps:.2,also:.15}]]},
    shrug:{db:"both",anchor:["A",120,188],
      poses:[P({torso:3,ua:181,fa:180}),P({torso:3,ua:181,fa:180,shrug:1})],
      seq:[[1,.8,"Lift your shoulders to your ears",{traps:.95,also:.5}],[1,.6,"Hold for a moment",{traps:1,also:.55}],[0,1.2,"Lower slowly",{traps:.45,also:.3}],[0,.4,"Arms long, relaxed",{traps:.15,also:.1}]]}
  };
  const pick=(key,name)=>{const s=String(key||"")+" "+String(name||"").toLowerCase().replace(/[^a-z ]/g,"");
    const t=[["deadbug",/dead ?bug/],["rdl",/rdl|romanian/],["squat",/squat/],["row",/row/],["floor",/floor/],["ohp",/ohp|shoulder ?press|overhead/],["plank",/plank/],["calf",/calf/],["curl",/curl/],["shrug",/shrug/]];
    const f=t.find(([,re])=>re.test(s));return f?f[0]:null};
  function fk(p){
    const H={x:0,y:0},S0=add(H,dv(p.torso,50)),S=add(S0,dv(p.torso,6.5*(p.shrug||0))),Hd=add(S0,dv(p.head??p.torso,19));
    const leg=(th,sh,ft)=>{const K=add(H,dv(th,46)),A=add(K,dv(sh,44)),T=add(A,dv(ft,p.fl||15));return{K,A,T}};
    const arm=(ua,fa)=>{const E=add(S,dv(ua,26)),W=add(E,dv(fa,24));return{E,W}};
    return{H,S,Hd,n:{...leg(p.th,p.sh,p.ft),...arm(p.ua,p.fa)},f:{...leg(p.th2??p.th,p.sh2??p.sh,p.ft2??p.ft),...arm(p.ua2??p.ua,p.fa2??p.fa)}}}
  const mix=(a,b,t)=>{const o={};new Set([...Object.keys(a),...Object.keys(b)]).forEach(k=>{const x=a[k]??a[k.replace(/2$/,"")]??(k==="head"?a.torso:0),y=b[k]??b[k.replace(/2$/,"")]??(k==="head"?b.torso:0);o[k]=lerp(x,y,t)});return o};
  const L="#c9d9e8",D="#6f8fae",DB="#ff8a6b";
  const ln=(P1,Q,w,c)=>`<path d="M${P1.x.toFixed(1)} ${P1.y.toFixed(1)}L${Q.x.toFixed(1)} ${Q.y.toFixed(1)}" stroke="${c}" stroke-width="${w}"/>`;
  const bell=(W,a)=>`<g transform="translate(${W.x.toFixed(1)} ${W.y.toFixed(1)}) rotate(${a.toFixed(1)})"><rect x="-6" y="-12" width="12" height="6" rx="2" fill="${DB}"/><rect x="-6" y="6" width="12" height="6" rx="2" fill="${DB}"/><rect x="-1.5" y="-6" width="3" height="12" fill="${DB}"/></g>`;
  function picture(def,p){
    const j=fk(p),[an,tx,ty]=def.anchor,src=an==="H"?j.H:an==="E"?j.n.E:j.n[an],o={x:tx-src.x,y:ty-src.y},m=q=>add(q,o),fo={x:o.x-4,y:o.y-1.5},f=q=>add(q,fo);
    const{n,f:fr}=j,H=m(j.H),S=m(j.S),Hd=m(j.Hd);let s="";
    if(def.prop==="bench"){const w=f(fr.W);s+=`<rect x="${(w.x-16).toFixed(1)}" y="${(w.y+3).toFixed(1)}" width="34" height="6" rx="2" fill="#2a4762"/><rect x="${(w.x-13).toFixed(1)}" y="${(w.y+8).toFixed(1)}" width="4" height="${(197-w.y-8).toFixed(1)}" fill="#2a4762"/><rect x="${(w.x+11).toFixed(1)}" y="${(w.y+8).toFixed(1)}" width="4" height="${(197-w.y-8).toFixed(1)}" fill="#2a4762"/>`}
    if(def.prop==="wall")s+=`<rect x="${(tx+40).toFixed(0)}" y="20" width="6" height="${(ty-11).toFixed(0)}" rx="2" fill="#2a4762"/>`;
    s+=ln(f(fr.H||j.H),f(fr.K),11,D)+ln(f(fr.K),f(fr.A),9,D)+ln(f(fr.A),f(fr.T),6,D)+ln(f(j.S),f(fr.E),7.5,D)+ln(f(fr.E),f(fr.W),7,D);
    if(def.db==="both")s+=bell(f(fr.W),(p.fa2??p.fa)+90);
    s+=ln(m(n.A),m(n.T),6,L)+ln(H,m(n.K),12,L)+ln(m(n.K),m(n.A),9,L)+ln(H,S,15,L)+`<circle cx="${Hd.x.toFixed(1)}" cy="${Hd.y.toFixed(1)}" r="8.5" fill="${L}"/>`;
    if(def.db==="goblet")s+=bell(add(m(n.W),dv(p.torso+90,3)),p.torso);
    s+=ln(S,m(n.E),7.5,L)+ln(m(n.E),m(n.W),7,L);
    if(def.db==="both"||def.db==="near")s+=bell(m(n.W),p.fa+90);
    return s}
  let uid=0;
  function html(key,ex){
    const k=pick(key,ex&&ex[1]),def=k&&DEF[k];if(!def||typeof Muscles==="undefined"||!Muscles.raw)return"";
    const mu=(ex&&ex[8])||{main:[],also:[]},{BODY,FRONT,BACK}=Muscles.raw,id="an"+(++uid);
    const side=(parts,x)=>{const half=BODY.map(d=>`<path fill="#31506d" d="${d}"/>`).join("")+Object.keys(parts).map(q=>`<path fill="#3d5f7f" d="${parts[q]}"/>`+(mu.main.includes(q)||mu.also.includes(q)?`<path data-m="${q}" data-r="${mu.main.includes(q)?"main":"also"}" fill="${mu.main.includes(q)?"#ff5a3c":"#f5a44d"}" opacity=".15" d="${parts[q]}"/>`:"")).join("");
      return`<g transform="translate(${x} 0)"><circle fill="#31506d" cx="50" cy="15" r="11"/><g>${half}</g><g transform="translate(100 0) scale(-1 1)">${half}</g></g>`};
    const vb=def.vb||(def.wide?"40 100 180 102":"60 14 124 188");
    return`<div class="anim${def.wide?" wide":""}" data-anim="${k}" aria-hidden="true"><div class="arow"><svg class="apic" viewBox="${vb}"><line x1="${def.wide?44:66}" y1="197" x2="${def.wide?216:178}" y2="197" stroke="#1f3c57" stroke-width="2.5" stroke-linecap="round"/><g class="afig" fill="none" stroke-linecap="round" stroke-linejoin="round"></g></svg><svg class="abody" viewBox="5 0 190 200"><defs><filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${side(FRONT,0)}${side(BACK,100)}</svg></div><div class="acap"></div></div>`}
  function draw(el,now){
    const def=DEF[el.dataset.anim];if(!def)return;
    if(!el._t0)el._t0=now;const tot=def.seq.reduce((a,s)=>a+s[1],0);let t=((now-el._t0)/1000)%tot,i=0;
    while(t>def.seq[i][1]){t-=def.seq[i][1];i++}
    const cur=def.seq[i],prev=def.seq[(i-1+def.seq.length)%def.seq.length],q=ease(Math.min(1,t/cur[1]));
    const pose=mix(def.poses[prev[0]],def.poses[cur[0]],q),fig=el.querySelector(".afig"),cap=el.querySelector(".acap");
    fig.innerHTML=picture(def,pose);if(cap.textContent!==cur[2])cap.textContent=cur[2];
    const fid=el.querySelector("filter").id;
    el.querySelectorAll("[data-m]").forEach(p=>{const g=x=>x[p.dataset.m]??x[p.dataset.r]??(p.dataset.r==="main"?.8:.4);const v=lerp(g(prev[3]),g(cur[3]),q);
      p.setAttribute("opacity",(.12+.88*v).toFixed(2));if(v>.8)p.setAttribute("filter",`url(#${fid})`);else p.removeAttribute("filter")})}
  let FZ=null;
  const still=matchMedia("(prefers-reduced-motion: reduce)");
  function loop(now){const els=[...document.querySelectorAll(".anim")].filter(e=>e.offsetParent);
    if(still.matches){els.forEach(e=>{if(!e._still){e._t0=now-1000*DEF[e.dataset.anim].seq[0][1]+1;draw(e,now);e._still=1}})}else els.forEach(e=>{if(!e._t0)e._t0=now;draw(e,e._fz!=null?e._t0+e._fz*1000:FZ==null?now:e._t0+FZ*1000)});
    if(els.length&&!still.matches)requestAnimationFrame(loop);else setTimeout(()=>requestAnimationFrame(loop),400)}
  requestAnimationFrame(loop);
  return{html,pick,keys:Object.keys(DEF),freeze:t=>{FZ=t}}
})();
