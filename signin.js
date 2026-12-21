// Sign in with Google: one sign-in connects the sheet and the coach on this device.
// Google sends an ID token back to login.html; each script checks it and gives this device its own session code.
(()=>{
const C=window.APP_CONFIG||{},$=id=>document.getElementById(id);
const NONCE="training-login-nonce",TOKEN="training-login-token",ERROR="training-login-error";
const ss={get:k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}},del:k=>{try{sessionStorage.removeItem(k)}catch(e){}}};
const native=()=>{try{return!!(window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.native)}catch(e){return false}};
const device=()=>{const ua=navigator.userAgent,touch=navigator.maxTouchPoints>1;
  const kind=/iPhone/.test(ua)?"iPhone":/iPad/.test(ua)||(/Macintosh/.test(ua)&&touch)?"iPad":/Macintosh/.test(ua)?"Mac":/Android/.test(ua)?"Android":"Computer";
  return kind+(native()?" app":" browser")};
const say=t=>{$("setState").textContent=t};
function payload(t){try{return JSON.parse(decodeURIComponent(escape(atob(t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")))))}catch(e){return null}}

async function finish(token){
  const n=ss.get(NONCE),p=payload(token);ss.del(NONCE);
  if(location.hash!=="#settings")location.hash="#settings";
  if(!token||!n||!p||p.nonce!==n){say("Sign-in didn't finish. Please try again.");return}
  say("Signing in…");$("gLogin").disabled=true;
  const d=device();
  const [a,b]=await Promise.allSettled([window.TrainingApp.login(C.script,token,d),C.coach&&window.TrainingCoach?window.TrainingCoach.login(C.coach,token,d):Promise.resolve()]);
  $("gLogin").disabled=false;
  if(a.status==="rejected"){say("Couldn't sign in: "+a.reason.message);return}
  if(b.status==="rejected"){say("Your sheet is connected, but the coach couldn't sign in: "+b.reason.message);return}
  location.hash="#plan"}

function start(){
  const n=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");
  ss.set(NONCE,n);
  const u=new URL(C.auth||"https://accounts.google.com/o/oauth2/v2/auth");
  const back=new URL("login.html",location.href.split("#")[0]).href;
  Object.entries({client_id:C.google,response_type:"id_token",scope:"openid email",redirect_uri:back,nonce:n,state:native()?"native":"web",prompt:"select_account"})
    .forEach(([k,v])=>u.searchParams.set(k,v));
  if(native())webkit.messageHandlers.native.postMessage("login:"+u.href);else location.href=u.href}

// The iOS and Mac app open Google in a system sign-in sheet, then hand the token back here.
window.nativeLogin=t=>finish(String(t||""));

if(C.google&&C.script){$("gBox").hidden=false;$("gLogin").onclick=start}else $("codeBox").open=true;
const t=ss.get(TOKEN),err=ss.get(ERROR);ss.del(TOKEN);ss.del(ERROR);
if(t)finish(t);else if(err){location.hash="#settings";say(err==="access_denied"?"Sign-in was cancelled.":"Sign-in didn't finish. Please try again.")}
})();
