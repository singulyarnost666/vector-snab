import fs from 'node:fs/promises';
import path from 'node:path';
import Crawler from 'crawler';
import {keyFor,imagePath} from '../product.mjs';
import {base,absolute,parseProduct} from './parse.mjs';

const cache=path.resolve('.cache/alkortactical');
const out=path.resolve('outputs/alkortactical');
for(const directory of [cache+'/products',cache+'/source',out+'/images'])await fs.mkdir(directory,{recursive:true});
const meta=JSON.parse(await fs.readFile(cache+'/source/meta.json','utf8'));
const context=JSON.parse(await fs.readFile(cache+'/source/browser-context.json','utf8'));
const atomic=async(file,data)=>{await fs.writeFile(file+'.tmp',data);await fs.rename(file+'.tmp',file);};
const exists=async file=>{try{await fs.access(file);return true;}catch{return false;}};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const html=new Crawler({timeout:30000,retries:0});
const binary=new Crawler({timeout:30000,retries:0,jQuery:false,encoding:null});
let stopped=false;
process.on('SIGINT',()=>{stopped=true;});process.on('SIGTERM',()=>{stopped=true;});
const status={stage:'categories',total:context.products.length,categories:0,products:0,resumed:0,imagesDownloaded:0,imageBytes:0,errors:[],startedAt:new Date().toISOString()};
const progress=async()=>{status.updatedAt=new Date().toISOString();await atomic(cache+'/status.json',JSON.stringify(status,null,2));console.log(JSON.stringify({...status,errors:status.errors.length}));};
async function request(url,isImage=false){
  let error;
  for(let attempt=0;attempt<4;attempt++){
    try{
      const r=await(isImage?binary:html).send({url,headers:{'user-agent':'ProductCatalogImporter/1.0','accept':isImage?'image/*':'*/*'}});
      if(r.statusCode!==200)throw Error('HTTP '+r.statusCode);
      if(isImage&&(!(r.headers['content-type']||'').startsWith('image/')||!r.body.length))throw Error('Invalid image response');
      return r;
    }catch(e){error=e;if([404,410].includes(e.response?.statusCode))break;if(attempt<3)await wait(1000*2**attempt);}
  }
  throw Error(url+': '+String(error));
}
async function parallel(items,fn,concurrency=6){
  let next=0;
  await Promise.all(Array.from({length:Math.min(concurrency,items.length)},async()=>{while(next<items.length&&!stopped){await fn(items[next++]);await wait(100);}}));
}
const rawById=new Map();
const catIds=[...new Set(context.products.map(p=>p.cat))];
await parallel(catIds,async cat=>{
  const file=cache+'/source/cat-'+cat+'.json';
  let data;
  if(await exists(file))data=JSON.parse(await fs.readFile(file,'utf8'));
  else{const r=await request(absolute('/assets/data/cat/'+cat+'.json'));data=JSON.parse(r.body);await atomic(file,JSON.stringify(data));}
  for(const p of data){if(rawById.has(p.id))throw Error('Duplicate raw product '+p.id);rawById.set(p.id,p);}
  status.categories++;
});
if(context.products.some(p=>!rawById.has(p.id)))throw Error('Catalog product missing from category data');
await atomic(cache+'/catalog.json',JSON.stringify(context.products));
status.stage='products';await progress();
const imageJobs=new Map();
async function downloadImage(url){
  if(imageJobs.has(url))return imageJobs.get(url);
  const job=(async()=>{
    const file=path.join(out,imagePath(url));
    if(await exists(file))return;
    const space=await fs.statfs(out);
    if(Number(space.bavail)*Number(space.bsize)<600*1024*1024){stopped=true;throw Error('Less than 600 MiB disk space available');}
    const r=await request(url,true);await atomic(file,r.body);status.imagesDownloaded++;status.imageBytes+=r.body.length;
  })();
  imageJobs.set(url,job);
  try{return await job;}catch(e){if(!String(e).includes('404'))imageJobs.delete(url);throw e;}
}
await parallel(context.products,async index=>{
  const file=cache+'/products/'+keyFor(index.id)+'.json';
  try{
    let p;
    if(await exists(file)){p=JSON.parse(await fs.readFile(file,'utf8'));status.resumed++;}
    else{
      const r=await request(absolute(index.url));
      const pageId=r.$('body').attr('data-product-id');
      if(pageId!==index.id)throw Error('Wrong page product ID: '+pageId+' expected '+index.id);
      p=parseProduct(rawById.get(index.id),index,meta,context,r.$);
    }
    for(const image of p.images){
      try{await downloadImage(image.source_url);image.local_path=imagePath(image.source_url);image.error='';}
      catch(e){image.local_path='';image.error=String(e);status.errors.push({kind:'image',id:p.id,url:image.source_url,error:String(e)});}
    }
    await atomic(file,JSON.stringify(p));status.products++;
    if(status.products%10===0)await progress();
  }catch(e){status.errors.push({kind:'product',id:index.id,error:String(e)});}
});
status.stage=stopped?'stopped':status.products===status.total?'complete':'incomplete';status.finishedAt=new Date().toISOString();await progress();
if(status.stage!=='complete'||status.errors.length)process.exitCode=1;
