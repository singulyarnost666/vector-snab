import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import Crawler from 'crawler';
import {load} from 'cheerio';
import {extract} from './drones-russia.mjs';
const out='outputs/drones_russia';
const products=JSON.parse(await fs.readFile(out+'/products.json','utf8'));
const parents=products.filter(p=>p.offers.some(o=>String(o.ID)!==p.id));
const jobs=parents.flatMap(p=>p.offers.map((o,i)=>({parent:p,id:String(o.ID),order:i+1,url:p.url+'?oid='+o.ID,tree:o.TREE,can_buy:o.CAN_BUY})));
const offers=[];const errors=[];
const c=new Crawler({maxConnections:1,rateLimit:300,retries:3,timeout:30000,callback:async(e,r,done)=>{
 const job=r?.options?.userParams;
 try{
  if(e)throw e;let p=extract(String(r.body),job.url);await fs.writeFile('.cache/drones-russia/offer-'+job.id+'.html',String(r.body));if(!p)throw Error('No product HTML');
  let note='';let linkedId='';
  if(p.id!==job.id){
   if(p.url!==job.parent.url&&products.some(t=>t.id===p.id)){
    linkedId=p.id;note='Публичная ссылка oid переадресует на отдельную карточку '+p.id+'. Параметры взяты из этой карточки.';p.id=job.id;
   }else{
    const $=load(String(r.body));const item=$('[itemtype="http://schema.org/Offer"]').filter((i,e)=>$(e).find('a[itemprop=url]').attr('href')?.endsWith('?oid='+job.id)).first();
    const val=item.find('meta[itemprop=price]').attr('content');note='Выбор oid не изменил HTML страницы. Извлечены ID и цена из разметки Offer; название, описание и изображения этого предложения не определены.';
    p={...p,id:job.id,name:'',offer_name:'',offer_url:job.url,sku:'',price:val?Number(val):null,currency:item.find('meta[itemprop=priceCurrency]').attr('content')||'',images:[],description:'',description_html:'',characteristics:'',properties:[],box:[]};
   }
  }
  offers.push({...p,parent_id:job.parent.id,parent_url:job.parent.url,order:job.order,tree:job.tree,can_buy:job.can_buy,source_note:note,linked_product_id:linkedId});console.log('OFFER',job.id,p.offer_name,p.price,p.images.length,note);
 }catch(err){errors.push({url:job?.url,error:err.message});}finally{done();}
}});
for(const job of jobs)c.add({url:job.url,userParams:job});
if(jobs.length)await new Promise(resolve=>c.on('drain',resolve));
if(errors.length){await fs.writeFile(out+'/native-errors.json',JSON.stringify(errors,null,2));throw Error('Native offer failures '+JSON.stringify(errors));}
offers.sort((a,b)=>a.parent_id.localeCompare(b.parent_id)||a.order-b.order);
for(const p of parents)p.native_offers=offers.filter(o=>o.parent_id===p.id);
const imageJobs=new Map();const previous=JSON.parse(await fs.readFile(out+'/image-report.json','utf8'));
for(const o of offers)for(const im of o.images){const name=crypto.createHash('sha256').update(im.source_url).digest('hex').slice(0,20)+(path.extname(new URL(im.source_url).pathname)||'.img');im.local_path=out+'/images/'+name;imageJobs.set(im.source_url,im.local_path);}
for(const e of previous.errors){const name=crypto.createHash('sha256').update(e.url).digest('hex').slice(0,20)+(path.extname(new URL(e.url).pathname)||'.img');imageJobs.set(e.url,out+'/images/'+name);}
const imageErrors=[];const d=new Crawler({maxConnections:2,jQuery:false,encoding:null,retries:3,timeout:40000,callback:async(e,r,done)=>{const u=r?.options?.url?.toString();try{if(e||r.statusCode!==200||!r.headers['content-type']?.startsWith('image/'))throw Error(e?.message||('HTTP '+r.statusCode));await fs.writeFile(imageJobs.get(u),r.body);}catch(err){imageErrors.push({url:u,error:err.message});}finally{done();}}});
let n=0;for(const [url,file] of imageJobs){try{if((await fs.stat(file)).size>0)continue;}catch{}d.add(url);n++;}
if(n)await new Promise(resolve=>d.on('drain',resolve));
const allJobs=new Map(imageJobs);
for(const p of products){for(const im of p.images){const file=out+'/images/'+crypto.createHash('sha256').update(im.source_url).digest('hex').slice(0,20)+(path.extname(new URL(im.source_url).pathname)||'.img');allJobs.set(im.source_url,file);try{const st=await fs.stat(file);if(st.size){im.local_path=file;im.error='';}}catch{}}
 for(const im of [...p.box,...p.kit_variants,...p.comparison])if(im.image_url&&!im.image_url.endsWith('/undefined'))allJobs.set(im.image_url,out+'/images/'+crypto.createHash('sha256').update(im.image_url).digest('hex').slice(0,20)+(path.extname(new URL(im.image_url).pathname)||'.img'));
}
const missing=[];for(const [url,file] of allJobs){try{if((await fs.stat(file)).size>0)continue;}catch{}missing.push({url,error:imageErrors.find(e=>e.url===url)?.error||'Downloaded file missing'});}
await fs.writeFile(out+'/products.json',JSON.stringify(products,null,2));
await fs.writeFile(out+'/native-offers.json',JSON.stringify(offers,null,2));
await fs.writeFile(out+'/image-report.json',JSON.stringify({unique_image_urls:allJobs.size,downloaded:allJobs.size-missing.length,errors:missing},null,2));
console.log('NATIVE COMPLETE',offers.length,'offers','images',allJobs.size-missing.length,'missing',missing.length);
