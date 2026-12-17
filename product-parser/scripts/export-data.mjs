import fs from 'node:fs/promises';
import path from 'node:path';
import {keyFor} from './product.mjs';

export const headers=['ID товара','Название','URL','Slug','Категории','Цена','Валюта','Описание','Изображения: оригиналы','Изображения: локальные файлы','Артикул / SKU','SEO Title','SEO Description','SEO Keywords','SEO-данные','Ошибки изображений'];

export async function exportData() {
  const out=path.resolve('outputs/taktichesky');
  const catalog=JSON.parse(await fs.readFile('.cache/catalog.json','utf8'));
  const products=[];
  const missing=[];
  for(const url of catalog.urls){
    try{products.push(JSON.parse(await fs.readFile('.cache/products/'+keyFor(url)+'.json','utf8')));}
    catch{missing.push(url);}
  }
  if(missing.length)throw Error(`Missing ${missing.length} products; collection incomplete`);
  const rows=products.map(p=>[p.id,p.name,p.url,p.slug,p.categories.map(c=>c.name).join('\n'),p.price,p.currency,p.description,p.images.map(i=>i.source_url).join('\n'),p.images.map(i=>i.local_path).join('\n'),p.sku,p.seo.title,p.seo.description,p.seo.keywords,JSON.stringify({canonical:p.seo.canonical,robots:p.seo.robots,open_graph:p.seo.open_graph,twitter:p.seo.twitter}),p.images.filter(i=>i.error).map(i=>`${i.source_url}: ${i.error}`).join('\n')]);
  const safe=value=>{
    let text=value==null?'':String(value);
    if(/^[=+@]/.test(text)||/^-[\d=]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  await fs.writeFile(out+'/products.json',JSON.stringify(products,null,2));
  await fs.writeFile(out+'/products.csv','\uFEFF'+[headers,...rows].map(row=>row.map(safe).join(';')).join('\r\n')+'\r\n');
  return {out,products,headers,rows};
}
