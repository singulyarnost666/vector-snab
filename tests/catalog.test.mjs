import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {importedProducts as products} from '../catalog-data.js';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('merged catalog has unique IDs and provenance from both workbooks',()=>{
  const report=JSON.parse(fs.readFileSync(path.join(root,'catalog-drones-russia-import.json'),'utf8'));
  assert.equal(products.length,report.totalProducts);
  assert.equal(new Set(products.map(p=>p.id)).size,products.length);
  for(const p of products){
    assert.ok(p.id>8);
    assert.ok(p.name.trim());
    assert.ok(/^https:\/\/(?:taktichesky|drones-russia)\.ru\//.test(p.sourceUrl));
    assert.ok(p.sourceRow>=5);
    assert.ok(p.categories.length>0);
    assert.ok(p.price===null||p.price>0);
  }
});

test('every imported image is a local file included in the storefront',()=>{
  for(const p of products){
    assert.ok(p.images.length>0, p.name);
    assert.equal(p.image,p.images[0]);
    for(const image of p.images){
      assert.ok(image.startsWith('./assets/products/')||image==='./assets/product-placeholder.svg');
      assert.ok(fs.statSync(path.join(root,image)).size>0,image);
    }
  }
});

test('new import report reconciles additions, replacements and retained products',()=>{
 const report=JSON.parse(fs.readFileSync(path.join(root,'catalog-drones-russia-import.json'),'utf8'));
 assert.equal(products.length,report.importedSourceRecords+report.retainedLegacyRecords);
 assert.equal(report.replacedLegacyRecords,report.matches.length);
 assert.equal(report.retainedLegacyRecords+report.replacedLegacyRecords,300);
 assert.equal(report.missingImages.length,0);
 for(const match of report.matches){const p=products.find(p=>p.id===match.oldId);assert.ok(p);assert.equal(p.source,'drones_russia');assert.equal(p.sourceId,match.sourceId);}
});

test('products with unknown prices cannot create a zero-price order',async()=>{
  const unknown=products.find(p=>p.price===null);
  assert.ok(unknown);
  const storage=new Map([['droney-store',JSON.stringify({cart:{[unknown.id]:2}})]]);
  globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
  const store=await import('../store.js?unknown-prices');
  assert.deepEqual(store.state.cart,{});
  assert.equal(store.addCart(unknown.id),false);
  assert.equal(store.money(unknown.price),'Цена по запросу');
  assert.deepEqual(store.state.cart,{});
});
