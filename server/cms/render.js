import {load} from 'cheerio';
import {esc,icon,wa} from '../../scripts/layout.mjs';
import {templates} from './defaults.js';
import {visibleState} from './model.js';
import {mediaUrl} from './media.js';
const asset=(m,key='original')=>m.source==='bundled'?'/'+m.variants[key].key:mediaUrl(m.id,key);
function image(m,alt='',sizes='(max-width:760px) 94vw, 55vw'){
 if(!m)return '';
 const variants=Object.entries(m.variants).filter(([key])=>key.startsWith('w')).sort((a,b)=>a[1].width-b[1].width);
 const preview=variants.find(([,v])=>v.width>=780)||variants.at(-1);
 return `<img src="${esc(asset(m,preview?.[0]||'original'))}" ${variants.length?`srcset="${variants.map(([k,v])=>esc(asset(m,k))+' '+v.width+'w').join(', ')}" sizes="${sizes}"`:''} alt="${esc(alt||m.alt||m.name)}" width="${m.width}" height="${m.height}" loading="lazy">`;
}
function frame(p,m,alt){return `<div class="browser-frame"><div class="browser-bar" aria-hidden="true"><b></b><b></b><b></b><span>${esc(p.links.website?new URL(p.links.website).hostname:p.title)}</span></div>${image(m,alt)}</div>`;}
const byId=(s,id)=>s.media.find(x=>x.id===id);
function gallery(p,s){
 const media=p.media.map(x=>({...x,asset:byId(s,x.id)})).filter(x=>x.asset);
 if(!media.length && p.coverId && byId(s,p.coverId))media.push({asset:byId(s,p.coverId),role:'cover',alt:p.title});
 if(!media.length)return '';
 const names={app:'App screen',desktop:'Desktop',mobile:'Mobile',tablet:'Tablet',dashboard:'Dashboard',gallery:'Gallery',billing:'Billing',cover:'Cover'};
 const labels=media.map((m,i)=>{const tag=names[m.role]||'Image';return media.filter(x=>x.role===m.role).length>1?tag+' '+(i+1):tag;});
 return `<div class="preview-tools" hidden><div class="segments">${media.map((m,i)=>`<button type="button" data-view="${i}" aria-pressed="${i===0}">${esc(labels[i])}</button>`).join('')}</div><button class="expand" type="button">${icon('expand',16)} Expand preview</button></div><div class="preview-stage">${media.map((m,i)=>{const phone=['mobile','app'].includes(m.role);return `<div class="${phone?'phoneshot':'deskshot'}" data-pane="${i}" data-full="${esc(asset(m.asset))}" data-role="${esc(m.role)}" data-label="${esc(labels[i])}" ${i?'hidden':''}>${phone?image(m.asset,m.alt,'(max-width:760px) 54vw, 240px'):frame(p,m.asset,m.alt)}</div>`;}).join('')}</div>`;
}
const linkNames={website:'View Live Website',app:'Open application',demo:'View software demo',video:'Watch demonstration',googlePlay:'Google Play',appStore:'Apple App Store',info:'Project information'};
export function caseCard(p,s){
 const cats=s.categories.filter(c=>p.categoryIds.includes(c.id));
 const nonempty=[p.industry,...cats.map(c=>c.name)].filter(Boolean);
 return `<article class="case" id="${esc(p.slug)}" data-type="${esc(p.type)}" data-category="${esc(p.industry)}" data-filters="${esc(JSON.stringify(nonempty))}"><div class="case-visual">${gallery(p,s)}</div><div class="case-copy"><div class="project-meta"><span>${esc(p.type)}</span> / <span>${esc(p.industry||cats[0]?.name||'Project')}</span></div><h2>${esc(p.title)}</h2><p>${esc(p.short)}</p>${p.detail?'<p>'+esc(p.detail)+'</p>':''}${p.business||p.date?'<p class="fine">'+[p.business,p.date].filter(Boolean).map(esc).join(' · ')+'</p>':''}${p.technologies.length?'<p>'+p.technologies.map(esc).join(' · ')+'</p>':''}<ul>${[...p.highlights,...p.features].map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><div class="actions">${Object.entries(p.links).filter(([,url])=>url).map(([key,url])=>`<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${linkNames[key]}</a>`).join('')}</div></div></article>`;
}
export function featuredCards(s){return s.featured.map(id=>s.projects.find(p=>p.id===id)).filter(Boolean).map(p=>{const m=byId(s,p.coverId||p.media[0]?.id);return `<article class="feature"><a class="feature-link" href="portfolio.html#${esc(p.slug)}">${m?frame(p,m):''}<div class="project-meta"><span>${esc(p.industry||s.categories.find(x=>p.categoryIds.includes(x.id))?.name||'')}</span><span>${esc(p.type)}</span></div><h3>${esc(p.title)}</h3></a></article>`;}).join('');}
function serviceIcon(r,s){return r.iconId?image(byId(s,r.iconId),'','48px'):icon(r.icon||'layers',32);}
export function serviceCard(r,s){return `<article class="service-detail" id="${esc(r.slug)}"><div class="svc-heading"><div class="svc-icon">${serviceIcon(r,s)}</div><h2>${esc(r.name)}</h2></div><div><p class="lede">${esc(r.detail||r.short)}</p>${image(byId(s,r.imageId))}<ul class="scope">${r.features.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><a class="button outline" href="contact.html?service=${encodeURIComponent(r.slug)}#enquiry">${esc(r.cta)}</a></div></article>`;}
const lines=text=>esc(text).replaceAll('\n','<br>');
export function renderPage(id,state,site=''){
 const s=visibleState(state),c=s.content,o=s.settings,$=load(templates[id]);
 $('body').attr('data-intro',String(o.introEnabled)).attr('data-motion',String(o.scrollEnabled));
 const phone='tel:+'+o.phone.replace(/\D/g,''),chat=wa.replace('919791005381',o.whatsapp.replace(/\D/g,''));
 $("a[href^='https://wa.me/']").attr('href',chat);
 $("a[href^='tel:']").attr('href',phone).text(o.phone);
 $("a[href^='mailto:']").attr('href','mailto:'+o.email).text(o.email);
 const canonical=site+(id==='index'?'/':'/'+id+'.html');
 $('title').text(c[id+'Title']+' | Vcretix Technology');
 $('meta[name=description]').attr('content',c[id+'Description']);$('meta[property="og:title"]').attr('content',c[id+'ShareTitle']);$('meta[property="og:description"]').attr('content',c[id+'ShareText']);
 const share=byId(s,c[id+'ShareImageId'])||byId(s,'brand-logo');if(share)$('meta[property="og:image"]').attr('content',site+asset(share));
 if(site)$('head').append(`<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">`);
 const org=JSON.parse($('script[type="application/ld+json"]').html());org.email=o.email;org.telephone=phone.slice(4);if(site){org.url=site;org.logo=site+'/assets/images/brand/vcretix.png';}
 $('script[type="application/ld+json"]').text(JSON.stringify(org).replaceAll('<','\\u003c'));
 if(id==='404')$('head').prepend('<base href="/">');
 $('.cta h2').html(lines(c.ctaHeading));$('.cta-body p').text(c.ctaText);
 $('.foot-grid>div:first-child p').text(c.footerDescription);$('.foot-grid>div:first-child h3').text(c.motto.replaceAll('\n',' '));
 $('.foot-grid>div:nth-child(3)').html('<h3>Capabilities</h3>'+s.services.map(x=>`<a href="services.html#${esc(x.slug)}">${esc(x.name)}</a>`).join(''));
 for(const social of o.socials)$('.foot-grid>div:last-child').append(`<a href="${esc(social.url)}" rel="noopener noreferrer" target="_blank">${esc(social.label)}</a>`);
 $('.foot-end>span').html('© <span data-year>'+new Date().getFullYear()+'</span> '+esc(c.copyright));
 if(id==='index'){
  const [first,...rest]=c.heroTitle.split('\n');$('.hero h1').html(esc(first)+(rest.length?'<br><em>'+lines(rest.join('\n'))+'</em>':''));
  $('.hero-copy p').text(c.heroText);$('.hero-copy .actions a').eq(0).text(c.heroPrimary);$('.hero-copy .actions a').eq(1).text(c.heroSecondary);
  $('.split.section h2').first().text(c.studioHeading);$('.split.section .lede').first().text(c.studioIntro);$('.split.section .lede + p').first().text(c.studioStory);
  $('.process li p').each((i,el)=>$(el).text(c.processDescriptions[i]));$('.feature-grid').html(featuredCards(s));if(!s.featured.length)$('.feature-grid').closest('section').remove();
  $('.cap-grid').html(s.services.filter(x=>x.home).map(x=>`<a class="cap-card" href="services.html#${esc(x.slug)}">${serviceIcon(x,s)}<h3>${esc(x.name)}</h3><p>${esc(x.short)}</p><span class="text-link">Explore service</span></a>`).join(''));
 }else if(id==='portfolio'){
  $('.case-list').html(s.projects.map(p=>caseCard(p,s)).join('')||'<p>New work will appear here when published.</p>');
  const filters=[...new Set(['All projects',...s.projects.map(p=>p.type),...s.projects.map(p=>p.industry).filter(Boolean),...s.categories.map(cat=>cat.name)])];
  $('.filters').html(filters.map((name,i)=>`<button type="button" data-filter="${esc(name)}" aria-pressed="${i===0}">${esc(['Client project','Demo project'].includes(name)?name+'s':name)}</button>`).join(''));
 }else if(id==='services')$('.catalog').html(s.services.map(x=>serviceCard(x,s)).join(''));
 else if(id==='about'){
  $('.about-head .page-head p').text(c.aboutStory);$('.split.section h2').html(lines(c.motto));$('.split.section .lede').text(c.philosophy);$('.split.section .lede + p').text(c.belief);$('.pair .statement').eq(0).text(c.mission);$('.pair .statement').eq(1).text(c.vision);
  for(const [i,k] of ['founder','cofounder'].entries()){const row=$('.founders article').eq(i);row.find('h3').text(c[k]);const photo=byId(s,c[k+'PhotoId']);if(photo)row.find('.initials').replaceWith('<div class="founder-photo">'+image(photo,c[k],'100px')+'</div>');else row.find('.initials').text(c[k].split(/\s+/).map(x=>x[0]).slice(0,2).join(''));}
  $('.values').html(c.values.map(x=>'<li>'+esc(x)+'</li>').join(''));
 }else if(id==='contact'){
  $('.page-head h1').text(c.contactHeading);$('.page-head p').text(c.contactText);$('.contact-aside p').text(c.contactInstructions);
  $('#service').html('<option value="">Select a service</option>'+s.services.map(x=>`<option data-service-id="${esc(x.slug)}" value="${esc(x.name)}">${esc(x.name)}</option>`).join('')+'<option>Other Requirements</option>');
 }
 return $.html();
}
