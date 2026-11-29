import express from 'express';
import {randomBytes,createHash,scrypt,timingSafeEqual,randomUUID} from 'node:crypto';
import {promisify} from 'node:util';
import validator from 'validator';
import {rateLimit} from 'express-rate-limit';
import {createClient} from '@supabase/supabase-js';
import {fail} from './model.js';
const derive=promisify(scrypt),token=()=>randomBytes(32).toString('base64url'),digest=value=>createHash('sha256').update(value).digest('hex');
const cookieName='vc_admin';
function secret(value){if(typeof value!=='string'||value.length<12||value.length>128)throw fail(400,'Use a password between 12 and 128 characters.');return value;}
async function hashPassword(password){const salt=token();return salt+':'+(await derive(secret(password),salt,64)).toString('hex');}
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export function trustedOrigin(req,env){return env.PUBLIC_SITE_URL?new URL(env.PUBLIC_SITE_URL).origin:req.protocol+'://'+req.get('host');}
export function originGuard(env){return (req,res,next)=>{if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('origin')!==trustedOrigin(req,env))return res.status(403).json({message:'This action requires a same-origin studio session.'});next();};}
export function authService(db,env,provider,mailer){
 const cookie={httpOnly:true,secure:env.NODE_ENV==='production',sameSite:'strict',path:'/'};
 const hours=Number(env.ADMIN_SESSION_HOURS||8);if(!Number.isFinite(hours)||hours<=0||hours>168)throw Error('ADMIN_SESSION_HOURS must be greater than zero and at most 168.');
 async function valid(user,password){
  if(typeof password!=='string'||password.length>128)return false;
  if(user?.provider_id){
   const client=createClient(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   const {data,error}=await client.auth.signInWithPassword({email:user.email,password});return !error&&data.user?.id===user.provider_id;
  }
  const [salt,expected]=(user?.password_hash||'invalid:').split(':');
  return same((await derive(password,salt,64)).toString('hex'),expected);
 }
 async function setPassword(tx,user,password){
  secret(password);
  if(user.provider_id){const {error}=await provider.auth.admin.updateUserById(user.provider_id,{password});if(error)throw fail(503,'The authentication provider could not update the password.');}
  const hash=user.provider_id?null:await hashPassword(password);
  await tx.query('UPDATE vcretix.admins SET password_hash=$1,credential_version=credential_version+1,updated_at=now() WHERE id=$2',[hash,user.id]);
  await tx.query('DELETE FROM vcretix.sessions WHERE admin_id=$1',[user.id]);await tx.query('DELETE FROM vcretix.recovery WHERE admin_id=$1',[user.id]);
 }
 async function createAdmin({email,name,password}){
  email=String(email||'').trim().toLowerCase();name=String(name||'').trim();secret(password);
  if(!validator.isEmail(email)||!name||name.length>120)throw Error('Enter a valid admin email and a name of up to 120 characters.');
  if((await db.query('SELECT 1 FROM vcretix.admins WHERE email=$1',[email])).rows.length)throw Error('That administrator already exists.');
  let providerId=null;
  if(provider){const {data,error}=await provider.auth.admin.createUser({email,password,email_confirm:true});if(error)throw Error('Unable to provision the Supabase Auth user. Use an email dedicated to this administrator.');providerId=data.user.id;}
  try{await db.query('INSERT INTO vcretix.admins(id,email,name,password_hash,provider_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),email,name,providerId?null:await hashPassword(password),providerId]);}catch(error){if(providerId)await provider.auth.admin.deleteUser(providerId);throw error;}
 }
 async function identity(req){
  const session=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(!session||!/^[\w-]{43}$/.test(session))return null;
  return (await db.query('SELECT a.id,a.name,a.email,s.csrf,s.token_hash FROM vcretix.sessions s JOIN vcretix.admins a ON s.admin_id=a.id WHERE s.token_hash=$1 AND s.expires_at>now() AND a.active',[digest(session)])).rows[0]||null;
 }
 async function protect(req,res,next){
  req.admin=await identity(req);if(!req.admin)return res.status(401).json({message:'Sign in to continue.'});
  if(!['GET','HEAD'].includes(req.method)&&!same(req.get('x-csrf-token'),req.admin.csrf))return res.status(403).json({message:'Refresh your session before saving.'});next();
 }
 const router=express.Router();
 router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();},originGuard(env),express.json({limit:'8kb'}));
 const attempts=rateLimit({limit:12,windowMs:15*60*1000,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Too many attempts. Please try again later.'}});
 router.post('/login',attempts,async(req,res)=>{
  const email=String(req.body?.email||'').trim().toLowerCase();
  const user=(await db.query('SELECT * FROM vcretix.admins WHERE email=$1 AND active',[email])).rows[0];
  if(!(await valid(user,req.body?.password))||!user)throw fail(401,'The email or password was incorrect.');
  const value=token(),csrf=token();
  await db.transaction(async tx=>{
   const latest=(await tx.query('SELECT active,credential_version FROM vcretix.admins WHERE id=$1 FOR UPDATE',[user.id])).rows[0];
   if(!latest?.active||latest.credential_version!==user.credential_version)throw fail(401,'Please sign in again.');
   await tx.query('DELETE FROM vcretix.sessions WHERE expires_at <= now()');
   await tx.query('INSERT INTO vcretix.sessions(token_hash,admin_id,csrf,expires_at) VALUES($1,$2,$3,$4)',[digest(value),user.id,csrf,new Date(Date.now()+hours*3600000).toISOString()]);
  });res.cookie(cookieName,value,{...cookie,maxAge:hours*3600000}).json({csrf});
 });
 router.post('/forgot',attempts,async(req,res)=>{
  if(!mailer)throw fail(503,'Password reset email is awaiting studio email configuration.');
  const user=(await db.query('SELECT id,email FROM vcretix.admins WHERE email=$1 AND active',[String(req.body?.email||'').trim().toLowerCase()])).rows[0];
  if(user){const value=token();
   await db.query("INSERT INTO vcretix.recovery(token_hash,admin_id,expires_at) VALUES($1,$2,now()+interval '30 minutes') ON CONFLICT(admin_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at",[digest(value),user.id]);
   const origin=env.PUBLIC_SITE_URL?new URL(env.PUBLIC_SITE_URL).origin:'http://localhost:'+Number(env.PORT||3000);
   try{await mailer.sendMail({to:user.email,from:env.MAIL_FROM||env.SMTP_USER,subject:'Reset your Vcretix Technology admin password',text:'Open this single-use link within 30 minutes to choose a new password.\n\n'+origin+'/admin/reset?token='+value});}catch{await db.query('DELETE FROM vcretix.recovery WHERE token_hash=$1',[digest(value)]);}
  }
  res.json({message:'If this is an active administrator account, check its inbox for a reset link.'});
 });
 router.post('/reset',attempts,async(req,res)=>{
  const value=req.body?.token;secret(req.body?.password);if(typeof value!=='string'||value.length!==43)throw fail(400,'That reset link is invalid or expired.');
  await db.transaction(async tx=>{const user=(await tx.query('SELECT a.* FROM vcretix.recovery r JOIN vcretix.admins a ON r.admin_id=a.id WHERE r.token_hash=$1 AND r.expires_at>now() AND a.active FOR UPDATE',[digest(value)])).rows[0];
   if(!user)throw fail(400,'That reset link is invalid or expired.');await setPassword(tx,user,req.body.password);
  });res.clearCookie(cookieName,cookie).json({message:'Password updated. Sign in again.'});
 });
 router.post('/logout',protect,async(req,res)=>{await db.query('DELETE FROM vcretix.sessions WHERE token_hash=$1',[req.admin.token_hash]);res.clearCookie(cookieName,cookie).json({ok:true});});
 const account=async(req,res)=>{
  const {name,currentPassword,password}=req.body||{};
  if(typeof name!=='string'||!name.trim()||name.length>120)throw fail(400,'Enter a name of up to 120 characters.');
  await db.transaction(async tx=>{const user=(await tx.query('SELECT * FROM vcretix.admins WHERE id=$1 FOR UPDATE',[req.admin.id])).rows[0];
   if(!await valid(user,currentPassword))throw fail(401,'The current password was incorrect.');
   if(password)await setPassword(tx,user,password);
   await tx.query('UPDATE vcretix.admins SET name=$1,updated_at=now() WHERE id=$2',[name.trim(),user.id]);
  });if(password)res.clearCookie(cookieName,cookie);res.json({ok:true,signInAgain:!!password});
 };router.post('/account',attempts,protect,account);router.patch('/account',attempts,protect,account);
 return {createAdmin,identity,protect,router};
}
