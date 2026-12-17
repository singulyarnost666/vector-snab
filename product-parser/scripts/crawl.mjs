import fs from 'node:fs/promises';
import path from 'node:path';
import Crawler from 'crawler';
import { keyFor, imagePath, parseProduct } from './product.mjs';

const base='https://taktichesky.ru';
const output=path.resolve('outputs/taktichesky');
const cache=path.resolve('.cache');
const limitArg=process.argv.indexOf('--limit');
const limit=limitArg>=0?Number(process.argv[limitArg+1]):Infinity;
const concurrency=6;
const htmlCrawler=new Crawler({timeout:45000,retries:0});
const binaryCrawler=new Crawler({timeout:45000,retries:0,jQuery:false,encoding:null});
let stopped=false;
process.on('SIGINT',()=>{stopped=true;console.log('Stopping after active requests...');});
process.on('SIGTERM',()=>{stopped=true;});
for(const directory of [cache+'/products',output+'/images'])await fs.mkdir(directory,{recursive:true});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const exists=async file=>{try{await fs.access(file);return true;}catch{return false;}};
const atomic=async(file,text)=>{await fs.writeFile(file+'.tmp',text);await fs.rename(file+'.tmp',file);};
const status={stage:'catalog',startedAt:new Date().toISOString(),catalogPages:0,discovered:0,products:0,resumed:0,imagesDownloaded:0,imageBytes:0,errors:[],stopped:false};
const progress=async()=>{
  status.updatedAt=new Date().toISOString();
  const space=await fs.statfs(output);status.freeBytes=Number(space.bavail)*Number(space.bsize);
  await atomic(cache+'/crawl-status.json',JSON.stringify(status,null,2));
};
const request=async(url,binary=false)=>{
  let last;
  for(let attempt=0;attempt<4;attempt++){
    try{
      const r=await (binary?binaryCrawler:htmlCrawler).send({url,headers:{'user-agent':'ProductCatalogImporter/1.0','accept':binary?'image/*':'text/html'}});
      if(r.statusCode!==200)throw Error('HTTP '+r.statusCode);
      if(binary){
        const type=r.headers['content-type']||'';
        if(!type.startsWith('image/'))throw Error('Unexpected image MIME '+type);
        if(!r.body?.length)throw Error('Empty image');
      }
      return r;
    }catch(e){last=e;if(attempt<3)await wait(1500*2**attempt);}
  }
  throw Error(`${url}: ${last}`);
};
const parallel=async(items,fn)=>{
  let next=0;
  await Promise.all(Array.from({length:Math.min(concurrency,items.length)},async()=>{
    while(next<items.length&&!stopped){const item=items[next++];await fn(item);await wait(200);}
  }));
};
let catalog={pages:{},urls:[]};
try{catalog=JSON.parse(await fs.readFile(cache+'/catalog.json','utf8'));}catch{}
const first=await request(base+'/shop/');
const $first=first.$;
const pageNumbers=$first('.woocommerce-pagination a').toArray().map(e=>Number(($first(e).attr('href')||'').match(/\/page\/(\d+)/)?.[1]||1));
const lastPage=Math.max(1,...pageNumbers);
const recordPage=($,url)=>{
  const urls=$('ul.products li.product a.woocommerce-LoopProduct-link').toArray().map(e=>$(e).attr('href')).filter(Boolean);
  if(!urls.length)throw Error('No products on catalog page '+url);
  catalog.pages[url]={count:urls.length,result_text:$('.woocommerce-result-count').text().trim(),urls};
};
recordPage($first,base+'/shop/');
const missing=Array.from({length:lastPage-1},(_,i)=>base+'/shop/page/'+(i+2)+'/').filter(url=>!catalog.pages[url]);
await parallel(missing,async url=>{
  try{const r=await request(url);recordPage(r.$,url);}catch(e){status.errors.push({kind:'catalog',url,error:String(e)});}
});
catalog.urls=[...new Set(Object.values(catalog.pages).flatMap(p=>p.urls))];
await atomic(cache+'/catalog.json',JSON.stringify(catalog));
status.catalogPages=Object.keys(catalog.pages).length;status.catalogExpectedPages=lastPage;status.discovered=catalog.urls.length;
const urls=catalog.urls.slice(0,limit);
status.total=urls.length;status.stage='products';
await progress();console.log(JSON.stringify({...status,errors:status.errors.length}));
const imageJobs=new Map();
const downloadImage=async url=>{
  if(imageJobs.has(url))return imageJobs.get(url);
  const job=(async()=>{
    const destination=path.join(output,imagePath(url));
    if(await exists(destination))return;
    const space=await fs.statfs(output);
    if(Number(space.bavail)*Number(space.bsize)<600*1024*1024){stopped=true;throw Error('Insufficient disk space: less than 600 MiB free');}
    const r=await request(url,true);
    await atomic(destination,r.body);
    status.imagesDownloaded++;status.imageBytes+=r.body.length;
  })();
  imageJobs.set(url,job);
  try{return await job;}catch(e){imageJobs.delete(url);throw e;}
};
await parallel(urls,async url=>{
  const destination=cache+'/products/'+keyFor(url)+'.json';
  try{
    let product;
    if(await exists(destination)){
      product=JSON.parse(await fs.readFile(destination,'utf8'));status.resumed++;
    }else{
      const r=await request(url);
      product=parseProduct(r.$,url,[],new Date().toISOString());
    }
    for(const image of product.images){
      try{await downloadImage(image.source_url);image.local_path=imagePath(image.source_url);image.error='';}
      catch(e){image.error=String(e);image.local_path='';status.errors.push({kind:'image',url:image.source_url,product_url:url,error:String(e)});}
    }
    await atomic(destination,JSON.stringify(product));status.products++;
    if(status.products%20===0){await progress();console.log(JSON.stringify({...status,errors:status.errors.length}));}
  }catch(e){status.errors.push({kind:'product',url,error:String(e)});}
});
status.stage=stopped?'stopped':'complete';status.stopped=stopped;status.finishedAt=new Date().toISOString();
await progress();console.log(JSON.stringify({...status,errors:status.errors.length}));
if(!stopped && status.products===catalog.urls.length){
  const {exportData}=await import('./export-data.mjs');
  await exportData();
}
if(status.errors.length||stopped)process.exitCode=1;
