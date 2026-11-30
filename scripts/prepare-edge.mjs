import {readFile,writeFile,mkdir,copyFile} from "node:fs/promises";
import {load} from "cheerio";
const dir = "supabase/functions/cms/generated";
await mkdir(dir,{recursive:true});
const read=path=>readFile(path,"utf8");
async function transform(source,target,replace) {
  await writeFile(dir+"/"+target,replace(await read(source)));
}
for (const file of ["services.js","layout.mjs","intro.mjs"]) {
  const path=file==="services.js"?"data/":"scripts/";
  await transform(path+file,file,source=>source.replace("../data/services.js","./services.js"));
}
const pages=["index","services","portfolio","about","contact","privacy","thank-you","404"];
const templates=Object.fromEntries(await Promise.all(pages.map(async page=>[page,await read("public/"+page+".html")])));
await writeFile(dir+"/templates.js","export default "+JSON.stringify(templates)+";\n");
await transform("server/cms/defaults.js","defaults.js",s=>s.split("export function initialRecords")[0]
  .replace(/import .*\n/g,"").replace(/^export const templates=.*$/m,"export {templates};")
  .replace("const $home","const $home").replace(/^/,'import templates from "./templates.js";\nimport {load} from "npm:cheerio@1.2.0";\n'));
await transform("server/cms/model.js","model.js",s=>s.replace('from "validator"','from "npm:validator@13.15.35"').replace("from 'validator'","from 'npm:validator@13.15.35'"));
await transform("server/cms/repository.js","repository.js",s=>s
  .replace(/^import \{initialRecords\}.*\n/m,"").replace(/^import \{seedMedia\}.*\n/m,"")
  .replace(/ await db\.transaction\(async tx=>\{\n  const head=.*?\n \}\);\n let cached;/s," let cached;"));
await transform("server/cms/render.js","render.js",s=>s.replace("from 'cheerio'","from 'npm:cheerio@1.2.0'")
  .replace("../../scripts/layout.mjs","./layout.mjs").replace(/^import \{mediaUrl\}.*\n/m,"")
  .replace("m.source==='bundled'?'/'+m.variants[key].key:mediaUrl(m.id,key)","m.urls[key]"));
const indexable=pages.filter(page=>!["404","thank-you"].includes(page));
const canonicalUrl=(page,base)=>new URL(page==="index"?"":page+".html",base).href;

function addSearchMetadata($,page,base){
  const indexed=indexable.includes(page);
  const canonical=canonicalUrl(page,base);
  const image=new URL("assets/images/brand/vcretix-1200.png",base).href;
  const title=$("title").text();
  const description=$('meta[name="description"]').attr("content");
  const meta=(attribute,key,value)=>{
    const selector="meta["+attribute+'="'+key+'"]';
    const element=$(selector);
    if(element.length) element.attr("content",value);
    else $("head").append($("<meta>").attr(attribute,key).attr("content",value));
  };
  $('a[href="index.html"]').attr("href","./");
  if(indexed){
    $('link[rel="canonical"]').remove();
    $("head").append($("<link>").attr("rel","canonical").attr("href",canonical));
    meta("property","og:url",canonical);
    meta("property","og:locale","en_IN");
    meta("property","og:image",image);
    meta("property","og:image:alt","Vcretix Technology logo");
    meta("name","twitter:card","summary");
    meta("name","twitter:title",title);
    meta("name","twitter:description",description);
    meta("name","twitter:image",image);
    meta("name","twitter:image:alt","Vcretix Technology logo");
  }
  const organization=$('script[type="application/ld+json"]');
  if(page==="index"){
    const data=JSON.parse(organization.text());
    Object.assign(data,{url:base.href,logo:image,description});
    organization.text(JSON.stringify(data).replace(/</g,"\\u003c"));
  }else organization.remove();
}

const projectUrl=process.env.VCRETIX_SUPABASE_URL;
if(projectUrl){
  const url=new URL(projectUrl);
  if(url.protocol!=="https:" || !/^[a-z]+\.supabase\.co$/.test(url.hostname) || url.href!==url.origin+"/")throw Error("Use the official Supabase project URL.");
  const site=process.env.VCRETIX_PUBLIC_SITE || "https://vcretixtechnology.github.io/Vcretix-Technology-Website-Official/";
  const base=new URL(site);
  if(base.protocol!=="https:" || base.username || base.password || !base.pathname.endsWith("/"))throw Error("Use the public site base URL.");
  await mkdir("public/admin",{recursive:true});
  for(const file of ["admin.css","dashboard.js","editors.js","login.js","ui.js"]){
    const original=await read("admin-ui/"+file);
    const result=file==="admin.css"?original.replaceAll("url(/assets/","url(../assets/)")
      :file==="ui.js"?original.replace('return "/media/" + encodeURIComponent(m.id) + "/" + variant;','return m.urls?.[variant] || m.urls?.original || "";')
        .replace('u.origin === location.origin ? esc(u.href) : ""','[location.origin, '+JSON.stringify(url.origin)+'].includes(u.origin) ? esc(u.href) : ""')
      :original.replace(/location\.replace\("\/admin\/login"\)/g,'location.replace("login.html")')
        .replace('location.replace("/admin")','location.replace("index.html")')
        .replace('other.href = "/admin/login"','other.href = "login.html"')
        .replace('location.pathname.replace(/\\/$/, "").split("/").pop()','new URLSearchParams(location.search).get("mode") || "login"');
    let source=result;
    if(file==="dashboard.js") source='import {openEnquiries} from "./enquiries.js";\n'+source
      .replace('  overview: "Overview",','  enquiries: "Enquiries",\n  overview: "Overview",')
      .replace('  overview: "Studio overview.",','  enquiries: "Website enquiries.",\n  overview: "Studio overview.",')
      .replace('["Website", ["content", "media", "settings"]]','["Website", ["content", "media", "enquiries", "settings"]]')
      .replace('  if (active === "overview") view.innerHTML = overview();',`  if (active === "enquiries") { view.innerHTML = head() + '<div id="enquiry-workspace"><div class="filter-bar"><label>Search<input type="search"></label><label>Status<select name="status"><option value="">All statuses</option></select></label><label>Service<select name="service"><option value="">All services</option></select></label></div><p role="status">Loading enquiries…</p><div class="record-list enquiry-results"></div></div>'; void openEnquiries($("enquiry-workspace"),api); } else if (active === "overview") view.innerHTML = overview();`)
      .replace('href="/" target="_blank"','href="../index.html" target="_blank"');
    await writeFile("public/admin/"+file,source);
  }
  await copyFile("supabase/web/admin-transport.js","public/admin/admin-transport.js");
  await copyFile("supabase/web/enquiries.js","public/admin/enquiries.js");
  for(const [source,dest] of [["dashboard","index"],["login","login"]]){
    const $=load(await read("admin-ui/"+source+".html"));
    for(const attr of ["src","href"])$("[ "+attr+" ]").each((_,node)=>{
      const el=$(node),value=el.attr(attr);
      if(value.startsWith("/admin/assets/"))el.attr(attr,value.slice("/admin/assets/".length));
      else if(value.startsWith("/assets/"))el.attr(attr,".."+value);
      else if(value==="/")el.attr(attr,"../index.html");
      else if(value==="/admin/forgot")el.attr(attr,"login.html?mode=forgot");
    });
    $("head").append('<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">');
    $('script[type="module"]').remove();
    $("head").append('<script type="module" src="admin-transport.js" data-entry="'+source+'"></script>');
    await writeFile("public/admin/"+dest+".html",$.html());
  }
  await copyFile("supabase/web/content.js","public/js/edge-content.js");
  await writeFile("public/js/edge-config.js","export const base = "+JSON.stringify(url.origin)+
    ";\nexport const publicBase = "+JSON.stringify(base.href)+";\n");
  for(const [page,html] of Object.entries(templates)){
    const $=load(html);
    for(const src of ["main","portfolio"]) $('script[src^="js/'+src+'.js"]').remove();
    // Dynamic records must not remain visible from a stale static fallback.
    if(page==="portfolio")$(".case-list,.filters").empty();
    if(page==="index")$(".feature-grid").empty();
    $("head").append('<meta name="vcretix-enquiry-endpoint" content="'+url.origin+'/functions/v1/enquiry"><script type="module" src="js/edge-content.js"></script>');
    addSearchMetadata($,page,base);
    await writeFile("public/"+page+".html",$.html());
  }
  await writeFile("public/sitemap.xml",'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    indexable.map(page=>"<url><loc>"+canonicalUrl(page,base)+"</loc></url>").join("")+"</urlset>\n");
  await writeFile("public/robots.txt","User-agent: *\nDisallow: "+base.pathname+"admin/\nSitemap: "+new URL("sitemap.xml",base).href+"\n");
}
