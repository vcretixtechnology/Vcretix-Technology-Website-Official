import 'dotenv/config';
import {createApp} from './server/app.js';
import {openCms} from './server/cms/index.js';
const cms=await openCms();
const port=Number(process.env.PORT||3000);
const server=createApp({cms}).listen(port,process.env.HOST||'0.0.0.0',()=>console.log('Vcretix Technology listening on port '+port));
const stop=()=>server.close(async()=>{await cms.close();process.exit(0);});
process.once('SIGTERM',stop);process.once('SIGINT',stop);
