import {base} from "../js/edge-config.js";
const fetchOriginal=window.fetch.bind(window);
const openOriginal=XMLHttpRequest.prototype.open;
const sendOriginal=XMLHttpRequest.prototype.send;
const endpoint=base+"/functions/v1/cms";
const tokenKey="vcretix-admin-access";
const recoveryKey="vcretix-recovery-access";
const recovery=new URLSearchParams(location.hash.slice(1));
if(["recovery","invite"].includes(recovery.get("type")) && recovery.get("access_token")){
  sessionStorage.setItem(recoveryKey,recovery.get("access_token"));
  history.replaceState(null,"",location.pathname+"?mode=reset");
}
function endpointFor(path){return typeof path==="string"&&path.startsWith("/api/")?endpoint+path:null;}
window.fetch=async (input,options)=>{
  const routed=endpointFor(input);
  if(!routed)return fetchOriginal(input,options);
  const headers=new Headers(options?.headers);
  const token=sessionStorage.getItem(input==="/api/auth/reset"?recoveryKey:tokenKey);
  if(token)headers.set("authorization","Bearer "+token);
  const response=await fetchOriginal(routed,{...options,headers});
  if(input==="/api/auth/login" && response.ok){
    const data=await response.clone().json();
    sessionStorage.setItem(tokenKey,data.accessToken);
  }
  if(input==="/api/auth/reset"&&response.ok)sessionStorage.removeItem(recoveryKey);
  if(input==="/api/auth/logout"||response.status===401&&input==="/api/admin/state")sessionStorage.removeItem(tokenKey);
  return response;
};
XMLHttpRequest.prototype.open=function(method,url,...rest){
  this.vcretixRouted=!!endpointFor(url);
  return openOriginal.call(this,method,endpointFor(url)||url,...rest);
};
XMLHttpRequest.prototype.send=function(...args){
  const token=sessionStorage.getItem(tokenKey);
  if(this.vcretixRouted&&token)this.setRequestHeader("authorization","Bearer "+token);
  return sendOriginal.apply(this,args);
};
const entry=document.querySelector('script[data-entry]')?.dataset.entry;
if(entry==="dashboard"&&!sessionStorage.getItem(tokenKey))location.replace("login.html");
else if(entry==="dashboard")await import("./dashboard.js");
else await import("./login.js");
