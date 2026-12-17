import { createHash } from 'node:crypto';

export const keyFor = url => createHash('sha256').update(url).digest('hex').slice(0,24);
export function imagePath(url, contentType = '') {
  const ext = new URL(url).pathname.match(/\.(jpe?g|png|webp|gif|avif|svg|bmp|tiff?)$/i)?.[1]?.toLowerCase()
    || ({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif','image/gif':'gif','image/svg+xml':'svg'}[contentType.split(';')[0]]) || 'img';
  return `images/${keyFor(url)}.${ext}`;
}
function plain($, node) {
  const copy = $(node).clone();
  copy.find('script,style,noscript').remove();
  copy.find('br').replaceWith('\n');
  copy.find('p,div,section,h1,h2,h3,h4,ul,ol,li,tr').each((_,e)=>{$(e).prepend('\n').append('\n');});
  copy.find('td,th').each((_,e)=>$(e).append('\t'));
  return copy.text().replace(/\u00a0/g,' ').split('\n').map(s=>s.replace(/[ \t]+/g,' ').trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
export function parseProduct($, url, downloadedImages = [], fetchedAt = new Date().toISOString()) {
  const name = $('h1.product_title').first().text().trim();
  if (!name) throw Error(`Missing product title ${url}`);
  const root = $('div[id^="product-"]').filter((_,e)=>/^product-\d+$/.test($(e).attr('id')||'')).first();
  const id = root.attr('id')?.replace('product-','') || $('.summary [name="add-to-cart"]').val() || '';
  if (!id) throw Error(`Missing product ID ${url}`);
  const amount = $('.summary .price ins .amount').first().text() || $('.summary .price .amount').first().text();
  const numeric = amount.replace(/[^\d,.]/g,'').replace(',','.');
  let description = plain($,$('#tab-description')).replace(/^Описание\s*\n/,'');
  const attributes = $('.woocommerce-product-attributes');
  if (attributes.length) description += '\n\nХарактеристики\n'+plain($,attributes);
  const meta = selector => $(selector).first().attr('content') || '';
  const fields = attr => Object.fromEntries($(`meta[${attr}]`).toArray().map(e=>[$(e).attr(attr),$(e).attr('content')||'']));
  const images = $('.woocommerce-product-gallery__image a').toArray().map(e=>{
    const sourceUrl = $(e).attr('href');
    const downloaded = downloadedImages.find(i=>i.url===sourceUrl);
    return {source_url:sourceUrl,local_path:downloaded?.error ? '' : imagePath(sourceUrl,downloaded?.contentType),alt:$(e).find('img').attr('alt')||'',error:downloaded?.error||''};
  }).filter((v,i,a)=>v.source_url && a.findIndex(x=>x.source_url===v.source_url)===i);
  return {
    id:String(id),name,url,slug:decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).at(-1)),
    categories:$('.product_meta .posted_in a').toArray().map(e=>({name:$(e).text().trim(),url:$(e).attr('href')})),
    price:numeric ? Number(numeric) : null,currency:$('.summary .price .woocommerce-Price-currencySymbol').length?'RUB':null,
    price_text:$('.summary .price').text().trim(),description,
    images,sku:$('.product_meta .sku').first().text().trim(),
    seo:{title:$('title').text().trim(),description:meta('meta[name="description"]'),keywords:meta('meta[name="keywords"]'),canonical:$('link[rel="canonical"]').attr('href')||'',robots:meta('meta[name="robots"]'),open_graph:Object.fromEntries(Object.entries(fields('property')).filter(([k])=>k.startsWith('og:'))),twitter:Object.fromEntries(Object.entries(fields('name')).filter(([k])=>k.startsWith('twitter:')))},
    fetched_at:fetchedAt
  };
}
