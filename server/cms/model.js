import {randomUUID} from 'node:crypto';
import validator from 'validator';
import {defaultContent,defaultSettings,roles,types} from './defaults.js';
export const fail=(status,message)=>Object.assign(new Error(message),{status});
const bad=message=>{throw fail(400,message);};
export const kinds=['projects','services','categories','media'];
function str(value,label,max=250,required=false){
 if(value===undefined||value===null)value='';
 if(typeof value!=='string')bad(label+' must be text.');
 const s=value.trim().normalize('NFC');if(s.length>max||required&&!s)bad('Check '+label+' (maximum '+max+' characters).');return s;
}
function list(value,label,max=60){if(!Array.isArray(value)||value.length>max)bad('Check '+label+'.');return value;}
const stringList=(v,k)=>list(v??[],k).map(x=>str(x,k,600,true));
const unique=items=>{if(new Set(items).size!==items.length)bad('Duplicate selections are not allowed.');return items;};
const one=(v,choices,k)=>choices.includes(v)?v:bad('Choose a valid '+k+'.');
function bool(v,label){if(typeof v!=='boolean')bad('Check '+label+'.');return v;}
function num(v,min,max,k){if(v===''||!Number.isInteger(Number(v))||Number(v)<min||Number(v)>max)bad('Check '+k+'.');return Number(v);}
function url(v,label){const text=str(v,label,2048);if(!text)return '';try{const u=new URL(text);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error();return u.href;}catch{bad('Enter a complete HTTP or HTTPS address for '+label+'.');}}
const find=(s,kind,id)=>s[kind].find(x=>x.id===id);
function reference(s,kind,id){if(!id)return '';if(typeof id!=='string'||!find(s,kind,id))bad('Select an existing '+kind+' record.');return id;}
export function mediaReferences(kind,r){
 if(kind==='projects')return [['coverId',r.coverId],...r.media.map(m=>['media',m.id])].filter(x=>x[1]);
 if(kind==='categories')return [['iconId',r.iconId],['coverId',r.coverId]].filter(x=>x[1]);
 if(kind==='services')return [['iconId',r.iconId],['imageId',r.imageId]].filter(x=>x[1]);
 return [];
}
export function refs(kind,r){return [...mediaReferences(kind,r),...(kind==='projects'?r.categoryIds.map(id=>['category',id]):[])];}
export function usages(s,id){
 const names=[];for(const k of ['projects','categories','services'])for(const r of s[k])if(refs(k,r).some(([,ref])=>ref===id))names.push(r.title||r.name);
 for(const [key,val] of Object.entries(s.content))if(key.endsWith('Id')&&val===id)names.push(key);
 return names;
}
export function record(kind,input,state,old){
 if(!input||typeof input!=='object'||Array.isArray(input))bad('Invalid record.');
 const r={...old,...input};const isProject=kind==='projects';const title=isProject?'title':'name';
 const slug=str(r.slug,'slug',100,true);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))bad('Use lowercase letters, digits and single hyphens for the slug.');
 if(state[kind].some(x=>x.id!==old?.id&&x.slug===slug))throw fail(409,'That slug is already in use.');
 const base={id:old?.id||randomUUID(),slug,[title]:str(r[title],title,kind==='services'?90:160,true),position:num(r.position??state[kind].length,0,999999,'display order')};
 if(kind==='categories')return {...base,description:str(r.description,'description',3000),active:bool(r.active??true,'category status'),iconId:reference(state,'media',r.iconId),coverId:reference(state,'media',r.coverId)};
 const status=one(r.status??'draft',['draft','published','archived'],'publication status');
 const shared={...base,status,short:str(r.short,'short description',1400,status==='published'),detail:str(r.detail,'description',10000),features:stringList(r.features,'features')};
 if(kind==='services'){
   if(base.name==='Other Requirements'||state.services.some(x=>x.id!==old?.id&&x.name.toLowerCase()===base.name.toLowerCase()))bad('Use a distinct service name.');
   return {...shared,icon:old?.icon||'layers',iconId:reference(state,'media',r.iconId),imageId:reference(state,'media',r.imageId),cta:str(r.cta??'Discuss Your Project','button label',72,true),home:bool(r.home??true,'homepage visibility')};
 }
 const catIds=unique(list(r.categoryIds??[],'categories').map(id=>reference(state,'categories',id)||bad('Invalid category.')));
 if(status==='published'&&!catIds.length)bad('Select at least one category before publishing.');
 const media=list(r.media??[],'project images',100).map(m=>({id:reference(state,'media',m?.id)||bad('Select an image.'),role:one(m.role,roles,'image role'),alt:str(m.alt,'image description',500)}));
 unique(media.map(m=>m.id));
 const links={};for(const key of ['website','app','demo','video','googlePlay','appStore','info']){const value=url(r.links?.[key],key);if(value)links[key]=value;}
 const date=str(r.date,'completion date',10);if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!validator.isDate(date,{format:'YYYY-MM-DD',strictMode:true})))bad('Choose a valid completion date.');
 return {...shared,type:one(r.type??'Demo project',types,'project classification'),industry:str(r.industry,'industry'),business:str(r.business,'business name'),date,links,media,categoryIds:catIds,coverId:reference(state,'media',r.coverId),visible:bool(r.visible??true,'public visibility'),technologies:stringList(r.technologies,'technologies'),highlights:stringList(r.highlights,'highlights'),publishedAt:status==='published'?(old?.publishedAt||new Date().toISOString()):old?.publishedAt||null};
}
export function contentUpdate(current,input,state){
 const out={...current};
 for(const [key,value] of Object.entries(input)){
  if(!Object.hasOwn(defaultContent,key))bad('Unknown content field.');
  if(key.endsWith('Id'))out[key]=reference(state,'media',value);
  else if(Array.isArray(defaultContent[key])){out[key]=stringList(value,key);if(key==='processDescriptions'&&out[key].length!==5)bad('Supply the five process descriptions.');}
  else out[key]=str(value,key,3000,true);
 }
 return out;
}
export function settingsUpdate(current,input){
 const s={...current,...input},out={};
 for(const key of Object.keys(input))if(!Object.hasOwn(defaultSettings,key))bad('Unknown setting.');
 for(const k of ['phone','whatsapp']){out[k]=str(s[k],k,28,true);if(!/^[+\d ()-]+$/.test(out[k])||!/^\d{7,15}$/.test(out[k].replace(/\D/g,'')))bad('Enter a valid '+k+' number.');}
 out.email=str(s.email,'public email',254,true);if(!validator.isEmail(out.email))bad('Enter a valid public email.');
 out.socials=list(s.socials,'social links',12).map(link=>({label:str(link?.label,'social link name',60,true),url:url(link?.url,'social link')||bad('Enter a social URL.')}));
 return {...out,featuredCount:num(s.featuredCount,1,24,'homepage project count'),introEnabled:bool(s.introEnabled,'intro'),scrollEnabled:bool(s.scrollEnabled,'scroll animations'),projectOrder:one(s.projectOrder,['position','newest','title'],'ordering')};
}
export const eligible=p=>p.status==='published'&&p.visible;
export function featureIds(s,ids){ids=unique(list(ids,'featured entries',500));for(const id of ids){const p=find(s,'projects',id);if(!p||!eligible(p))bad('Only published, visible projects can be featured.');}return ids;}
export function visibleState(s){
 const projects=s.projects.filter(eligible);
 if(s.settings.projectOrder==='title')projects.sort((a,b)=>a.title.localeCompare(b.title));
 if(s.settings.projectOrder==='newest')projects.sort((a,b)=>String(b.date||b.createdAt).localeCompare(String(a.date||a.createdAt)));
 const categories=s.categories.filter(c=>c.active&&projects.some(p=>p.categoryIds.includes(c.id)));
 const services=s.services.filter(x=>x.status==='published');
 const allowed=new Set(['brand-logo','hero-art',...Object.entries(s.content).filter(([k,v])=>k.endsWith('Id')&&v).map(([,v])=>v)]);
 for(const [k,records] of Object.entries({projects,services,categories}))for(const r of records)for(const [,id] of mediaReferences(k,r))allowed.add(id);
 return {...s,projects,categories,services,media:s.media.filter(m=>allowed.has(m.id)),featured:s.featured.filter(id=>projects.some(p=>p.id===id)).slice(0,s.settings.featuredCount)};
}
