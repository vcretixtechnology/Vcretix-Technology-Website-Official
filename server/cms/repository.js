import {kinds,refs,fail} from './model.js';
import {initialRecords} from './defaults.js';
import {seedMedia} from './media.js';
const sort=(a,b)=>(a.position??0)-(b.position??0)||String(a.createdAt).localeCompare(String(b.createdAt))||a.id.localeCompare(b.id);
async function load(tx,head){
 const site=head||(await tx.query('SELECT * FROM vcretix.site WHERE id=1')).rows[0];
 const s={revision:site.revision,settings:site.settings,content:site.content,featured:(await tx.query('SELECT project_id FROM vcretix.featured ORDER BY position')).rows.map(x=>x.project_id)};
 for(const k of kinds)s[k]=[];
 for(const r of (await tx.query('SELECT kind,doc,created_at,updated_at FROM vcretix.records')).rows)
  s[r.kind].push({...r.doc,createdAt:new Date(r.created_at).toISOString(),updatedAt:new Date(r.updated_at).toISOString()});
 for(const k of kinds)s[k].sort(sort);
 return s;
}
async function persist(tx,previous,next){
 const changed=[],removed=[];
 for(const k of kinds){const old=new Map(previous[k].map(x=>[x.id,x]));
  for(const record of next[k]){
   if(JSON.stringify(record)!==JSON.stringify(old.get(record.id))){
    const {createdAt,...doc}=record;delete doc.updatedAt;
    await tx.query('INSERT INTO vcretix.records(id,kind,slug,doc,created_at) VALUES($1,$2,$3,$4,COALESCE($5::timestamptz,now())) ON CONFLICT(id) DO UPDATE SET slug=EXCLUDED.slug,doc=EXCLUDED.doc,updated_at=now()',[record.id,k,record.slug||null,JSON.stringify(doc),createdAt||null]);changed.push([k,record]);}
   old.delete(record.id);
  }removed.push(...old.keys());
 }
 for(const [k,r] of changed){await tx.query('DELETE FROM vcretix.references WHERE owner_id=$1',[r.id]);for(const [field,id] of refs(k,r))await tx.query('INSERT INTO vcretix.references VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[r.id,field,id]);}
 if(JSON.stringify(previous.featured)!==JSON.stringify(next.featured)){await tx.query('DELETE FROM vcretix.featured');for(const [position,id] of next.featured.entries())await tx.query('INSERT INTO vcretix.featured VALUES($1,$2)',[id,position]);}
 for(const id of removed)await tx.query('DELETE FROM vcretix.records WHERE id=$1',[id]);
 await tx.query('UPDATE vcretix.site SET revision=revision+1,content=$1,settings=$2 WHERE id=1',[JSON.stringify(next.content),JSON.stringify(next.settings)]);
}
export async function repository(db){
 await db.transaction(async tx=>{
  const head=(await tx.query('SELECT * FROM vcretix.site WHERE id=1 FOR UPDATE')).rows[0];
  if(head.revision===0){const before=await load(tx,head);await persist(tx,before,initialRecords(await seedMedia()));}
 });
 let cached;
 return {
  async state(){const {revision}=(await db.query('SELECT revision FROM vcretix.site WHERE id=1')).rows[0];if(!cached||cached.revision!==revision)cached=await db.transaction(async tx=>{const head=(await tx.query('SELECT * FROM vcretix.site WHERE id=1 FOR SHARE')).rows[0];return load(tx,head);});return cached;},
  async edit(expected,operation){
   return db.transaction(async tx=>{const head=(await tx.query('SELECT * FROM vcretix.site WHERE id=1 FOR UPDATE')).rows[0];
    if(!Number.isInteger(expected)||expected!==head.revision)throw fail(409,'Content changed in another session. Reload the dashboard before saving.');
    const previous=await load(tx,head),next=structuredClone(previous);
    const result=await operation(next);await persist(tx,previous,next);cached=null;return result;
   });
  }
 };
}
