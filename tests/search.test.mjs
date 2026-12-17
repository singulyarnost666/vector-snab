import test from 'node:test';
import assert from 'node:assert/strict';
import {searchProducts,normalizeSearch} from '../search.js';
import {importedProducts} from '../catalog-data.js';
const fixtures=[
 {id:1,name:'Чехол для DJI Mavic 3',sku:'CASE-03',brand:'DJI',categories:['Аксессуары']},
 {id:2,name:'DJI Mavic 3',sku:'DRONE-03',brand:'DJI',categories:['Квадрокоптеры']},
 {id:3,name:'DJI Mini 3 Pro',sku:'MINI-3',brand:'DJI',categories:['Квадрокоптеры']},
 {id:4,name:'Сумка для коптера',sku:'BAG-1',brand:'',categories:['Аксессуары']},
];
test('exact model name ranks ahead of its accessories and unrelated models',()=>{
 assert.deepEqual(searchProducts(fixtures,'DJI Mavic 3').map(p=>p.id),[2,1]);
});
test('matching tolerates case, separators, extra whitespace and reordered words',()=>{
 assert.deepEqual(searchProducts(fixtures,'  MAVIC   dji 3 ').map(p=>p.id),[2,1]);
 assert.equal(searchProducts(fixtures,'case 03')[0].id,1);
 assert.equal(normalizeSearch('  ЁЛКА — 3 '),'елка 3');
 assert.deepEqual(searchProducts(fixtures,'мавик').map(p=>p.id),[2,1]);
});
test('all query words must match; empty and unmatched input are handled',()=>{
 assert.deepEqual(searchProducts(fixtures,'mavic несуществующий'),[]);
 assert.deepEqual(searchProducts(fixtures,'    '),fixtures);
 assert.equal(searchProducts(fixtures,'аксессуары').length,2);
});
test('search does not mutate catalog ordering and finds imported products',()=>{
 const original=fixtures.map(p=>p.id);searchProducts(fixtures,'dji');assert.deepEqual(fixtures.map(p=>p.id),original);
 assert.ok(searchProducts(importedProducts,'Mavic Pro Alpine')[0].name.includes('Mavic Pro Alpine'));
 assert.equal(searchProducts(importedProducts,'неттакоймодели123').length,0);
});

import {navigationCollections} from '../search.js';
import {isCatalogAccessory} from '../product-details.js';

test('navigation includes description matches and keeps all accessories last',()=>{
  const data = [
    {id:1,name:'Квадрокоптер — чехол',categories:['Запчасти']},
    {id:2,name:'Модель',categories:[],description:'Для съёмки квадрокоптером'},
    {id:3,name:'Квадрокоптер',categories:[],preview:'Квадрокоптер'},
    {id:4,name:'Пульт для квадрокоптера',categories:[]},
  ];
  const entries = new Map(navigationCollections(data,isCatalogAccessory));
  assert.deepEqual(entries.get('featured-quadcopters').ids,[3,2,1,4]);
});

test('each menu collection covers its keyword across the entire catalog without duplicates',()=>{
  const entries=navigationCollections(importedProducts,isCatalogAccessory);
  assert.equal(entries.length,6);
  for(const [i,[id,{ids,accessoryIds}]] of entries.entries()){
    if(id==='chop')continue;
    const word=['детектор','квадрокоптер','подавител','рэб','инкубатор'][i];
    const found=new Set(ids);
    assert.equal(found.size,ids.length);
    for(const item of importedProducts){
      if([item.name,item.description,item.preview,...item.categories].join(' ').toLowerCase().includes(word))assert.ok(found.has(item.id),id);
    }
    assert.ok(ids.slice(0,ids.length-accessoryIds.size).every(key=>!accessoryIds.has(key)));
  }
});

test('Для ЧОП matches the five listed names and ignores incidental mentions',()=>{
  const data=['Автозаградитель','Сеткомет «Паук»','Невод-М','Щит «Пионер»','Бронепапка','Папка']
    .map((name,id)=>({name,id,description:'Для ЧОП',categories:[]}));
  assert.deepEqual(new Map(navigationCollections(data,()=>false)).get('chop').ids,[0,1,2,3,4]);
});
