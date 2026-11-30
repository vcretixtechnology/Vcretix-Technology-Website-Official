import pg from "npm:pg@8.23.1";
import {createClient} from "npm:@supabase/supabase-js@2.119.2";
import {imageSize} from "npm:image-size@2.0.2";
import {repository} from "./generated/repository.js";
import {contentFields,pages} from "./generated/defaults.js";
import {caseCard,featuredCards,renderPage,serviceCard} from "./generated/render.js";
import {contentUpdate,eligible,fail,featureIds,record,settingsUpdate,usages,visibleState} from "./generated/model.js";

const required=(name:string)=>{const value=Deno.env.get(name);if(!value)throw Error("Missing service configuration");return value;};
const root=required("SUPABASE_URL");
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const client=()=>createClient(root,required("SUPABASE_ANON_KEY"),options);
const elevated=createClient(root,required("SUPABASE_SERVICE_ROLE_KEY"),options);
const bucket=elevated.storage.from("vcretix-media");
const publicSite=new URL(Deno.env.get("VCRETIX_PUBLIC_SITE") || "https://vcretixtechnology.github.io/Vcretix-Technology-Website-Official/");
const allowedOrigins=new Set([publicSite.origin,...(Deno.env.get("VCRETIX_ALLOWED_ORIGINS")||"").split(",").filter(Boolean).map(s=>new URL(s.trim()).origin)]);
const pool=new pg.Pool({connectionString:required("SUPABASE_DB_URL"),max:1,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});
const db={
  query:(sql:string,params?:unknown[])=>pool.query(sql,params),
  async transaction(run:(client:pg.PoolClient)=>Promise<unknown>){
    const connection=await pool.connect();
    try{await connection.query("BEGIN");const result=await run(connection);await connection.query("COMMIT");return result;}
    catch(e){await connection.query("ROLLBACK");throw e;}
    finally{connection.release();}
  }
};
const repo=await repository(db);
const kinds=["projects","services","categories"];
const validUuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Row=Record<string, any>;
type Actor={id:string;provider_id:string;name:string;email:string};
const find=(s:Row,kind:string,id:string)=>{const row=s[kind].find((x:Row)=>x.id===id);if(!row)throw fail(404,"Record not found.");return row;};
function object(value:unknown):Row{if(!value||typeof value!=="object"||Array.isArray(value))throw fail(400,"Provide an object.");return value as Row;}
async function bytes(request:Request,limit:number){
  const reader=request.body?.getReader();if(!reader)return new Uint8Array();
  const parts=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
    if(size>limit){await reader.cancel();throw fail(413,"Request is too large.");}parts.push(value);}}
  finally{reader.releaseLock();}
  const output=new Uint8Array(size);let offset=0;for(const part of parts){output.set(part,offset);offset+=part.length;}return output;
}
async function json(req:Request){
  const raw=await bytes(req,160*1024);
  if(!raw.length)return {};
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json")throw fail(415,"Expected a JSON request.");
  let input;try{input=JSON.parse(new TextDecoder().decode(raw));}catch{throw fail(400,"Invalid JSON.");}
  return object(input);
}
const account=async(id:string)=>(await db.query("SELECT id,provider_id,name,email FROM vcretix.admins WHERE provider_id=$1 AND active AND role='admin'",[id])).rows[0] as Actor|undefined;
async function authenticate(req:Request){
  const token=/^Bearer ([^ ]+)$/.exec(req.headers.get("authorization")||"")?.[1];if(!token)throw fail(401,"Sign in to continue.");
  const {data,error}=await elevated.auth.getUser(token);
  if(error||!data.user)throw fail(401,"Sign in to continue.");
  const actor=await account(data.user.id);if(!actor)throw fail(403,"Administrator access is required.");
  return {actor,token};
}
async function audit(actor:Actor,action:string,resource:string){
  try{await db.query("INSERT INTO vcretix.admin_activity(actor_id,action,resource) VALUES ($1,$2,$3)",[actor.id,action,resource]);}
  catch{console.warn("Could not record CMS activity");}
}
function expected(req:Request){const header=req.headers.get("if-match")||"";if(!/^\d+$/.test(header))throw fail(428,"Reload the dashboard before saving.");return Number(header);}
async function linkMedia(s:Row){
  await Promise.all(s.media.map(async(m:Row)=>{
    m.urls={};
    for(const [variant,value] of Object.entries(m.variants) as [string,{key:string}][]){
      if(m.source==="bundled")m.urls[variant]=new URL(value.key,publicSite).href;
      else {
        const {data,error}=await bucket.createSignedUrl(value.key,300);
        if(!error&&data)m.urls[variant]=data.signedUrl;
      }
    }
  }));
  return s;
}
async function cleanup(m:Row){
  if(m.source==="upload"){
    const {error}=await bucket.remove(Object.values(m.variants).map(v=>(v as {key:string}).key));
    if(error)console.warn("Could not remove an unused media object");
  }
}
async function upload(req:Request,url:URL,id:string|undefined){
  const revision=expected(req),before=await repo.state();
  if(before.revision!==revision)throw fail(409,"Content changed. Reload before uploading.");
  const previous=id&&find(before,"media",id);
  if(previous&&(previous.protected||id==="hero-art"))throw fail(409,"This brand asset is protected.");
  const data=await bytes(req,12*1024*1024);
  let image;try{image=imageSize(data);}catch{throw fail(415,"Upload a readable PNG, JPG or WebP image.");}
  const mime=({jpg:"image/jpeg",png:"image/png",webp:"image/webp"} as Record<string,string>)[image.type||""];
  if(!mime||image.width<1||image.height<1||image.width*image.height>24_000_000)throw fail(415,"Upload a PNG, JPG or WebP under 24 megapixels.");
  id=id||crypto.randomUUID();
  const key="uploads/"+id+"/"+crypto.randomUUID()+"."+image.type;
  const result=await bucket.upload(key,data,{contentType:mime,upsert:false});
  if(result.error)throw fail(503,"Image storage is temporarily unavailable.");
  const saved={id,name:(url.searchParams.get("name")||"Image").slice(0,120),kind:url.searchParams.get("role")||previous?.kind||"gallery",alt:previous?.alt||(url.searchParams.get("alt")||"").slice(0,500),source:"upload",
    width:image.width,height:image.height,size:data.byteLength,bytes:data.byteLength,mime,
    variants:{original:{key,width:image.width,height:image.height}},createdAt:previous?.createdAt};
  try{await repo.edit(revision,(s:Row)=>{s.media=s.media.filter((m:Row)=>m.id!==id);s.media.push(saved);});}
  catch(error){await cleanup(saved);throw error;}
  if(previous)await cleanup(previous);
  return saved;
}
const redirectURL=new URL("admin/login.html?mode=reset",publicSite).href;

async function dispatch(req:Request,url:URL,path:string){
 if(req.method==="GET"&&path.startsWith("/content/")){
  const page=path.split("/").at(-1);
  if(!page||!pages.includes(page))throw fail(404,"Page not found.");
  const state=await linkMedia(visibleState(structuredClone(await repo.state())));
  return {html:renderPage(page,state)};
 }
 if(req.method==="POST"&&path==="/api/auth/login"){
  const {email,password}=await json(req);
  if(typeof email!=="string"||typeof password!=="string"||email.length>254||password.length>128)throw fail(401,"Invalid sign-in details.");
  const {data,error}=await client().auth.signInWithPassword({email,password});
  if(error||!data.session||!await account(data.user.id))throw fail(401,"Invalid sign-in details.");
  return {accessToken:data.session.access_token};
 }
 if(req.method==="POST"&&path==="/api/auth/forgot"){
  const {email}=await json(req);
  if(typeof email!=="string"||email.length>254)throw fail(400,"Enter your email.");
  const {rows}=await db.query("SELECT 1 FROM vcretix.admins WHERE lower(email)=lower($1) AND active",[email]);
  if(rows.length)await client().auth.resetPasswordForEmail(email,{redirectTo:redirectURL});
  return {ok:true};
 }

 const {actor,token}=await authenticate(req);
 if(req.method==="POST"&&path==="/api/auth/logout"){
  const {error}=await elevated.auth.admin.signOut(token,"local");
  if(error)throw fail(503,"Sign-out could not be completed.");
  return {ok:true};
 }
 if(req.method==="POST"&&["/api/auth/account","/api/auth/reset"].includes(path)){
  const {name,password,currentPassword}=await json(req);
  if(password&&(typeof password!=="string"||password.length<12||password.length>128))throw fail(400,"Use a password of 12 to 128 characters.");
  if(path.endsWith("/reset")){
    if(typeof password!=="string"||password.length<12)throw fail(400,"Use a password of at least 12 characters.");
    const {error}=await elevated.auth.admin.updateUserById(actor.provider_id,{password});
    if(error)throw fail(400,"The new password did not meet the account requirements.");
    await elevated.auth.admin.signOut(token,"global");
    await audit(actor,"password_reset","account");
    return {ok:true};
  }
  const verified=await client().auth.signInWithPassword({email:actor.email,password:typeof currentPassword==="string"?currentPassword:""});
  if(verified.error)throw fail(401,"Current password is incorrect.");
  if(typeof name!=="string"||!name.trim()||name.length>100)throw fail(400,"Enter a valid name.");
  if(password){
    const {error}=await elevated.auth.admin.updateUserById(actor.provider_id,{password});
    if(error)throw fail(400,"The new password did not meet the account requirements.");
    await elevated.auth.admin.signOut(token,"global");
  }
  await db.query("UPDATE vcretix.admins SET name=$1,updated_at=now() WHERE id=$2",[name.trim(),actor.id]);
  return {ok:true,signInAgain:!!password};
 }

 const segments=path.match(/^\/api\/admin\/([a-z]+)(?:\/([^/]+))?(?:\/([a-z]+))?$/);
 if(!segments)throw fail(404,"Route not found.");
 const [,type,id,action]=segments,method=req.method;
 if(type==="state"&&method==="GET"){
   const s=await linkMedia(structuredClone(await repo.state()));
   return {...s,media:s.media.map((m:Row)=>({...m,usage:usages(s,m.id)})),account:{email:actor.email,name:actor.name},contentLabels:contentFields,csrf:"bearer"};
 }
 if(type==="enquiries"){
  if(method==="GET"&&!id){
   const {rows}=await db.query(`SELECT e.id,e.reference,e.created_at,e.full_name,e.email,e.phone,e.service,e.requirements,e.details,e.status,
      (SELECT d.status FROM vcretix.enquiry_email_deliveries d WHERE d.enquiry_id=e.id ORDER BY d.attempted_at DESC LIMIT 1) AS delivery
      FROM vcretix.enquiries e ORDER BY e.created_at DESC,e.id LIMIT 100`);
   return {enquiries:rows};
  }
  if(method==="PATCH"&&validUuid.test(id||"")){
   const {status}=await json(req);
   if(!["new","contacted","in_progress","converted","closed"].includes(status))throw fail(400,"Select a valid status.");
   const result=await db.query("UPDATE vcretix.enquiries SET status=$1,updated_at=now() WHERE id=$2",[status,id]);
   if(!result.rowCount)throw fail(404,"Enquiry not found.");
   await audit(actor,"update","enquiries");return {ok:true};
  }
  throw fail(405,"Method not allowed.");
 }
 if(type==="media"&&(method==="POST"||method==="PUT")){
  const media=await upload(req,url,id);
  await audit(actor,method,"media");return {...media,media};
 }
 const body=method==="DELETE"?{}:await json(req);
 if(type==="preview"&&method==="POST"){
  const s=await linkMedia(structuredClone(await repo.state()));
  const {kind,value}=body;
  let html;
  if(kind==="projects"||kind==="services"){
    const preview=record(kind,value,s,s[kind].find((x:Row)=>x.id===value?.id));
    html=kind==="projects"?caseCard(preview,s):serviceCard(preview,s);
  }else if(kind==="featured"){
    s.featured=featureIds(s,Array.isArray(value)?value:value.ids);
    html='<div class="feature-grid">'+featuredCards(visibleState(s))+'</div>';
  }else if(kind==="content"){
    s.content=contentUpdate(s.content,value,s);
    html=renderPage(pages.includes(body.page)?body.page:"index",s);
    return {html:html.replace("<head>",'<head><base href="'+publicSite.href+'">')};
  }else throw fail(400,"Unknown preview type.");
  return {html:'<!doctype html><html lang="en"><head><base href="'+publicSite.href+'"><link rel="stylesheet" href="css/site.css"></head><body><main class="wrap">'+html+'</main></body></html>'};
 }
 let unused;
 const result=await repo.edit(expected(req),(s:Row)=>{
  if(kinds.includes(type)){
    const old=id?find(s,type,id):null;
    if(method==="DELETE"&&old){
      if(type==="categories"&&s.projects.some((p:Row)=>p.categoryIds.includes(id)))throw fail(409,"Reassign projects before deleting this category.");
      s[type]=s[type].filter((p:Row)=>p.id!==id);
      if(type==="projects")s.featured=s.featured.filter((x:string)=>x!==id);
      return {ok:true};
    }
    if(method==="POST"&&type==="categories"&&action==="reassign"&&old){
      find(s,"categories",body.toId);
      if(id===body.toId)throw fail(400,"Select a different destination.");
      for(const p of s.projects)p.categoryIds=[...new Set(p.categoryIds.map((x:string)=>x===id?body.toId:x))];
      return {ok:true};
    }
    if(method==="POST"&&type==="projects"&&action==="duplicate"&&old){
      const p=record(type,{...old,title:old.title.slice(0,147)+" (copy)",slug:old.slug.slice(0,78)+"-copy-"+crypto.randomUUID().slice(0,8),status:"draft"},s);
      s.projects.push(p);return p;
    }
    if(method==="POST"&&!id||method==="PATCH"&&old&&!action){
      const updated=record(type,body,s,old);
      if(old)s[type][s[type].indexOf(old)]=updated;else s[type].push(updated);
      if(type==="projects"&&!eligible(updated))s.featured=s.featured.filter((x:string)=>x!==updated.id);
      return updated;
    }
  }
  if(type==="media"&&id){
    const image=find(s,"media",id);
    if(image.protected||id==="hero-art")throw fail(409,"This brand asset is protected.");
    if(method==="PATCH"&&typeof body.alt==="string"&&body.alt.length<=500){image.alt=body.alt.trim();return {ok:true};}
    if(method==="DELETE"){
      if(usages(s,id).length)throw fail(409,"This image is in use.");
      s.media=s.media.filter((m:Row)=>m.id!==id);unused=image;return {ok:true};
    }
  }
  if(method==="PUT"&&!id){
    if(type==="featured")s.featured=featureIds(s,body.ids);
    else if(type==="settings")s.settings=settingsUpdate(s.settings,body);
    else if(type==="content")s.content=contentUpdate(s.content,body,s);
    else throw fail(404,"Route not found.");
    return {ok:true};
  }
  throw fail(405,"Method not allowed.");
 });
 if(unused)await cleanup(unused);
 await audit(actor,method,type);
 return result;
}

Deno.serve(async req=>{
 const url=new URL(req.url),path=url.pathname.replace(/^.*?\/cms(?=\/|$)/,"");
 const origin=req.headers.get("origin");
 const headers=new Headers({"content-type":"application/json; charset=utf-8","cache-control":"no-store","vary":"Origin"});
 const out=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!allowedOrigins.has(origin))return out({message:"Request origin is unavailable."},403);
 if(origin)headers.set("access-control-allow-origin",origin);
 if(req.method==="OPTIONS"){
  headers.set("access-control-allow-methods","GET, POST, PATCH, PUT, DELETE, OPTIONS");
  headers.set("access-control-allow-headers","authorization, content-type, x-csrf-token, if-match, x-revision");
  return new Response(null,{status:204,headers});
 }
 try{return out(await dispatch(req,url,path));}
 catch(error){
  const e=error as {status?:number;message?:string};
  if(!e.status||e.status>=500)console.error("CMS request failed",req.method);
  return out({message:e.status&&e.status<500?e.message:"The studio could not complete this request."},e.status||500);
 }
});
