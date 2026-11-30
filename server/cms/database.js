import {readFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Pool} from 'pg';
import {PGlite} from '@electric-sql/pglite';
import lockfile from 'proper-lockfile';
export async function database(env){
 let db;
 if(env.DATABASE_URL){
  const pool=new Pool({connectionString:env.DATABASE_URL,max:5,connectionTimeoutMillis:10000});
  db={query:(sql,args)=>pool.query(sql,args),close:()=>pool.end(),
    transaction:async run=>{const client=await pool.connect();try{await client.query('BEGIN');const result=await run(client);await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}}};
 }else{
  if(env.NODE_ENV==='production')throw Error('Set DATABASE_URL to a persistent PostgreSQL database for production.');
  const root=env.CMS_DATA_DIR===':memory:'?null:resolve(env.CMS_DATA_DIR||'.vcretix-data','postgres');
  let release;
  if(root){await mkdir(root,{recursive:true});release=await lockfile.lock(root,{retries:0});}
  try{
   const pg=new PGlite(root||'memory://');await pg.waitReady;
   db={query:(sql,args)=>pg.query(sql,args), transaction:run=>pg.transaction(run), close:async()=>{await pg.close();if(release)await release();}};
  }catch(error){if(release)await release();throw error;}
 }
 try{
  const schema=await readFile(new URL('./schema.sql',import.meta.url),'utf8');
  await db.transaction(async tx=>{for(const statement of schema.split(';').filter(x=>x.trim()))await tx.query(statement);});
  return db;
 }catch(error){await db.close();throw error;}
}
