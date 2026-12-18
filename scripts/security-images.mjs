import fs from 'node:fs/promises';
import {securityProducts} from '../security-products.js';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const modulePath='security-products.js';
let source=await fs.readFile(modulePath,'utf8');
const get=async url=>{
  const res=await fetch(url,{signal:AbortSignal.timeout(14000)});
  if(!res.ok)throw Error(res.status);
  return res;
};
async function save(p){
  if(p.image.startsWith('./assets/products/'))return;
  let url=p.image;
  if(p.securityGroup==='auto-barriers'){
    const html=await (await get(p.sourceUrl)).text();
    const og=html.match(/<meta[^>]+og:image["'][^>]*>/i)?.[0]?.match(/content=["']([^"']+)/i)?.[1];
    const photo=og||html.match(/<img[^>]+(?:alt|title)=["'][^"']*Лиана[^"']*["'][^>]*>/i)?.[0]?.match(/src=["']([^"']+)/i)?.[1];
    if(!photo)throw Error('Фото не найдено');
    const link=new URL(photo,p.sourceUrl);
    if(link.origin!==new URL(p.sourceUrl).origin||!link.pathname.startsWith('/upload/'))throw Error('Проверьте адрес фото');
    url=link.href;
  }
  const response=await get(url);
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[response.headers.get('content-type')?.split(';')[0]];
  const bytes=Buffer.from(await response.arrayBuffer());
  if(!ext||bytes.length<1000)throw Error('Некорректное фото');
  const target='./assets/products/'+p.id+'-cover.'+ext;
  await fs.writeFile(target,bytes);
  source=source.replace(JSON.stringify(p.image),JSON.stringify(target));
  console.log(target);
}
for(let i=0;i<securityProducts.length;i+=5){
  await Promise.all(securityProducts.slice(i,i+5).map(p=>save(p).catch(e=>{process.exitCode=1;console.error(p.id,e.message)})));
}
await fs.writeFile(modulePath,source);
