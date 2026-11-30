import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createEnquiryHandler} from '../supabase/functions/enquiry/handler.mjs';
import {validate} from '../server/middleware/validation.js';
import {serviceNames} from '../data/services.js';

const origin='https://vcretixtechnology.github.io';
const body={fullName:'Example Test',email:'submit@example.com',phone:'+91 9876543210',service:'Website Development',requirements:'A short example website build.'};
function request(options={}){
  return new Request('https://edge.example.com/enquiry',{method:'POST',headers:{
    'content-type':'application/json','origin':origin,'idempotency-key':crypto.randomUUID(),...options.headers
  },body:JSON.stringify(body),...options.init});
}
function fixture(overrides={}){
  const rows=new Map(), notifications=[];
  const handler=createEnquiryHandler({allowedOrigins:new Set([origin]),validate,services:()=>serviceNames,
     rateSecret:'test-only',log:{warn(){},error(){}},save(input){
       const old=rows.get(input.id);
       if(old) return old.requestHash===input.requestHash?{reference:old.reference}:{conflict:true};
       rows.set(input.id,input);
       return {...input,created:true};
     },completeDelivery:(_id,status)=>notifications.push(status),...overrides});
  return {handler,rows,notifications};
}
test('origin, method, input, honeypot and request-size controls',async()=>{
 const {handler,rows}=fixture();
 assert.equal((await handler(request({headers:{origin:'https://untrusted.example'}}))).status,403);
 assert.equal((await handler(request({init:{method:'OPTIONS',body:undefined}}))).status,204);
 assert.equal((await handler(request({init:{method:'GET',body:undefined}}))).status,405);
 assert.equal((await handler(request({init:{body:JSON.stringify({...body,email:'invalid'})}}))).status,422);
 assert.equal((await handler(request({init:{body:JSON.stringify({...body,fax:'trap'})}}))).status,400);
 assert.equal((await handler(request({init:{body:JSON.stringify({...body,requirements:'a'.repeat(33000)})}}))).status,413);
 assert.equal(rows.size,0);
});
test('repeat submissions keep the same reference and a mail failure preserves the enquiry',async()=>{
 let attempts=0;
 const {handler,rows,notifications}=fixture({deliver:()=>{attempts++;throw Error('SMTP failed');}});
 const headers={'idempotency-key':crypto.randomUUID()};
 const first=await handler(request({headers}));
 assert.equal(first.status,201);
 const repeat=await handler(request({headers}));
 assert.equal(repeat.status,200);
 assert.deepEqual(await first.json(),await repeat.json());
 assert.equal((await handler(request({headers,init:{body:JSON.stringify({...body,phone:'99999 12345'})}}))).status,409);
 assert.equal(rows.size,1);
 assert.equal(attempts,1);
 assert.deepEqual(notifications,['failed']);
 assert.equal((await fixture({save:()=>({rateLimited:true})}).handler(request())).status,429);
});
test('the seed and enquiry migrations run and keep tables private',async t=>{
 const db=new PGlite();
 t.after(()=>db.close());
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit int,allowed_mime_types text[]);');
 for(const file of ['20261130000000_cms.sql','20261130000100_enquiries.sql','20261130000200_seed.sql']){
  const query=await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8');
  await db.exec(query);
 }
 const {rows:[counts]}=await db.query("SELECT (SELECT count(*)::int FROM vcretix.records WHERE kind='projects') AS projects,(SELECT count(*)::int FROM vcretix.featured) AS featured,(SELECT public FROM storage.buckets WHERE id='vcretix-media') AS public");
 assert.deepEqual(counts,{projects:6,featured:2,public:false});
 for(const role of ['anon','authenticated']){
  for(const table of ['vcretix.enquiries','vcretix.enquiry_email_deliveries']){
   const {rows:[result]}=await db.query("SELECT has_table_privilege($1,$2,'SELECT') AS allowed",[role,table]);
   assert.equal(result.allowed,false);
  }
 }
 const {rows:[rls]}=await db.query("SELECT bool_and(rowsecurity) AS enabled FROM pg_tables WHERE schemaname='vcretix'");
 assert.equal(rls.enabled,true);
});
