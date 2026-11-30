import express from 'express';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {database} from './database.js';
import {repository} from './repository.js';
import {authService,originGuard} from './auth.js';
import {contentFields,pages} from './defaults.js';
import {fail,record,contentUpdate,featureIds,settingsUpdate,usages,visibleState,eligible} from './model.js';
import {createMediaStore,ingestMedia,removeMediaFiles,serveMedia,MAX_MEDIA_BYTES} from './media.js';
import {renderPage,caseCard,serviceCard,featuredCards} from './render.js';
import {createMailer} from '../services/email.service.js';
const ui=fileURLToPath(new URL('../../admin-ui/',import.meta.url));
export async function openCms(env=process.env,mailer=createMailer(env)){
 if(env.NODE_ENV==='production'&&!/^https:\/\//.test(env.PUBLIC_SITE_URL||''))throw Error('Set PUBLIC_SITE_URL to the public HTTPS origin.');
 if(Boolean(env.SUPABASE_URL)!==Boolean(env.SUPABASE_SERVICE_ROLE_KEY))throw Error('Supply both Supabase server settings.');
 const provider=env.SUPABASE_URL?createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}}):null;
 const store=createMediaStore({env,supabase:provider}),db=await database(env);
 try{return {db,store,auth:authService(db,env,provider,mailer),repo:await repository(db),env,close:()=>db.close()};}catch(e){await db.close();throw e;}
}
const kinds=['projects','categories','services'];
const original=(state,kind,id)=>{const found=state[kind].find(x=>x.id===id);if(!found)throw fail(404,'Record not found.');return found;};
const rev=req=>{const val=req.get('If-Match');if(!val||!/^\d+$/.test(val))throw fail(428,'A revision is required. Reload before saving.');return Number(val);};
const privateHeaders=(_req,res,next)=>{res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'});next();};
function plainObject(value){if(!value||typeof value!=='object'||Array.isArray(value))throw fail(400,'Provide a valid record.');return value;}
export function installCms(app,cms){
 const {auth,repo,env,store}=cms;
 app.use('/admin',privateHeaders);app.use('/api/admin',privateHeaders);app.use('/api/auth',privateHeaders,auth.router);
 for(const asset of ['admin.css','login.js','dashboard.js','ui.js','editors.js'])app.get('/admin/assets/'+asset,(_req,res)=>res.sendFile(resolve(ui,asset)));
 app.get(['/admin/login','/admin/forgot','/admin/reset'],(_req,res)=>res.sendFile(resolve(ui,'login.html')));
 app.get(['/admin','/admin/'],async(req,res)=>{if(!await auth.identity(req))return res.redirect(303,'/admin/login');res.sendFile(resolve(ui,'dashboard.html'));});
 const router=express.Router();app.use('/api/admin',originGuard(env),auth.protect,router);
 router.get('/state',async(req,res)=>{const s=await repo.state();res.json({...s,media:s.media.map(m=>({...m,usage:usages(s,m.id)})),account:{name:req.admin.name,email:req.admin.email},contentLabels:contentFields,csrf:req.admin.csrf});});
 const upload=async(req,res)=>{
  const expected=rev(req);const before=await repo.state();if(before.revision!==expected)throw fail(409,'Content changed. Reload before uploading.');
  const prior=req.params.id?original(before,'media',req.params.id):null;
  if(prior?.protected||prior?.id==='hero-art')throw fail(409,'This brand asset is protected.');
  const fresh=await ingestMedia({buffer:req.body,filename:req.query.name||'Upload',mime:req.get('Content-Type'),kind:req.query.role||prior?.kind||'gallery',alt:prior?.alt||req.query.alt||''},store);
  const saved=prior?{...fresh,id:prior.id,createdAt:prior.createdAt}:fresh;
  try{await repo.edit(expected,s=>{if(prior)s.media=s.media.filter(x=>x.id!==prior.id);s.media.push(saved);});}catch(e){await removeMediaFiles(fresh,store);throw e;}
  if(prior)await removeMediaFiles(prior,store);
  res.status(prior?200:201).json({...saved,media:saved,id:saved.id});
 };
 const raw=express.raw({type:['image/png','image/jpeg','image/webp','application/octet-stream'],limit:MAX_MEDIA_BYTES});
 router.post('/media',raw,upload);router.put('/media/:id',raw,upload);router.use(express.json({limit:'160kb'}));
 router.patch('/media/:id',async(req,res)=>{await repo.edit(rev(req),s=>{const m=original(s,'media',req.params.id);if(m.protected)throw fail(409,'The official logo is protected.');if(typeof req.body?.alt!=='string'||req.body.alt.length>500)throw fail(400,'Enter a description up to 500 characters.');m.alt=req.body.alt.trim();});res.json({ok:true});});
 router.delete('/media/:id',async(req,res)=>{const m=await repo.edit(rev(req),s=>{const m=original(s,'media',req.params.id);const used=usages(s,m.id);if(m.protected||m.id==='hero-art'||used.length)throw fail(409,used.length?'In use by '+used.join(', '):'Protected studio asset.');s.media=s.media.filter(x=>x.id!==m.id);return m;});await removeMediaFiles(m,store);res.json({ok:true});});
 for(const kind of kinds){
  async function save(req,res){const saved=await repo.edit(rev(req),s=>{const old=req.params.id?original(s,kind,req.params.id):null;const r=record(kind,plainObject(req.body),s,old);
    if(old)s[kind][s[kind].indexOf(old)]=r;else s[kind].push(r);
    if(kind==='projects'&&!eligible(r))s.featured=s.featured.filter(id=>id!==r.id);
    return r;
   });res.status(req.params.id?200:201).json({...saved,id:saved.id});}
  router.post('/'+kind,save);router.patch('/'+kind+'/:id',save);
  router.delete('/'+kind+'/:id',async(req,res)=>{await repo.edit(rev(req),s=>{const r=original(s,kind,req.params.id);if(kind==='categories'){const affected=s.projects.filter(p=>p.categoryIds.includes(r.id)).length;if(affected)throw fail(409,affected+' project(s) use this category. Reassign them before deleting.');}s[kind]=s[kind].filter(x=>x.id!==r.id);if(kind==='projects')s.featured=s.featured.filter(id=>id!==r.id);});res.json({ok:true});});
 }
 router.post('/projects/:id/duplicate',async(req,res)=>{const r=await repo.edit(rev(req),s=>{const source=original(s,'projects',req.params.id);const copy=record('projects',{...source,title:(source.title.slice(0,150)+' (copy)'),slug:source.slug.slice(0,78)+'-copy-'+randomUUID().slice(0,8),status:'draft',position:s.projects.length},s);s.projects.push(copy);return copy;});res.status(201).json(r);});
 router.post('/categories/:id/reassign',async(req,res)=>{await repo.edit(rev(req),s=>{const from=original(s,'categories',req.params.id),to=original(s,'categories',req.body?.toId);if(from.id===to.id)throw fail(400,'Choose a different destination category.');for(const p of s.projects)p.categoryIds=[...new Set(p.categoryIds.map(id=>id===from.id?to.id:id))];});res.json({ok:true});});
 router.put('/featured',async(req,res)=>{await repo.edit(rev(req),s=>{s.featured=featureIds(s,req.body?.ids);});res.json({ok:true});});
 router.put('/settings',async(req,res)=>{await repo.edit(rev(req),s=>{s.settings=settingsUpdate(s.settings,plainObject(req.body));});res.json({ok:true});});
 router.put('/content',async(req,res)=>{await repo.edit(rev(req),s=>{s.content=contentUpdate(s.content,plainObject(req.body),s);});res.json({ok:true});});
 router.post('/preview',async(req,res)=>{
  const s=structuredClone(await repo.state()),{kind,value}=plainObject(req.body);let html;
  if(kind==='projects'||kind==='services'){const r=record(kind,value,s,s[kind].find(x=>x.id===value?.id));html=kind==='projects'?caseCard(r,s):serviceCard(r,s);}
  else if(kind==='featured'){s.featured=featureIds(s,Array.isArray(value)?value:value?.ids);html='<div class="feature-grid">'+featuredCards(visibleState(s))+'</div>';}
  else if(kind==='content'){s.content=contentUpdate(s.content,plainObject(value),s);const page=pages.includes(req.body.page)?req.body.page:'index';return res.json({html:renderPage(page,s).replace('<head>','<head><base href="/">')});}
  else throw fail(400,'Unknown preview type.');
  res.json({html:'<!doctype html><html lang="en"><head><base href="/"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/site.css"></head><body><main class="wrap">'+html+'</main></body></html>'});
 });
 app.get('/media/:id/:variant',async(req,res)=>{const s=await repo.state(),m=s.media.find(x=>x.id===req.params.id);const published=visibleState(s).media.some(x=>x.id===req.params.id);if(!published&&!await auth.identity(req))throw fail(404,'Image not found.');await serveMedia(res,m,req.params.variant,store,{isPublic:published});});
 // Legacy screenshot paths are still linked by existing captures and static HTML.
 app.use('/assets/images/portfolio',async(req,res)=>{const key='assets/images/portfolio'+req.path;const s=await repo.state();const m=visibleState(s).media.find(m=>m.source==='bundled'&&Object.values(m.variants).some(v=>v.key===key));if(!m)throw fail(404,'Image not found.');const variant=Object.keys(m.variants).find(k=>m.variants[k].key===key);await serveMedia(res,m,variant,store,{isPublic:true});});
 app.get('/api/projects/featured',async(_req,res)=>{const s=visibleState(await repo.state());res.json(s.featured.map(id=>s.projects.find(r=>r.id===id)));});
 app.get('/api/projects/:slug',async(req,res)=>{const s=visibleState(await repo.state()),p=s.projects.find(r=>r.slug===req.params.slug);if(!p)throw fail(404,'Project not found.');res.json(p);});
 for(const kind of kinds)app.get('/api/'+kind,async(req,res)=>{const s=visibleState(await repo.state());let rows=s[kind];if(kind==='projects'&&req.query.category){const c=s.categories.find(c=>c.slug===req.query.category);rows=c?rows.filter(p=>p.categoryIds.includes(c.id)):[];}const limit=Math.min(100,Math.max(1,Number(req.query.limit)||100)),offset=Math.max(0,Number(req.query.offset)||0);res.set('X-Total-Count',String(rows.length)).json(rows.slice(offset,offset+limit));});
 app.get('/api/settings/public',async(_req,res)=>res.json((await repo.state()).settings));
 app.get('/api/content/:page',async(req,res)=>{if(!pages.includes(req.params.page))throw fail(404,'Page not found.');const s=await repo.state();const section={index:'Home',about:'About',contact:'Contact'}[req.params.page];res.json(Object.fromEntries(Object.entries(s.content).filter(([k])=>k.startsWith(req.params.page)||['Shared','Footer',section].includes(contentFields[k]?.split(' · ')[0]))));});
 let cache=new Map(),version=-1;
 for(const id of pages)app.get(id==='index'?['/','/index.html']:'/'+id+'.html',async(_req,res)=>{const s=await repo.state();if(version!==s.revision){version=s.revision;cache=new Map();}if(!cache.has(id))cache.set(id,renderPage(id,s,env.PUBLIC_SITE_URL?new URL(env.PUBLIC_SITE_URL).origin:''));res.status(id==='404'?404:200).set('Cache-Control','no-cache').type('html').send(cache.get(id));});
 app.use((error,_req,res,next)=>{if(res.headersSent)return next(error);const status=error.status>=400&&error.status<600?error.status:500;const message=status>=500?(status===503?'The requested service is temporarily unavailable.':'The studio could not complete this request.'):error.type==='entity.parse.failed'?'Invalid request format.':error.message;res.status(status).json({message});});
}
