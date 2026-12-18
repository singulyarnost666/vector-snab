import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gzipSync} from 'node:zlib';
const compressedFiles=new Map();
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const publicFiles=['app.js','store.js','catalog-data.js','catalog-general.js','inventory.js','security-products.js','drone-arms.js','location.js','search.js','product-details.js','requests.js','style.css','mobile.js','mobile.css'];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.avif':'image/avif','.svg':'image/svg+xml'};
function version(){const hash=crypto.createHash('sha256');for(const file of ['index.html',...publicFiles]){const stat=fs.statSync(path.join(root,file));hash.update(`${file}:${stat.mtimeMs}:${stat.size}`);}for(const directory of ['assets','assets/hero','assets/products']){hash.update(String(fs.statSync(path.join(root,directory)).mtimeMs));for(const entry of fs.readdirSync(path.join(root,directory),{withFileTypes:true})){if(entry.isFile()){const stat=fs.statSync(path.join(root,directory,entry.name));hash.update(`${entry.name}:${stat.mtimeMs}:${stat.size}`);}}}return hash.digest('hex');}
let revision=version();setInterval(()=>{try{revision=version();}catch{}},1000).unref();
const reload=`<script>(()=>{let current=null;setInterval(async()=>{try{const response=await fetch('/__preview_version',{cache:'no-store'});if(!response.ok)return;const next=await response.text();if(current&&current!==next)location.reload();current=next;}catch{}},2500);})();</script>`;
http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
 let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);res.end();return;}
 if(pathname==='/__preview_version'){res.setHeader('Content-Type','text/plain');res.end(req.method==='HEAD'?'':revision);return;}
 const relative=pathname==='/'?'index.html':pathname.slice(1);
 const candidate=path.resolve(root,relative);const assets=path.join(root,'assets')+path.sep;
 const allowed=relative==='index.html'||publicFiles.includes(relative)||(candidate.startsWith(assets)&&Object.hasOwn(mime,path.extname(candidate)));
 if(!allowed||!candidate.startsWith(root+path.sep)){res.writeHead(404);res.end('Not found');return;}
 try{const real=fs.realpathSync(candidate);if(real!==candidate&&!real.startsWith(assets))throw new Error('Outside assets');let body=fs.readFileSync(real);if(relative==='index.html')body=body.toString().replace('</body>',reload+'</body>');res.setHeader('Content-Type',mime[path.extname(real)]||'application/octet-stream');if(/\bgzip\b/.test(' '+(req.headers['accept-encoding']||'').replaceAll(',',' '))&&['.html','.js','.css','.svg'].includes(path.extname(real))){const stamp=fs.statSync(real).mtimeMs;let cached=compressedFiles.get(real);if(!cached||cached.stamp!==stamp){cached={stamp,body:gzipSync(body)};compressedFiles.set(real,cached);}body=cached.body;res.setHeader('Content-Encoding','gzip');res.setHeader('Vary','Accept-Encoding');}res.setHeader('Content-Length',Buffer.byteLength(body));res.end(req.method==='HEAD'?'':body);}catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PREVIEW_PORT)||5174,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:'+(process.env.PREVIEW_PORT||5174)));
