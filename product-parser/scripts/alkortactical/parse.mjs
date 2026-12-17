import {load} from 'cheerio';
import {imagePath} from '../product.mjs';

export const base='https://alkortactical.ru';
export const absolute=value=>new URL(value,base+'/').href;
export function text(html='') {
  const $=load('<div id="content">'+html+'</div>');
  const root=$('#content');
  root.find('script,style,noscript').remove();
  root.find('br').replaceWith('\n');
  root.find('p,div,section,h1,h2,h3,h4,ul,ol,li,tr,dt,dd').each((_,e)=>{$(e).prepend('\n').append('\n');});
  root.find('td,th').each((_,e)=>$(e).append('\t'));
  return root.text().replace(/\u00a0/g,' ').split('\n').map(s=>s.replace(/[ \t]+/g,' ').trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
const clean=value=>String(value??'').trim();
const excluded=['Артикул','Производитель','Гарантия','Категория'];
export function parseProduct(raw,index,meta,context,$) {
  const cat=meta.cats.find(c=>c.id===raw.cat);
  if(!cat)throw Error('Unknown category '+raw.cat);
  const specs=Object.entries(raw.s||{}).filter(([,v])=>v&&v!=='—');
  let description=text(raw.desc||'');
  const descriptionSource=description?'Описание товара':'Автоматический текст сайта';
  if(!description){
    const type=clean(raw.type),brand=clean(raw.brand);
    const intro=type&&!raw.name.toLowerCase().includes(type.toLowerCase())
      ? `${raw.name} — ${type.toLowerCase()}${brand?` ${brand}`:''}.`
      : `${raw.name}${brand&&!raw.name.includes(brand)?` производства ${brand}`:''}.`;
    const parameters=specs.filter(([k])=>!excluded.includes(k)).slice(0,5).map(([k,v])=>`${k.toLowerCase()} — ${v}`);
    description=intro+(parameters.length?` Основные параметры по данным поставщика: ${parameters.join('; ')}.`:'')+'\n\nРазвёрнутое описание этой позиции готовится. Если нужных сведений нет в характеристиках — спросите специалиста, ответим с опорой на документацию производителя.';
  }
  const tabs=(raw.tabs||[]).filter(t=>t&&t.title&&t.body);
  for(const tab of tabs)description+='\n\n'+clean(tab.title)+'\n'+text(tab.body);
  const checks=context.checks[raw.cat]||[];
  const compatibility=checks.length?'Перед заказом сверьте с вашей конфигурацией:\n'+checks.map(t=>'• '+t).join('\n')+`\n\nЭто общий список для категории «${cat.name}», а не характеристики этой модели. Точные параметры — в разделе «Характеристики» и в документации производителя.`:'';
  const service=context.service;
  const delivery=`${service.pickup}${meta.contacts.address?` Адрес: ${meta.contacts.address}.`:''} ${service.delivery}\n\n${service.payment}`;
  const variants=(raw.vars?.items||[]);
  const imageUrls=[...new Set([...(raw.imgs||[]),...variants.flatMap(v=>v.imgs||[])].filter(Boolean).map(absolute))];
  const positivePrices=variants.map(v=>Number(v.price)).filter(v=>v>0);
  const price=positivePrices.length?Math.min(...positivePrices):Number(index.price)||null;
  const metaValue=selector=>$(selector).first().attr('content')||'';
  return {
    id:raw.id,name:raw.name,url:absolute(index.url),slug:decodeURIComponent(new URL(absolute(index.url)).pathname.split('/').filter(Boolean).at(-1)),
    category:cat.name,category_id:raw.cat,group:cat.group,category_url:absolute(`/${cat.section?cat.section+'/':''}${cat.id}/`),
    brand:raw.brand||'',sku:raw.art||index.art||'',price,price_max:positivePrices.length?Math.max(...positivePrices):price,
    currency:'RUB',old_price:index.oldPrice||null,price_svo:Number(raw.svo)||null,
    price_note:price?(new Set(positivePrices).size>1?'Цена от, зависит от варианта':''):'Цена по запросу',
    availability:index.stock?'В наличии':'Под заказ',description,description_source:descriptionSource,
    specifications:specs.map(([k,v])=>`${k}: ${v}`).join('\n'),compatibility,compatibility_source:checks.length?'Общий список для категории':'Раздел отсутствует на странице',
    delivery,delivery_source:'Общие условия магазина',delivery_faq:context.faq.map(([q,a])=>q+'\n'+a).join('\n\n'),
    kit:(raw.kit||[]).join('\n'),additional_tabs:tabs,
    images:imageUrls.map((url,i)=>({source_url:url,local_path:imagePath(url),alt:raw.alts?.[i]||(i?raw.name+' — фото '+(i+1):raw.name),error:''})),
    variants:variants.map(v=>({...v,url:absolute(index.url)+'#v='+encodeURIComponent(v.id),images:(v.imgs||[]).map(absolute)})),
    variant_axes:raw.vars?.axes||[],variant_names:raw.vars?.names||{},
    seo:{title:$('title').text().trim(),description:metaValue('meta[name="description"]'),keywords:metaValue('meta[name="keywords"]'),canonical:$('link[rel="canonical"]').attr('href')||'',robots:metaValue('meta[name="robots"]'),open_graph:Object.fromEntries($('meta[property^="og:"]').toArray().map(e=>[$(e).attr('property'),$(e).attr('content')||'']))},
    updated:raw.updated||'',fetched_at:new Date().toISOString(),source_data_url:absolute('/assets/data/cat/'+raw.cat+'.json')
  };
}
