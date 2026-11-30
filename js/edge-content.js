import {base,publicBase} from "./edge-config.js";
const page=document.body.dataset.page;
try {
  const result=await fetch(base+"/functions/v1/cms/content/"+encodeURIComponent(page),{signal:AbortSignal.timeout(2500)});
  if (result.ok) {
    const data=await result.json();
    const rendered=new DOMParser().parseFromString(data.html,"text/html");
    for (const link of rendered.querySelectorAll('a[href="index.html"]')) link.setAttribute("href","./");
    for(const selector of ["main","footer"]) {
      const next=rendered.querySelector(selector), current=document.querySelector(selector);
      if(!next||!current)continue;
      if(page==="contact"&&selector==="main"){
        const options=next.querySelector("select[name=service]");
        const service=current.querySelector("select[name=service]");
        if(options&&service&&!service.value&&document.activeElement!==service)service.replaceChildren(...options.children);
      }else current.replaceWith(next);
    }
    for(const key of ["intro","motion"])if(rendered.body.dataset[key])document.body.dataset[key]=rendered.body.dataset[key];
  }
} catch { /* The approved baseline still works when the network is unavailable. */ }
for(const file of ["main",...(page==="portfolio"?[page]:[])]){
  const script=document.createElement("script");
  script.src=new URL("js/"+file+".js",publicBase).href;
  script.async=false;
  document.body.append(script);
}
