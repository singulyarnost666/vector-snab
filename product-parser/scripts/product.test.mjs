import test from 'node:test';
import assert from 'node:assert/strict';
import Crawler from 'crawler';
import {parseProduct,imagePath} from './product.mjs';

const parse=html=>new Promise((resolve,reject)=>{
  new Crawler({callback:(error,response,done)=>{
    try {if(error)throw error;resolve(parseProduct(response.$,'https://taktichesky.ru/product/test/'));}
    catch(e){reject(e);}finally{done();}
  }}).add({html});
});
const card=body=>`<html><head><title>Карточка</title><meta name="description" content="Описание для поиска"></head><body><div id="product-123"><div class="summary"><h1 class="product_title">Тестовый товар</h1>${body}</div></div></body></html>`;

test('distinguishes a published zero price from a missing price',async()=>{
  const zero=await parse(card('<p class="price"><span class="amount">0 <span class="woocommerce-Price-currencySymbol">₽</span></span></p>'));
  const missing=await parse(card(''));
  assert.equal(zero.price,0);assert.equal(zero.currency,'RUB');
  assert.equal(missing.price,null);assert.equal(missing.currency,null);
});
test('keeps description and tabular specifications in one text field',async()=>{
  const product=await parse(card('<div id="tab-description"><h2>Описание</h2><p>Первый абзац.</p><p>Второй абзац.<br>Ещё строка.</p><script>hidden</script></div><table class="woocommerce-product-attributes"><tr><th>Вес</th><td>2,5 кг</td></tr></table>'));
  assert.match(product.description,/Первый абзац\.\n\nВторой абзац\./);
  assert.match(product.description,/Вес 2,5 кг/);
  assert.doesNotMatch(product.description,/hidden/);
  assert.equal(product.seo.description,'Описание для поиска');
});
test('preserves SKU and original image URL instead of thumbnail',async()=>{
  const url='https://taktichesky.ru/wp-content/uploads/original.jpg';
  const product=await parse(card(`<div class="product_meta"><span class="sku">00017</span></div><div class="woocommerce-product-gallery__image"><a href="${url}"><img src="thumb-300x300.jpg" alt="Фото"></a></div>`));
  assert.equal(product.sku,'00017');assert.equal(product.images[0].source_url,url);
  assert.equal(product.images[0].local_path,imagePath(url));
  assert.equal(product.id,'123');assert.equal(product.slug,'test');
});
