import test from 'node:test';
import assert from 'node:assert/strict';
import {importedProducts as products} from '../catalog-data.js';
import {productGroup,productDetails,matchesProductGroup,compatibleProducts,availableBundles} from '../product-details.js';
const product=id=>products.find(p=>p.id===id);
test('drone and battery are classified by the actual product, not broad source categories',()=>{
 assert.equal(productGroup(product(2678)),'camera-drones');assert.equal(productGroup(product(10712)),'batteries');
 assert.equal(matchesProductGroup(product(10712),'drones'),false);assert.equal(matchesProductGroup(product(10712),'accessories'),true);
});
test('drone specifications retain source snippets and do not invent missing fields',()=>{
 const facts=productDetails(product(2678)).facts;
 assert.equal(facts.find(f=>f.key==='weight').value,'734 г');assert.equal(facts.find(f=>f.key==='flight').value,'27 мин');
 assert.equal(facts.find(f=>f.key==='camera').value,'12.4 МП');assert.ok(facts.every(f=>product(2678).description.includes(f.source)));
 const empty=productDetails({id:-1,name:'Квадрокоптер без параметров',description:'Нет подробных сведений.',categories:[]});assert.deepEqual(empty.facts,[]);assert.deepEqual(empty.contents,[]);
});
test('battery facts do not inherit flight time and label charging power correctly',()=>{
 const facts=productDetails(product(10712)).facts;assert.equal(facts.find(f=>f.key==='capacity').value,'5000 мА·ч');
 assert.equal(facts.some(f=>f.key==='flight'),false);assert.equal(facts.find(f=>f.key==='chargingPower').label,'Мощность зарядки');assert.equal(facts.some(f=>f.key==='power'),false);
});
test('package extraction stops at specifications and compatibility never uses brand alone',()=>{
 const p={id:-2,name:'Квадрокоптер',description:'Комплектация:\n— Дрон — 1 шт\n— Кейс — 1 шт\nХарактеристики\nВес 500 г',categories:[]};
 assert.deepEqual(productDetails(p).contents,['Дрон — 1 шт','Кейс — 1 шт']);
 assert.equal(compatibleProducts(product(2678),products).length,0);
 const matches=compatibleProducts(product(10712),products);assert.equal(matches[0].product.id,33700);assert.ok(matches[0].evidence.includes('Mavic 3'));
 assert.ok(!matches.some(link=>link.product.id===33846));
});
test('bundle totals equal the exact component prices and all components exist',()=>{
 const bundles=availableBundles(products);assert.equal(bundles.length,3);for(const bundle of bundles){assert.ok(bundle.products.every(Boolean));assert.equal(bundle.total,bundle.products.reduce((sum,p)=>sum+p.price,0));}
 assert.equal(bundles.find(b=>b.id==='mavic3-power').total,19270);
});
