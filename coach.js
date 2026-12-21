// Coach: a chat with Claude through your own Google Apps Script (apps-script/coach.gs).
// The script holds the API key; this file only keeps the script link and access code on this device.
(()=>{
const KEY="training-coach-v1",CHAT="training-coach-chat-v1",INFO="training-exinfo-v1";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||"null")??d}catch(e){return d}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const setInfo=l=>{const m={};(Array.isArray(l)?l:[]).forEach(x=>{if(x&&x.name)m[String(x.name).toLowerCase().replace(/[^a-z]/g,"")]=x});window.ExInfo=m};
setInfo(load(INFO,[]));if(window.TrainingApp&&window.TrainingApp.refresh)window.TrainingApp.refresh();
let cfg=load(KEY,null),msgs=load(CHAT,[]),busy=false,usage=null;
const ANALYSE="Analyse my latest session and set up my next workout.";

function md(t){
  const lines=esc(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").split("\n");let h="",ul=false;
  lines.forEach(l=>{const m=l.match(/^\s*[-•]\s+(.*)/);
    if(m){if(!ul){h+="<ul>";ul=true}h+=`<li>${m[1]}</li>`}
    else{if(ul){h+="</ul>";ul=false}if(l.trim())h+=`<p>${l}</p>`}});
  return h+(ul?"</ul>":"")}

function render(){
  const box=$("coachMsgs");if(!box)return;
  if(!cfg){$("coachSetup").hidden=false;$("coachChat").hidden=true;return}
  $("coachSetup").hidden=true;$("coachChat").hidden=false;
  box.innerHTML=msgs.length?msgs.map(m=>`<div class="cm ${m.role==="user"?"me":"bot"}">${m.role==="user"?`<p>${esc(m.content)}</p>`:md(m.content)}${(m.changes||[]).length?`<div class="cchg">${m.changes.map(c=>`<span>✓ ${esc(c)}</span>`).join("")}</div>`:""}</div>`).join("")
    +(busy?`<div class="cm bot wait"><p>Coach is thinking…</p></div>`:"")
    :`<p class="note">Ask anything about your training, or tap <b>Analyse latest session</b> to let the coach review it and set your next workout.</p>`;
  $("coachUsage").textContent=usage?`This month: $${usage.usd.toFixed(2)} of your $${usage.limit} limit`:"";
  $("coachSend").disabled=busy;$("coachAnalyse").disabled=busy;
  box.scrollTop=box.scrollHeight}

async function post(body){
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),120000);
  try{const r=await fetch(cfg.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({key:cfg&&cfg.key,...body}),signal:ctl.signal,credentials:"omit",referrerPolicy:"no-referrer"});return await r.json()}
  finally{clearTimeout(t)}}

const ERR={unauthorized:"The coach refused this device. Sign in again under Settings.",limit:"This month's coach budget is used up. You can raise MONTHLY_LIMIT_USD in the coach script.",busy:"The coach is still busy with another question. Try again in a moment."};

async function ask(text){
  if(window.TrainingApp&&window.TrainingApp.demo){toast("The coach is paused in demo mode, because it changes your real plan.");return}
  text=String(text||"").trim();if(!text||busy||!cfg)return;
  msgs.push({role:"user",content:text});busy=true;keep(CHAT,msgs);render();
  try{
    const r=await post({messages:msgs.map(m=>({role:m.role,content:m.content}))});
    if(r.usage)usage=r.usage;
    if(!r.ok){msgs.pop();keep(CHAT,msgs);$("coachIn").value=text;toast(ERR[r.error]||("Coach error: "+r.error))}
    else{msgs.push({role:"assistant",content:r.reply||"(no answer)",changes:r.changes||[]});keep(CHAT,msgs);
      if((r.changes||[]).length&&window.TrainingApp){window.TrainingApp.sync();loadInfo()}}
  }catch(e){msgs.pop();keep(CHAT,msgs);$("coachIn").value=text;toast(navigator.onLine===false?"You're offline":"Couldn't reach the coach")}
  busy=false;render()}

function toast(t){const m=$("msg");if(!m)return;m.textContent=t;m.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>m.style.display="none",4000)}

$("coachForm").addEventListener("submit",e=>{e.preventDefault();const v=$("coachIn").value;$("coachIn").value="";ask(v)});
$("coachIn").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&window.matchMedia("(min-width:761px)").matches){e.preventDefault();$("coachForm").requestSubmit()}});
$("coachAnalyse").onclick=()=>ask(ANALYSE);
$("coachNew").onclick=()=>{if(busy)return;msgs=[];keep(CHAT,msgs);render()};
document.querySelectorAll("[data-coach]").forEach(b=>b.addEventListener("click",()=>{location.hash="#coach";if(b.dataset.coach==="analyse")setTimeout(()=>ask(ANALYSE),50)}));

const setState=()=>{$("coachSet").value=cfg?cfg.url:"";$("coachSetState").textContent=cfg?(String(cfg.key).startsWith("s_")?"Coach connected with your Google account.":"Coach connected with an access code."):"Coach not connected yet."};
// Sign in with Google: the same Google token also connects the coach.
window.TrainingCoach={async login(url,token,device){const old=cfg;cfg={url,key:null};
  try{const r=await post({ping:true,login:token,device});if(!r.ok||!r.session)throw new Error(r.error==="google"?"this Google account has no access":String(r.error||"no session"));
    if(old&&String(old.key).startsWith("s_"))fetch(old.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({key:old.key,logout:true}),credentials:"omit"}).catch(()=>{});
    cfg={url,key:r.session};usage=r.usage;keep(KEY,cfg);setState();render();loadInfo()}
  catch(x){cfg=old;throw x}}};
$("fc").addEventListener("submit",async e=>{e.preventDefault();
  const url=$("coachSet").value.trim(),key=$("coachKey").value.trim();
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)){$("coachSetState").textContent="The link should start with https://script.google.com/macros/s/ and end with /exec.";return}
  $("coachSetState").textContent="Connecting…";
  const old=cfg;cfg={url,key};
  try{const r=await post({ping:true});if(!r.ok)throw new Error(r.error==="unauthorized"?"access code refused":r.error);usage=r.usage;keep(KEY,cfg);$("coachKey").value="";setState();render();loadInfo()}
  catch(x){cfg=old;$("coachSetState").textContent="Couldn't connect: "+x.message}});
$("coachForget").onclick=()=>{if(cfg&&String(cfg.key).startsWith("s_"))post({logout:true}).catch(()=>{});cfg=null;usage=null;try{localStorage.removeItem(KEY)}catch(e){}setState();render()};

async function loadInfo(){if(!cfg)return;try{const r=await post({info:true});if(r&&r.ok&&Array.isArray(r.info)){keep(INFO,r.info);setInfo(r.info);if(window.TrainingApp&&window.TrainingApp.refresh)window.TrainingApp.refresh()}}catch(e){}}
window.addEventListener("hashchange",()=>{if(location.hash==="#coach")render()});
setState();render();
if(cfg){post({ping:true}).then(r=>{if(r&&r.usage){usage=r.usage;render()}}).catch(()=>{});loadInfo()}
})();
