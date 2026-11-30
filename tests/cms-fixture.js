import {openCms} from '../server/cms/index.js';
import {createApp} from '../server/app.js';
export async function testSite({port=0,password,adminEmail='owner@example.test',capture=()=>{},env={}}={}){
 const options={CMS_DATA_DIR:':memory:',MAIL_FROM:'studio@example.test',...env};
 const mailer={sendMail:async mail=>{capture(mail);return {accepted:[mail.to]};}};
 const cms=await openCms(options,mailer);
 if(password)await cms.auth.createAdmin({email:adminEmail,password,name:'Test owner'});
 const server=createApp({env:options,cms,mailer,limit:200}).listen(port,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 return {cms,base:'http://127.0.0.1:'+server.address().port,close:async()=>{await new Promise(resolve=>server.close(resolve));await cms.close();}};
}
