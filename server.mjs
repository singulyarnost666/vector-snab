import { droneArms } from './drone-arms.js';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { securityProducts } from './security-products.js';
import { importedProducts } from './catalog-data.js';

const catalog = new Map([...importedProducts,...securityProducts,...droneArms].map(p=>[p.id,p]));
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.avif':'image/avif','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const port=Number(process.env.PORT)||5173;
const hosts=new Set(['localhost:'+port,'127.0.0.1:'+port]);

async function receive(req,res){
  const reply=(status,data={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
  const origin=req.headers.origin;
  if(!['http://'+req.headers.host,'http://localhost:5173','http://127.0.0.1:5173'].includes(origin))return reply(403);
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  res.setHeader('Access-Control-Allow-Methods','POST');
  if(req.method==='OPTIONS')return reply(204);
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return reply(403);
  let body='';
  req.setEncoding('utf8');
  for await(const part of req){body+=part;if(body.length>200000)return reply(413)}
  let data;
  try {data=JSON.parse(body)}catch{return reply(400)}
  if(!data||!Array.isArray(data.items)||!data.items.length||data.items.length>catalog.size||!/^[a-f0-9-]{36}$/.test(data.id))return reply(400);
  const order={id:data.id,createdAt:new Date().toISOString(),items:[],total:0};
  for(const key of ['name','contact','company','city','comment']){
    const value=data[key]??'';
    if(typeof value!=='string'||value.length>(key==='comment'?2000:160))return reply(400);
    order[key]=value.trim();
  }
  if(!order.name||!order.city||('company' in data&&!order.company)||!/^\d{10,15}$/.test(order.contact.replace(/\D/g,''))||!/^[+\d ()-]+$/.test(order.contact))return reply(400);
  const seen=new Set();
  for(const item of data.items){
    const p=catalog.get(item?.id);
    if(!p||seen.has(p.id)||!(p.price>0)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>99)return reply(400);
    seen.add(p.id);
    order.items.push({id:p.id,name:p.name,price:p.price,quantity:item.quantity});
    order.total+=p.price*item.quantity;
  }
  await fs.mkdir('.orders',{recursive:true,mode:0o700});
  const file=path.join('.orders',order.id);
  try{await fs.writeFile(file,JSON.stringify(order,null,2),{flag:'wx',mode:0o600})}
  catch(e){
    if(e.code!=='EEXIST')throw e;
    const saved=JSON.parse(await fs.readFile(file,'utf8'));
    if(JSON.stringify({...saved,createdAt:order.createdAt})!==JSON.stringify(order))return reply(409);
  }
  reply(201,{accepted:true,id:order.id});
}

http.createServer(async(req,res)=>{
  try{
    if(!hosts.has(req.headers.host)){res.writeHead(403);return res.end()}
    if(req.url==='/api/orders')return await receive(req,res);
    const file=path.normalize(decodeURIComponent(req.url.split('?')[0])).slice(1)||'index.html';
    if(!['GET','HEAD'].includes(req.method)||! /^(?:assets\/|(?:dist\/)?index\.html$|dist\/assets\/|[\w-]+\.(?:js|css)$)/.test(file)){
      res.writeHead(404);return res.end();
    }
    const data=await fs.readFile(file);
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    res.end(data);
  }catch(error){res.writeHead(error.code==='ENOENT'?404:500);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('vector-snab http://localhost:'+port));
