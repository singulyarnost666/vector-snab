import { importedProducts } from '../catalog-data.js';
const fixtureIds=importedProducts.filter(p=>p.price>0).slice(0,6).map(p=>p.id);
import test from 'node:test';
import assert from 'node:assert/strict';

const storage = new Map();
globalThis.localStorage = {
  getItem(key) { return storage.get(String(key)) ?? null; },
  setItem(key, value) { storage.set(String(key), String(value)); },
  removeItem(key) { storage.delete(String(key)); },
  clear() { storage.clear(); },
};

let importSequence = 0;
const freshStore = () => import(`../store.js?test=${++importSequence}`);

test('malformed persisted JSON restores an empty, usable store', async () => {
  storage.clear();
  storage.set('droney-store', '{broken JSON');
  const { state, addCart } = await freshStore();
  assert.deepEqual(state, { cart: {}, favorites: [], compare: [] });
  assert.equal(addCart(fixtureIds[0]), true);
  assert.equal(JSON.parse(storage.get('droney-store')).cart[fixtureIds[0]], 1);
});

test('restore rejects unknown IDs and invalid quantities and deduplicates lists', async () => {
  storage.clear();
  storage.set('droney-store', JSON.stringify({
    cart: { [fixtureIds[0]]: 2, [fixtureIds[1]]: 0, [fixtureIds[2]]: -1, [fixtureIds[3]]: 1.5, [fixtureIds[4]]: '3', [fixtureIds[5]]: 1000, 999: 2 },
    favorites: [fixtureIds[0], String(fixtureIds[0]), fixtureIds[1], 999, 'invalid', null, fixtureIds[1]],
    compare: [fixtureIds[0], fixtureIds[0], String(fixtureIds[1]), 999, fixtureIds[2], fixtureIds[3], fixtureIds[4]],
  }));
  const { state } = await freshStore();
  assert.deepEqual(state.cart, { [fixtureIds[0]]: 2, [fixtureIds[5]]: 99 });
  assert.deepEqual(state.favorites, fixtureIds.slice(0,2));
  assert.deepEqual(state.compare, fixtureIds.slice(0,4));
});

test('comparison limit rejects a fifth item but permits removal and replacement', async () => {
  storage.clear();
  const { state, toggle } = await freshStore();
  for (const id of fixtureIds.slice(0,4)) assert.equal(toggle('compare', id), true);
  assert.equal(toggle('compare', fixtureIds[4]), false);
  assert.deepEqual(state.compare, fixtureIds.slice(0,4));
  assert.equal(toggle('compare', fixtureIds[1]), true);
  assert.deepEqual(state.compare, [fixtureIds[0], fixtureIds[2], fixtureIds[3]]);
  assert.equal(toggle('compare', fixtureIds[4]), true);
  assert.deepEqual(state.compare, [fixtureIds[0], fixtureIds[2], fixtureIds[3], fixtureIds[4]]);
});

test('favorites toggle removes existing items and rejects unsupported inputs', async () => {
  storage.clear();
  const { state, toggle } = await freshStore();
  assert.equal(toggle('favorites', String(fixtureIds[0])), true);
  assert.deepEqual(state.favorites, [fixtureIds[0]]);
  assert.equal(toggle('favorites', fixtureIds[0]), true);
  assert.deepEqual(state.favorites, []);
  assert.equal(toggle('favorites', -999), false);
  assert.equal(toggle('cart', fixtureIds[0]), false);
});

test('cart quantities stop at 99 and unknown products are not added', async () => {
  storage.clear();
  const { state, addCart } = await freshStore();
  for (let count = 0; count < 105; count++) assert.equal(addCart(fixtureIds[0]), true);
  assert.deepEqual(state.cart, { [fixtureIds[0]]: 99 });
  assert.equal(addCart(999), false);
  assert.deepEqual(state.cart, { [fixtureIds[0]]: 99 });
});

test('a fresh module import restores cart, favorites and comparison from persistence', async () => {
  storage.clear();
  const first = await freshStore();
  first.addCart(fixtureIds[1]);
  first.addCart(fixtureIds[1]);
  first.toggle('favorites', fixtureIds[2]);
  first.toggle('compare', fixtureIds[3]);
  const second = await freshStore();
  assert.notStrictEqual(second.state, first.state);
  assert.deepEqual(second.state, { cart: { [fixtureIds[1]]: 2 }, favorites: [fixtureIds[2]], compare: [fixtureIds[3]] });
  second.state.cart[fixtureIds[1]] = 3;
  assert.equal(second.save(), true);
  const third = await freshStore();
  assert.equal(third.state.cart[fixtureIds[1]], 3);
});

test('adding a bundle is atomic and respects unknown prices and quantity limits',async()=>{
 storage.clear();const store=await freshStore();assert.equal(store.addBundle([fixtureIds[0],fixtureIds[1]]),true);
 assert.deepEqual(store.state.cart,{[fixtureIds[0]]:1,[fixtureIds[1]]:1});
 store.state.cart[fixtureIds[0]]=99;const before={...store.state.cart};
 assert.equal(store.addBundle([fixtureIds[0],fixtureIds[1]]),false);assert.deepEqual(store.state.cart,before);
 assert.equal(store.addBundle([fixtureIds[1],999]),false);assert.deepEqual(store.state.cart,before);
 const unknown=importedProducts.find(p=>p.price===null);assert.equal(store.addBundle([unknown.id]),false);
});

test('adding a selected quantity respects the cart limit', async () => {
  storage.clear();
  const { state, addCart } = await freshStore();
  const id = fixtureIds[0];
  assert.equal(addCart(id, 4), true);
  assert.equal(state.cart[id], 4);
  for (const n of [0, -2, 1.5]) assert.equal(addCart(id, n), false);
  addCart(id, 97);
  assert.equal(state.cart[id], 99);
});

test('security products appear once in the correct sections and can be added to cart', async()=>{
  storage.clear();
  const {products,addCart}=await freshStore();
  const {navigationCollections,searchProducts}=await import('../search.js');
  const {matchesProductGroup,isCatalogAccessory,productDetails}=await import('../product-details.js');
  const ids=new Map(navigationCollections(products,isCatalogAccessory)).get('chop').ids;
  const entries=products.filter(p=>ids.includes(p.id));
  assert.equal(new Set(products.map(p=>p.id)).size,products.length);
  const localizers=entries.filter(p=>matchesProductGroup(p,'blast-localizers'));
  assert.equal(localizers.length,14);
  assert.equal(localizers.filter(p=>p.securityGroup==='blast-localizers').length,12);
  const [barrier]=searchProducts(entries,'Лиана 6000');
  assert.ok(matchesProductGroup(barrier,'auto-barriers'));
  assert.equal(barrier.price,36400);
  const [shield]=searchProducts(entries,'Пионер');
  assert.ok(matchesProductGroup(shield,'impact-shields'));
  assert.equal(shield.price,15200);
  const {existsSync}=await import('node:fs');
  const [folder]=searchProducts(entries,'Секрет-1М');
  assert.ok(matchesProductGroup(folder,'armored-folders'));
  assert.equal(searchProducts(entries,'33302')[0].id,folder.id);
  assert.equal(folder.price,12900);
  assert.equal(productDetails(folder).contents.length,3);
  for(const [item,count] of [[shield,6],[barrier,19],[folder,7]]){
    assert.equal(item.image,item.images[0]);
    assert.equal(new Set(item.images).size,count);
    for(const src of item.images) assert.ok(existsSync(new URL('../'+src,import.meta.url)),src);
  }
  for(const p of entries.filter(p=>p.securityGroup)){
    assert.ok(productDetails(p).facts.length);
    assert.ok(addCart(p.id));
  }
});

test('localizer prices are rounded to whole rubles', async()=>{
  const {products,money}=await freshStore();
  // Use permanent storefront IDs in the order of the reviewed supplier prices.
  const ids=[2000751,2000752,2000747,2000754,2000748,2000749,2000753,2000755,2001921,2000750,2001744,2001917];
  const prices=ids.map(id=>products.find(p=>p.id===id && p.securityGroup==='blast-localizers').price);
  assert.deepEqual(prices,[108675,117180,142380,142380,150203,152355,163275,206640,249008,261240,276045,500483]);
  assert.equal(money(prices[4]).replace(/\s/g,''),'150203₽');
  assert.equal(money(prices[0]).replace(/\s/g,''),'108675₽');
});

test('Matrice 4T arms have distinct positions, complete galleries and matching cart prices',async()=>{
  storage.clear();
  const {products,addCart,state}=await freshStore();
  const {searchProducts}=await import('../search.js');
  const {matchesProductGroup}=await import('../product-details.js');
  const {existsSync}=await import('node:fs');
  const arms=searchProducts(products,'лучи Matrice 4T').filter(p=>p.source==='godrone');
  assert.equal(arms.length,4);
  for(const [i,position] of ['передний левый','передний правый','задний правый','задний левый'].entries()){
    const p=arms.find(item=>item.sku===String(14531+i));
    assert.ok(p.name.includes(position));
    assert.ok(matchesProductGroup(p,'arms') && matchesProductGroup(p,'accessories'));
    assert.equal(p.price,14900);
    assert.equal(p.image,p.images[0]);
    assert.equal(new Set(p.images).size,[5,4,5,4][i]);
    for(const src of p.images)assert.ok(existsSync(new URL('../'+src,import.meta.url)),src);
    assert.ok(addCart(p.id));
    assert.equal(state.cart[p.id],1);
  }
});
