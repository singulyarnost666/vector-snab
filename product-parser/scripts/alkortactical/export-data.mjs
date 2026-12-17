import fs from 'node:fs/promises';
import path from 'node:path';
import {keyFor} from '../product.mjs';
import {absolute} from './parse.mjs';

const cache=path.resolve('.cache/alkortactical');
export const output=path.resolve('outputs/alkortactical');
const originalImages=p=>p.images.map(i=>i.source_url).join('\n');
const localImages=p=>p.images.map(i=>i.local_path).join('\n');
const writeCsv=async(name,headers,rows)=>{
  const cell=value=>{let s=value==null?'':String(value);if(/^[=+@]/.test(s)||/^-[\d=]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  await fs.writeFile(output+'/'+name+'.csv','\uFEFF'+[headers,...rows].map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n');
};
export async function exportData(){
  const catalog=JSON.parse(await fs.readFile(cache+'/catalog.json','utf8'));
  const context=JSON.parse(await fs.readFile(cache+'/source/browser-context.json','utf8'));
  const products=[];
  for(const p of catalog)products.push(JSON.parse(await fs.readFile(cache+'/products/'+keyFor(p.id)+'.json','utf8')));
  const headers=['ID товара','Название','URL','Slug','Раздел','Категория','Бренд','Артикул / SKU','Цена','Примечание к цене','Цена до скидки','Цена для СВОих','Валюта','Наличие','Описание','Тип описания','Характеристики','Совместимость и ограничения','Тип совместимости','Доставка и оплата','Доставка: вопросы и ответы','Комплектация','Изображения: оригиналы','Изображения: локальные файлы','SEO Title','SEO Description','SEO Keywords','SEO-данные','Обновлено на сайте','Ошибки изображений'];
  const rows=products.map(p=>[p.id,p.name,p.url,p.slug,p.group,p.category,p.brand,p.sku,p.price,p.price_note,p.old_price,p.price_svo,p.currency,p.availability,p.description,p.description_source,p.specifications,p.compatibility,p.compatibility_source,p.delivery,p.delivery_faq,p.kit,originalImages(p),localImages(p),p.seo.title,p.seo.description,p.seo.keywords,JSON.stringify({canonical:p.seo.canonical,robots:p.seo.robots,open_graph:p.seo.open_graph,category_url:p.category_url,source_data_url:p.source_data_url}),p.updated,p.images.filter(i=>i.error).map(i=>`${i.source_url}: ${i.error}`).join('\n')]);
  const variantHeaders=['ID товара','Товар','ID варианта','Название варианта','URL варианта','Артикул / SKU','Цена','Цена для СВОих','Валюта','Наличие','Цвет','Размер','Параметры варианта','Изображения: оригиналы','Изображения: локальные файлы'];
  const variantRows=[];
  for(const p of products)for(const v of p.variants){
    variantRows.push([p.id,p.name,v.id,v.label||[v.color,v.size].filter(Boolean).join(' / '),v.url,v.art||'',Number(v.price)||null,Number(v.svo)||null,'RUB',v.stock?'В наличии':'Под заказ',v.color||'',v.size||'',JSON.stringify(Object.fromEntries(Object.entries(v).filter(([k])=>!['imgs','images','url'].includes(k)))),v.images.join('\n'),v.images.map(url=>p.images.find(i=>i.source_url===url)?.local_path||'').join('\n')]);
  }
  const salesHeaders=['ID предложения','Номер в прайсе','Название','Раздел','Цена: безналичный расчёт','Цена для СВОих','Валюта','URL предложения','Ссылка на карточку товара','Дата прайса'];
  const salesRows=context.sales.map(s=>[s.id,s.number,s.name,s.section,s.cashless||null,s.svo||null,'RUB',absolute('/sales/?item='+s.id),s.productHref?absolute(s.productHref):'',context.salesDate]);
  const sheets=[{name:'Товары',headers,rows,numeric:[8,10,11],text:[0,7],preview:'A1:I8'},
    {name:'Варианты',headers:variantHeaders,rows:variantRows,numeric:[6,7],text:[0,2,5],preview:'A1:H8'},
    {name:'Распродажа',headers:salesHeaders,rows:salesRows,numeric:[1,4,5],text:[0],preview:'A1:G8'}];
  for(const sheet of sheets)for(let r=0;r<sheet.rows.length;r++)for(let c=0;c<sheet.headers.length;c++)if(typeof sheet.rows[r][c]==='string'&&sheet.rows[r][c].length>32767)throw Error(`Excel text limit exceeded: ${sheet.name}, row ${r}, ${sheet.headers[c]}`);
  await fs.writeFile(output+'/products.json',JSON.stringify(products,null,2));
  await fs.writeFile(output+'/sales.json',JSON.stringify(context.sales,null,2));
  await writeCsv('products',headers,rows);await writeCsv('variants',variantHeaders,variantRows);await writeCsv('sales',salesHeaders,salesRows);
  return {products,sheets};
}
