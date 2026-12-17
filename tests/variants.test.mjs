import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {importedProducts as products} from '../catalog-data.js';
import {productDetails,productGroup} from '../product-details.js';
const ids=new Set(products.map(p=>p.id));
test('all selectable configurations and comparison columns point to local products',()=>{
 let count=0;
 for(const p of products){for(const variant of p.variants||[]){assert.ok(ids.has(variant.id),p.name);assert.equal(variant.price,products.find(item=>item.id===variant.id).price,p.name+' variant price');count++;}for(const cell of p.kitComparison||[])assert.ok(ids.has(cell.variantId));}
 assert.ok(count>1000);
});
test('box contents and characteristics use the spreadsheet fields, not guessed prose',()=>{
 const p=products.find(p=>p.source==='drones_russia'&&p.box.length&&p.properties.length);
 assert.ok(p);const details=productDetails(p);assert.equal(details.contents.length,p.box.length);assert.equal(details.facts.length,new Set(p.properties.map(property=>property.name.toLowerCase().replace(/ё/g,'е'))).size);
 for(const cell of p.box){assert.ok(cell.name);if(cell.image)assert.ok(fs.existsSync(cell.image));}
});
test('same generation and variant match replaces old data while different models stay separate',()=>{
 assert.equal(products.find(p=>p.id===33730).sourceId,'2104');
 assert.equal(products.find(p=>p.id===34314).sourceId,'2107');
 assert.equal(products.find(p=>p.id===33983).sourceId,'1468');
 assert.ok(products.find(p=>p.id===2678).name.includes('Mavic Pro Alpine'));
 assert.ok(products.some(p=>p.name.includes('Mavic 3 Pro')&&p.source==='drones_russia'));
 assert.equal(productGroup(products.find(p=>p.source==='drones_russia'&&/^Квадрокоптер DJI.*Fly More Combo/.test(p.name))),'camera-drones');
});
test('native offers are independently purchasable IDs with distinct source URLs',()=>{
 const parent=products.find(p=>p.sourceId==='4009'&&p.source==='drones_russia');
 assert.ok(parent.variants.length>1);const items=parent.variants.map(v=>products.find(p=>p.id===v.id));
 assert.equal(new Set(items.map(p=>p.id)).size,items.length);assert.ok(items.some(p=>p.sourceUrl.includes('?oid=')));
});
