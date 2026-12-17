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
    assert.equal(byId.get(p.id), p);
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
