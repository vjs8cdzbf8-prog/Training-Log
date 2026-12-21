// Google sends the sign-in back here (#id_token=…). Hand it to the app and leave right away.
(()=>{
const h=new URLSearchParams(location.hash.slice(1)),t=h.get("id_token"),err=h.get("error")||"unknown";
history.replaceState(null,"",location.pathname);
if(h.get("state")==="native"){
  document.getElementById("m").textContent="Back to the app…";
  location.replace("traininglog://login#"+(t?"id_token="+encodeURIComponent(t):"error="+encodeURIComponent(err)));return}
try{if(t)sessionStorage.setItem("training-login-token",t);else sessionStorage.setItem("training-login-error",err)}catch(e){}
location.replace("./#settings");
})();
