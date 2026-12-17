import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import Crawler from 'crawler';
import {load} from 'cheerio';

const base='https://drones-russia.ru';
const out='outputs/drones_russia';
const cache='.cache/drones-russia';
await fs.mkdir(out+'/images',{recursive:true});
await fs.mkdir(cache+'/pages',{recursive:true});
await fs.mkdir(cache+'/records',{recursive:true});
const clean=s=>(s||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
const url=s=>{if(!s)return '';try {const u=new URL(s,base);u.hash='';return /^https?:/.test(u.protocol)?u.href:'';}catch{return '';}};
const unique=xs=>[...new Set(xs.filter(Boolean))];
const imgurl=($,el)=>url($(el).attr('data-src')||$(el).attr('src'));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,20);
const price=s=>{const t=clean(s).replace(/[^\d.,]/g,'').replace(',','.');return t?Number(t):null;};
function text($,el){
 const c=$(el).clone();c.find('script,style,svg,.desc-open,.title-hidden').remove();
 c.find('br').replaceWith('\n');c.find('p,li,h1,h2,h3,h4,tr,div').each((i,e)=>$(e).append('\n'));
 return c.text().split('\n').map(clean).filter(Boolean).join('\n');
}
function parseJSON(s,fallback){try{return JSON.parse(s);}catch{return fallback;}}
export function extract(html,pageUrl){
 const $=load(html);const root=$('.catalog-detail').first();
 if(!root.length||!$('h1').length)return null;
 const data=parseJSON(root.find('.catalog-detail__buy-wrap[data-item]').first().attr('data-item'),{});
 const name=clean($('h1').first().text());
 const id=String(data.ID||root.find('.favorite-item [data-id]').first().attr('data-id')||'');
 if(!id)throw Error('No ID for '+pageUrl);
 const canonical=url($('link[rel=canonical]').attr('href'))||pageUrl;
 const buy=root.find('.catalog-detail__buy-block').first();
 const v=buy.find('meta[itemprop=price]').first().attr('content');
 const images=[];
 root.find('.detail-gallery-big__link[href]').each((i,e)=>{
  const u=url($(e).attr('href'));if(u&&/\.(?:png|jpe?g|webp|gif|avif)(?:\?|$)/i.test(u))images.push({source_url:u,alt:$(e).find('img').attr('alt')||name,role:'gallery'});
 });
 if(!images.length)root.find('.detail-gallery [itemprop=image]').each((i,e)=>{const u=url($(e).attr('href')||$(e).attr('src'));if(u)images.push({source_url:u,alt:name,role:'gallery'});});
 const properties=root.find('#char .properties-group__item').map((i,e)=>({name:clean($(e).find('.properties-group__name').text()),value:clean($(e).find('.properties-group__value').text())})).get();
 const kits=root.find('.catalog-detail__kit .kit-item').map((i,e)=>({url:url($(e).find('a[href]').first().attr('href')),name:clean($(e).find('.kit-item__title').text()),price:price($(e).find('.kit-item__price').text()),image_url:imgurl($,$(e).find('img').first()),order:i+1})).get();
 const box=root.find('.complect').first().find('.complect-item').map((i,e)=>({name:clean($(e).find('p.complect-title').text()),quantity_text:clean($(e).find('.complect-count').text()),image_url:imgurl($,$(e).find('img').first()),order:i+1})).get();
 const table=root.find('.comparison-table table').first();
 const compareNames=table.find('thead th').slice(2).map((i,e)=>clean($(e).text())).get();
 const comparePrices=table.find('.comparison-price td').slice(2).map((i,e)=>price($(e).text())).get();
 const comparison=table.find('.comparison-kit').map((i,e)=>({name:clean($(e).find('.comparison-kit__name').text()),image_url:imgurl($,$(e).find('img').first()),values:$(e).find('.comparison-kit__values').map((j,t)=>clean($(t).text())).get(),order:i+1})).get();
 const columns=compareNames.map((n,i)=>({name:n,price:comparePrices[i]??null,url:kits.find(k=>k.name===n)?.url||'',order:i+1}));
 const relations=[];
 root.find('.catalog-detail__accessories .accessories-column').each((i,col)=>{
  const label=clean($(col).find('.accessories-column__head').text());
  $(col).find('[data-item]').each((j,e)=>{const d=parseJSON($(e).attr('data-item'),{});if(d.ID)relations.push({type:label||'Аксессуары',target_id:String(d.ID),name:d.NAME,url:url(d.DETAIL_PAGE_URL),order:j+1});});
 });
 root.find('.recommendations [data-item]').each((i,e)=>{const d=parseJSON($(e).attr('data-item'),{});if(d.ID)relations.push({type:'Вам может понравиться',target_id:String(d.ID),name:d.NAME,url:url(d.DETAIL_PAGE_URL),order:i+1});});
 const offers=unique(root.find('template.offers-template-json').map((i,e)=>$(e).html()).get()).flatMap(s=>parseJSON(s,[]));
 const desc=root.find('#desc [itemprop=description]').first();
 const descHtml=desc.length?desc.html()||'':'';
 const media=root.find('.detail-gallery video source,.detail-gallery iframe,.detail-gallery a[href]').map((i,e)=>{const u=url($(e).attr('data-src')||$(e).attr('src')||$(e).attr('href'));return u&&!/\.(webp|jpe?g|png)(\?|$)/i.test(u)?u:null;}).get();
 const categories=$('.breadcrumbs__item a').map((i,e)=>({name:clean($(e).text()),url:url($(e).attr('href'))})).get().filter(c=>c.name&&c.url!==base+'/'&&c.url!==base+'/catalog/');
 const files=root.find('a[href]').map((i,e)=>{const u=url($(e).attr('href'));return /\.(pdf|docx?|xlsx?|zip)(\?|$)/i.test(u)?{url:u,name:clean($(e).text())}:null;}).get();
 const dedupImages=[...new Map(images.map(im=>[im.source_url,im])).values()];
 const descriptionImages=desc.find('img').map((i,e)=>({source_url:imgurl($,e),alt:$(e).attr('alt')||'',role:'description'})).get().filter(im=>im.source_url);
 for(const im of descriptionImages)if(!dedupImages.some(a=>a.source_url===im.source_url))dedupImages.push(im);
 return {id,name,offer_name:data.NAME||'',offer_url:url(data.DETAIL_PAGE_URL),url:canonical,requested_url:pageUrl,slug:new URL(canonical).pathname.split('/').filter(Boolean).at(-1),categories,sku:clean(root.find('.catalog-detail__mini-info .article .val').first().text()),price:v!==undefined?Number(v):null,currency:buy.find('meta[itemprop=priceCurrency]').first().attr('content')||'',old_price:price(buy.find('.price__old-val').first().text()),availability:buy.find('[itemprop=availability]').first().attr('href')||'',preview:text($,root.find('.catalog-detail__preview').first()),description:text($,desc),description_html:descHtml,characteristics:properties.map(p=>p.name+': '+p.value).join('\n'),properties,box,kit_variants:kits,comparison_columns:columns,comparison,relations:[...new Map(relations.map(r=>[r.type+'|'+r.url,r])).values()],offers,delivery:text($,root.find('.catalog-detail__delivery').first()),images:dedupImages,media:unique(media),files,seo:{title:clean($('title').text()),description:$('meta[name=description]').attr('content')||'',keywords:$('meta[name=keywords]').attr('content')||'',canonical,og_image:url($('meta[property="og:image"]').attr('content'))},fetched_at:new Date().toISOString()};
}

if(path.resolve(process.argv[1]||'')===path.resolve('scripts/drones-russia.mjs')){
if(process.argv.includes('--sample')){
 for(const file of ['sample','mavic']){const p=extract(await fs.readFile(cache+'/'+file+'.html','utf8'),file==='sample'?base+'/catalog/detectors/portativnyy-vsenapravlennyy-detektor-bpla-bulatv4/':base+'/catalog/dji-mavic/dji-mavic-4-pro-dji-rc-2/');await fs.writeFile(cache+'/'+file+'.json',JSON.stringify(p,null,2));console.log(file,p.id,p.name,p.price,p.images.length,p.box.length,p.kit_variants.length,p.comparison.length,p.relations.length,p.characteristics.length);}
 process.exit();
}

const sitemap=await fs.readFile(cache+'/sitemap-products.xml','utf8');
const allUrls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
const seeds=allUrls.filter(u=>new URL(u).pathname.split('/').filter(Boolean).length===3);
const completed=new Map();const seen=new Set();const errors=[];const nonproducts=[];
for(const f of await fs.readdir(cache+'/records'))if(f.endsWith('.json')){const p=JSON.parse(await fs.readFile(cache+'/records/'+f,'utf8'));completed.set(p.requested_url,p);}
let processed=0;let added=0;const start=Date.now();
const crawler=new Crawler({maxConnections:1,rateLimit:300,retries:3,retryInterval:3000,timeout:45000,headers:{'User-Agent':'Mozilla/5.0 (compatible; ProductCatalogExport/1.0)'},callback:async(error,res,done)=>{
 const pageUrl=res?.options?.url?.toString();
 try{
  if(error)errors.push({url:pageUrl,error:error.message});
  else if(res.statusCode!==200)errors.push({url:pageUrl,status:res.statusCode});
  else{
   const html=String(res.body);const p=extract(html,pageUrl);
   if(p){await fs.writeFile(cache+'/records/'+hash(pageUrl)+'.json',JSON.stringify(p));completed.set(pageUrl,p);for(const k of p.kit_variants)enqueue(k.url);for(const c of p.comparison_columns)enqueue(c.url);for(const r of p.relations)enqueue(r.url);}
   else nonproducts.push(pageUrl);
  }
 }catch(e){errors.push({url:pageUrl,error:e.stack});}
 finally{processed++;if(processed%50===0)console.log(JSON.stringify({processed,queued:seen.size,products:completed.size,errors:errors.length,minutes:((Date.now()-start)/60000).toFixed(1)}));done();}
}});
function enqueue(u){if(!u||!u.startsWith(base+'/catalog/')||seen.has(u))return;seen.add(u);if(completed.has(u))return;crawler.add(u);added++;}
for(const u of seeds)enqueue(u);
for(const p of completed.values()){for(const k of p.kit_variants)enqueue(k.url);for(const r of p.relations)enqueue(r.url);}
if(added)await new Promise(resolve=>crawler.on('drain',resolve));
const products=[...new Map([...completed.values()].map(p=>[p.id,p])).values()].sort((a,b)=>a.url.localeCompare(b.url));
await fs.writeFile(out+'/products.json',JSON.stringify(products,null,2));
await fs.writeFile(out+'/crawl-report.json',JSON.stringify({seed_count:seeds.length,discovered_count:seen.size,product_count:products.length,errors,nonproducts,ended_at:new Date().toISOString()},null,2));
console.log('PAGES COMPLETE',products.length,errors.length);

const imageJobs=new Map();
for(const p of products){
 for(const im of p.images){im.local_path=out+'/images/'+hash(im.source_url)+(path.extname(new URL(im.source_url).pathname)||'.img');imageJobs.set(im.source_url,im.local_path);}
 for(const im of [...p.box,...p.kit_variants,...p.comparison])if(im.image_url){im.image_local_path=out+'/images/'+hash(im.image_url)+(path.extname(new URL(im.image_url).pathname)||'.img');imageJobs.set(im.image_url,im.image_local_path);}
}
const imageErrors=[];let imageDone=0;
const images=new Crawler({maxConnections:3,encoding:null,jQuery:false,retries:2,retryInterval:1500,timeout:40000,callback:async(e,r,done)=>{
 const u=r?.options?.url?.toString();try{if(e||r.statusCode!==200||!r.headers['content-type']?.startsWith('image/'))imageErrors.push({url:u,error:e?.message||('HTTP '+r.statusCode+' '+r.headers['content-type'])});else await fs.writeFile(imageJobs.get(u),r.body);}catch(err){imageErrors.push({url:u,error:err.message});}finally{imageDone++;if(imageDone%250===0)console.log('IMAGES',imageDone,'/',imageJobs.size,'errors',imageErrors.length);done();}
}});
let pending=0;for(const [u,file] of imageJobs){try{if((await fs.stat(file)).size>0)continue;}catch{}images.add(u);pending++;}
if(pending)await new Promise(resolve=>images.on('drain',resolve));
for(const p of products)for(const im of p.images){const err=imageErrors.find(e=>e.url===im.source_url);im.error=err?.error||'';if(err)im.local_path='';}
await fs.writeFile(out+'/products.json',JSON.stringify(products,null,2));
await fs.writeFile(out+'/image-report.json',JSON.stringify({unique_image_urls:imageJobs.size,downloaded:imageJobs.size-imageErrors.length,errors:imageErrors},null,2));
console.log('COMPLETE',products.length,'products',imageJobs.size-imageErrors.length,'images',imageErrors.length,'image errors');
}
