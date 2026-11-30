import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {services} from '../../data/services.js';
export const pages=['index','services','portfolio','about','contact','privacy','thank-you','404'];
export const templates=Object.fromEntries(pages.map(id=>[id,readFileSync(new URL('../../public/'+id+'.html',import.meta.url),'utf8')]));
const $home=load(templates.index),$about=load(templates.about),$contact=load(templates.contact);
export const contentFields={};
export const defaultContent={};
function field(key,label,value){contentFields[key]=label;defaultContent[key]=value;}
for(const [key,label,element] of [
 ['heroTitle','Home · headline, one line per row','.hero h1'],['heroText','Home · hero introduction','.hero-copy p'],['heroPrimary','Home · portfolio button','.hero-copy .actions a:first-child'],['heroSecondary','Home · enquiry button','.hero-copy .actions a:last-child'],['studioHeading','Home · studio heading','.split.section h2'],['studioIntro','Home · studio introduction','.split.section .lede'],['studioStory','Home · studio story','.split.section .lede + p'],['ctaHeading','Shared · final enquiry heading','.cta h2'],['ctaText','Shared · final enquiry text','.cta p'],['footerDescription','Footer · studio description','.foot-grid p']
]){const node=$home(element).first().clone();node.find('br').replaceWith('\n');field(key,label,node.text());}
field('processDescriptions','Home · process descriptions in order',$home('.process li p').map((_,el)=>$home(el).text()).get());
for(const [key,label,selector] of [
 ['aboutStory','About · company story','.about-head .page-head p'],['motto','About and footer · company motto','.split.section h2'],['philosophy','About · philosophy','.split.section .lede'],['belief','About · company belief','.split.section .lede + p'],['mission','About · mission','.pair>div:first-child .statement'],['vision','About · vision','.pair>div:last-child .statement'],['founder','About · founder name','.founders article:first-child h3'],['cofounder','About · co-founder name','.founders article:last-child h3']
]){const node=$about(selector).first().clone();node.find('br').replaceWith('\n');field(key,label,node.text());}
field('values','About · company values',$about('.values li').map((_,el)=>$about(el).text()).get());
field('founderPhotoId','About · founder photograph','');field('cofounderPhotoId','About · co-founder photograph','');
field('contactHeading','Contact · page heading',$contact('.page-head h1').text());field('contactText','Contact · page introduction',$contact('.page-head p').text());field('contactInstructions','Contact · direct contact instructions',$contact('.contact-aside p').text());
field('copyright','Footer · copyright after the year','Vcretix Technology. All rights reserved.');
for(const id of pages){const $=load(templates[id]);const title=$('title').text().replace(' | Vcretix Technology',''),desc=$('meta[name=description]').attr('content');for(const [suffix,label,val] of [['Title','page title',title],['Description','search description',desc],['ShareTitle','social title',title+' | Vcretix Technology'],['ShareText','social description',desc],['ShareImageId','social sharing image','brand-logo']])field(id+suffix,'SEO · '+id+' · '+label,val);}
export const defaultSettings={phone:'+91 9791005381',whatsapp:'+919791005381',email:'vcretixtechnology@gmail.com',socials:[],featuredCount:2,introEnabled:true,scrollEnabled:true,projectOrder:'position'};
export const types=['Client project','Demo project','Internal project','Prototype','Concept project'];
export const roles=['desktop','mobile','tablet','gallery','cover','app','dashboard','billing','service','category','founder','other'];
export function initialRecords(media){
 const source=JSON.parse(readFileSync(new URL('../../data/projects.json',import.meta.url),'utf8'));
 const categories=services.map((s,position)=>({id:'cat-'+s.id,slug:s.id,name:s.name,description:s.short,iconId:'',coverId:'',position,active:true}));
 const projects=source.map((p,position)=>({id:p.id,slug:p.id,title:p.name,short:p.description,detail:'',industry:p.category,business:'',date:'',type:p.type,categoryIds:['cat-web'],coverId:p.id+'-desktop',media:['desktop','mobile'].map(role=>({id:p.id+'-'+role,role,alt:''})),links:{website:p.url},technologies:[],features:[],highlights:p.highlights,position,visible:true,status:'published',publishedAt:new Date().toISOString()}));
 return {categories,projects,services:services.map((s,position)=>({id:s.id,slug:s.id,name:s.name,short:s.short,detail:s.detail,icon:s.icon,features:s.scope,iconId:'',imageId:'',cta:'Discuss Your Project',home:true,status:'published',position})),media,featured:projects.filter(p=>p.type==='Client project').map(p=>p.id),content:defaultContent,settings:defaultSettings};
}
