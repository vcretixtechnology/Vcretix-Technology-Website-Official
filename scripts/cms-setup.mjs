import 'dotenv/config';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {openCms} from '../server/cms/index.js';
const cms=await openCms();
try{
 const mode=process.argv[2]||'migrate';
 if(mode==='migrate'){const s=await cms.repo.state();console.log('Database ready. '+s.projects.length+' projects, '+s.services.length+' services and '+s.media.length+' media records.');}
 else if(mode==='admin'){
  const [email,name]=process.argv.slice(3);
  if(!email||!name)throw Error('Usage: npm run admin:create -- email "Administrator Name"');
  let password=process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if(!password){
    if(!process.stdin.isTTY)throw Error('Run in an interactive terminal, or supply ADMIN_BOOTSTRAP_PASSWORD securely.');
    const mute=new Writable({write(_bytes,_encoding,done){done();}});
    const rl=createInterface({input:process.stdin,output:mute,terminal:true});
    try{process.stdout.write('New administrator password (input hidden): ');password=await rl.question('');process.stdout.write('\nConfirm password: ');if(password!==await rl.question(''))throw Error('Passwords differ.');process.stdout.write('\n');}finally{rl.close();}
  }
  await cms.auth.createAdmin({email,name,password});console.log('Administrator created. Sign in at /admin/login.');
 }else throw Error('Unknown setup command.');
}finally{await cms.close();}
