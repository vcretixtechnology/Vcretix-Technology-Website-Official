import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {testSite} from './cms-fixture.js';
const password=()=>randomBytes(24).toString('hex');
async function studio(t,extra={}){
 const key=password(),messages=[];
 const site=await testSite({password:key,capture:mail=>messages.push(mail),...extra});t.after(()=>site.close());
 const req=(path,method='GET',body,headers={})=>fetch(site.base+path,{method,redirect:'manual',headers:{Origin:site.base,'Content-Type':'application/json',...headers},body:body===undefined?undefined:typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body)});
 const sign=async(pass=key)=>{const r=await req('/api/auth/login','POST',{email:'owner@example.test',password:pass});assert.equal(r.status,200);const cookie=r.headers.get('set-cookie').split(';')[0];return {Cookie:cookie,'X-CSRF-Token':(await r.json()).csrf};};
 const auth=await sign();
 const state=async()=>(await req('/api/admin/state','GET',undefined,auth)).json();
 const admin=async(path,method,data,headers={})=>req('/api/admin/'+path,method,data,{...auth,'If-Match':String((await state()).revision),...headers});
 const save=async(path,method,body,headers)=>{const r=await admin(path,method,body,headers),d=await r.json();assert.ok(r.ok,JSON.stringify(d));return d;};
 return {...site,req,sign,key,auth,state,admin,save,messages};
}
test('migration, category/project lifecycles, visibility, two editing sessions and feature independence',async t=>{
 const a=await studio(t),{req,save,admin,state}=a;
 const seed=await state();assert.equal(seed.projects.length,6);assert.equal(seed.services.length,6);assert.equal(seed.media.length,14);assert.equal(seed.categories.length,6);assert.deepEqual(seed.featured,['beast-gym','suryah-medicals']);
 const c=await save('categories','POST',{name:'Field systems',slug:'field-systems',position:3});
 const p=await save('projects','POST',{title:'Field log',slug:'field-log',short:'A mobile log for field crews.',type:'Internal project',categoryIds:[c.id],status:'draft',media:[],links:{}});
 assert.equal((await req('/api/projects/field-log')).status,404);
 let before=await state();await save('projects/'+p.id,'PATCH',{status:'published'});assert.equal((await admin('projects/'+p.id,'PATCH',{short:'Obsolete edit'},{'If-Match':String(before.revision)})).status,409);
 assert.match(await (await req('/portfolio.html')).text(),/Field log/);assert.match(await (await req('/api/categories')).text(),/Field systems/);
 assert.equal((await admin('categories/'+c.id,'DELETE')).status,409);
 assert.equal((await admin('featured','PUT',{ids:[p.id,p.id]})).status,400);
 await save('featured','PUT',{ids:[p.id,'beast-gym']});assert.match(await (await req('/')).text(),/Field log/);
 await save('featured','PUT',{ids:['beast-gym']});assert.doesNotMatch(await (await req('/')).text(),/Field log/);assert.equal((await req('/api/projects/field-log')).status,200);
 await save('categories/'+c.id,'PATCH',{name:'Field applications',position:1,active:false});assert.doesNotMatch(await (await req('/api/categories')).text(),/Field applications/);
 await save('categories/'+c.id+'/reassign','POST',{toId:'cat-apps'});await save('categories/'+c.id,'DELETE');
 const duplicate=await save('projects/'+p.id+'/duplicate','POST',{});assert.equal(duplicate.status,'draft');
 await save('featured','PUT',{ids:[p.id]});await save('projects/'+p.id,'PATCH',{status:'archived'});assert.deepEqual((await state()).featured,[]);assert.equal((await req('/api/projects/field-log')).status,404);
 await save('projects/'+p.id,'PATCH',{status:'draft'});await save('projects/'+p.id,'DELETE');await save('projects/'+duplicate.id,'DELETE');assert.equal((await state()).projects.length,6);
});
test('service editing drives homepage, contact choices and submitted email; structured content and SEO render',async t=>{
 const {save,req,messages}=await studio(t);
 const svc=await save('services','POST',{name:'Field software',slug:'field-software',short:'Tools for field teams.',detail:'Plan the day and record work.',features:['Scheduling'],status:'published',home:true});
 for(const path of ['/services.html','/contact.html','/'])assert.match(await (await req(path)).text(),/Field software/);
 const inquiry={fullName:'Site tester',email:'sender@example.test',phone:'9995551111',service:svc.name,requirements:'We need software for our field team.'};
 assert.equal((await req('/api/contact','POST',inquiry)).status,200);assert.match(messages.at(-1).text,/Field software/);
 await save('services/'+svc.id,'PATCH',{home:false,name:'Field applications',position:0});assert.doesNotMatch(await (await req('/')).text(),/class="cap-card"[^>]*href="services.html#field-software"/);
 await save('services/'+svc.id,'PATCH',{status:'archived'});assert.doesNotMatch(await (await req('/contact.html')).text(),/Field applications/);assert.equal((await req('/api/contact','POST',inquiry)).status,400);
 await save('content','PUT',{heroTitle:'A new idea\nTakes shape.',aboutStory:'Our updated studio story.',indexTitle:'Our technology studio',heroText:'Research & design for field teams.'});
 await save('settings','PUT',{email:'public@example.test',introEnabled:false,scrollEnabled:false});
 const html=await (await req('/')).text();assert.match(html,/A new idea/);assert.match(html,/data-intro="false"/);assert.match(html,/Our technology studio/);assert.match(html,/mailto:public@example.test/);assert.match(await (await req('/about.html')).text(),/updated studio story/);
 assert.equal(messages[0].to,'vcretixtechnology@gmail.com');
});
test('raw upload, private preview, published asset access, replacement and removal protection',async t=>{
 const a=await studio(t),{req,admin,save,state}=a;
 const bytes=await sharp({create:{width:50,height:70,channels:3,background:'#dddcdd'}}).png().toBuffer();
 const m=await save('media?name=screen.png&role=mobile','POST',bytes,{'Content-Type':'image/png'});
 assert.equal(m.width,50);assert.equal((await req('/media/'+m.id+'/original')).status,404);
 assert.equal((await req('/media/'+m.id+'/original','GET',undefined,a.auth)).status,200);
 const project=await save('projects','POST',{slug:'screen-demo',title:'Screen demo',short:'A phone screen project.',categoryIds:['cat-apps'],media:[{id:m.id,role:'mobile',alt:'A field log screen'}],coverId:m.id,status:'draft'});
 assert.equal((await admin('media/'+m.id,'DELETE')).status,409);
 const preview=await save('preview','POST',{kind:'projects',value:project});assert.match(preview.html,/field log screen/);
 await save('projects/'+project.id,'PATCH',{status:'published'});assert.equal((await req('/media/'+m.id+'/original')).status,200);
 await save('media/'+m.id+'?role=mobile&name=replacement.png','PUT',bytes,{'Content-Type':'image/png'});assert.equal((await state()).media.filter(x=>x.id===m.id).length,1);
 await save('media/'+m.id,'PATCH',{alt:'Uploaded screen'});await save('projects/'+project.id,'PATCH',{status:'draft'});assert.equal((await req('/media/'+m.id+'/original')).status,404);
 await save('projects/'+project.id,'DELETE');await save('media/'+m.id,'DELETE');assert.equal((await admin('media/brand-logo','DELETE')).status,409);
 await save('projects/beast-gym','PATCH',{status:'draft'});assert.equal((await req('/assets/images/portfolio/desktop/beast-gym.png')).status,404);
});
test('login, forgery checks, reset, revoked session, expiry and logout',async t=>{
 const {req,key,auth,sign,cms,messages}=await studio(t);
 assert.equal((await req('/admin')).status,303);assert.equal((await req('/admin','GET',undefined,auth)).status,200);
 assert.equal((await req('/api/admin/state')).status,401);assert.equal((await req('/api/auth/login','POST',{email:'owner@example.test',password:'wrong'})).status,401);
 assert.equal((await req('/api/admin/settings','PUT',{}, {Cookie:auth.Cookie})).status,403);
 assert.equal((await req('/api/admin/settings','PUT',{}, {...auth,Origin:'https://other.example.test'})).status,403);
 assert.equal((await req('/api/auth/forgot','POST',{email:'owner@example.test'})).status,200);
 const token=new URL(messages.at(-1).text.split('\n').at(-1)).searchParams.get('token'),next=password();
 assert.equal((await req('/api/auth/reset','POST',{token,password:next})).status,200);assert.equal((await req('/api/auth/reset','POST',{token,password:next})).status,400);assert.equal((await req('/api/admin/state','GET',undefined,auth)).status,401);
 assert.equal((await req('/api/auth/login','POST',{email:'owner@example.test',password:key})).status,401);
 const expired=await sign(next);await cms.db.query("UPDATE vcretix.sessions SET expires_at=now()-interval '1 second'");assert.equal((await req('/api/admin/state','GET',undefined,expired)).status,401);
 const session=await sign(next);assert.equal((await req('/api/auth/logout','POST',{},session)).status,200);assert.equal((await req('/api/admin/state','GET',undefined,session)).status,401);
});
test('restarting local PostgreSQL preserves edits and rerunning migration preserves removals',async()=>{
 const root=await mkdtemp(join(tmpdir(),'vcretix-restart-'));
 try{let fixture=await testSite({env:{CMS_DATA_DIR:root}});try{const s=await fixture.cms.repo.state();await fixture.cms.repo.edit(s.revision,next=>{next.featured=['suryah-medicals'];next.content.heroText='This edit survives a restart.';});}finally{await fixture.close();}
 fixture=await testSite({env:{CMS_DATA_DIR:root}});try{const saved=await fixture.cms.repo.state();assert.equal(saved.content.heroText,'This edit survives a restart.');assert.deepEqual(saved.featured,['suryah-medicals']);assert.equal(saved.projects.length,6);}finally{await fixture.close();}}finally{await rm(root,{recursive:true,force:true});}
});

