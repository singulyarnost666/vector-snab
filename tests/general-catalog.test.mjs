import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { importedProducts } from '../catalog-data.js';
import { generalProducts } from '../catalog-general.js';
import { products, money, addCart } from '../store.js';
import { searchProducts } from '../search.js';
import { productDetails, matchesProductGroup } from '../product-details.js';

const report = JSON.parse(fs.readFileSync(new URL('../catalog-general-import.json', import.meta.url)));
const byId = new Map(products.map(p => [p.id, p]));
const bySku = new Map(generalProducts.map(p => [p.sku, p]));

test('every workbook SKU is added, matched to a visible item, or merged once', () => {
  assert.equal(report.rows, report.added + report.matched + report.duplicates.length);
  assert.equal(report.matched, report.matches.length);
  assert.equal(report.added, generalProducts.length);
  assert.equal(bySku.size, generalProducts.length);
  assert.equal(new Set([...bySku.keys(), ...report.matches.map(m => m.sku),
    ...report.duplicates.map(d => d.sku)]).size, report.rows);
  const items = [...importedProducts, ...generalProducts];
  assert.equal(new Set(items.map(p => p.id)).size, items.length);
  for (const match of report.matches) {
    assert.equal(byId.get(match.siteId)?.name, match.siteName);
    assert.ok(!bySku.has(match.sku));
  }
  for (const {sku, keptSku} of report.duplicates) {
    assert.equal(searchProducts(products, sku)[0], bySku.get(keptSku));
  }
});

test('new products have local galleries, prices and working category filters', () => {
  const images = new Set();
  assert.equal(generalProducts.filter(p => p.price > 0).length, report.priced);
  for (const p of generalProducts) {
    const visible = byId.get(p.id);
    assert.equal(visible.sku, p.sku);
    assert.equal(visible.name, p.name);
    assert.ok(p.images.every(image => visible.images.includes(image)));
    if (!visible.securityGroup) assert.equal(visible, p);
    assert.ok(p.name && p.sku && p.category && p.sourceRow >= 4);
    assert.ok(p.price === null || p.price > 0);
    assert.ok(matchesProductGroup(p, p.category));
    assert.ok(p.images.length && p.image === p.images[0]);
    assert.equal(new Set(p.images).size, p.images.length);
    for (const image of p.images) images.add(image);
  }
  assert.equal(images.size, report.images);
  for (const image of images) {
    assert.match(image, /^\.\/assets\/products\/detsys\/[a-f0-9]+\.(webp|gif)$/);
    assert.ok(fs.statSync(new URL('../' + image, import.meta.url)).size > 0);
  }
  const unknown = generalProducts.find(p => p.price === null);
  assert.equal(money(unknown.price), 'Цена по запросу');
  assert.equal(addCart(unknown.id), false);
});

test('the storefront reads the XLSX specifications and kit without replacing existing models', () => {
  const item = bySku.get('00331');
  assert.equal(searchProducts(products, item.sku)[0], item);
  assert.equal(item.price, 182000);
  assert.equal(productDetails(item).facts[0].value, item.properties[0].value);
  assert.equal(productDetails(item).contents.length, item.box.length);
  assert.equal(bySku.has('10573'), false);
  assert.equal(byId.get(1004233).source, 'drones_russia');
  assert.ok(bySku.has('10572')); // Standard kit differs from the Fly More Combo.
});

test('integration keeps the original 5370 IDs and adds only a shield and four arms', () => {
  const newIds = [4000330, 3014531, 3014532, 3014533, 3014534];
  const original = new Set([...importedProducts, ...generalProducts].map(p => p.id));
  assert.equal(products.filter(p => original.has(p.id)).length, 5370);
  assert.deepEqual(products.filter(p => !original.has(p.id)).map(p => p.id).sort(), newIds.sort());
  assert.equal(products.length, byId.size);
  assert.match(byId.get(2000330).name, /Импульс-7В SSD/);
  assert.equal(byId.get(2000330).price, 75880);
  assert.match(byId.get(4000330).name, /Пионер/);
  assert.equal(byId.get(4000330).price, 15200);
});

test('both inventories contribute photos and specifications without duplicate product cards', async () => {
  const { securityProducts } = await import('../security-products.js');
  const matched = products.filter(p => p.securitySourceUrl);
  assert.equal(matched.length, 14);
  for (const p of matched) {
    const source = securityProducts.find(s => s.sourceUrl === p.securitySourceUrl);
    const base = bySku.get(p.sku);
    assert.equal(p.price, source.price);
    assert.ok(source.images.every(file => (p.zoomImages || p.images).includes(file)));
    assert.ok(base.images.every(file => p.images.includes(file)));
    assert.equal(new Set(p.images).size, p.images.length);
    assert.deepEqual(p.box, base.box);
    assert.ok(base.properties.every(prop => p.properties.some(v => v.value === prop.value)));
    assert.ok(productDetails(p).facts.length >= base.properties.length);
    assert.equal(products.filter(item => item.sourceUrl === p.sourceUrl).length, 1);
    for (const image of [...p.images, ...(p.zoomImages || [])]) {
      assert.ok(fs.statSync(new URL('../' + image, import.meta.url)).size > 0);
    }
  }
  assert.equal(byId.get(2033302).zoomImages.length, 7);
  assert.equal(byId.get(2033302).price, 12900);
  assert.deepEqual(searchProducts(products,'Лиана 6000').map(p => p.id).sort(), [2001701,2002014]);
  assert.equal(byId.get(2002014).price, 56000);
  const facts = productDetails(byId.get(2001701)).facts;
  assert.ok(facts.some(f => f.label === 'Вес (общая таблица)' && f.value === '30 кг'));
  assert.ok(facts.some(f => f.label === 'Масса (каталог ЧОП)' && f.value === 'около 22 кг'));
});

test('legacy CHOP bookmarks resolve without hijacking current catalog links', async()=>{
  const {productHash,resolveProductHash}=await import('../inventory.js');
  const pairs=[[2000330,4000330],[2000537,2001701],
    ...[2000751,2000752,2000747,2000754,2000748,2000749,2000753,2000755,2001921,2000750,2001744,2001917]
      .map((id,i)=>[2001001+i,id])];
  for(const [old,id] of pairs){
    assert.equal(resolveProductHash('#product/'+old), '#product/'+id);
    assert.ok(products.find(p=>p.id===id)?.securityGroup);
  }
  assert.equal(resolveProductHash('#product/2000330?ref=test'),'#product/4000330?ref=test');
  assert.equal(resolveProductHash('#catalog?category=chop'),'#catalog?category=chop');
  for(const {id} of products){
    const hash=productHash(id);
    assert.equal(resolveProductHash(hash),hash);
    assert.equal(Number(hash.split('/')[1]),id);
  }
});
