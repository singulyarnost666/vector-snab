import test from 'node:test';
import assert from 'node:assert/strict';
import {cities,nearestCity,readCity,persistCity} from '../location.js';

test('browser coordinates select the matching local city without a web request',()=>{
  assert.equal(nearestCity(55.76,37.62,100).name,'Москва');
  assert.equal(nearestCity(59.94,30.31,100).name,'Санкт-Петербург');
  assert.equal(nearestCity(55.79,49.12,100).inCity,'Казани');
  assert.equal(nearestCity(0,0),null);
  assert.equal(nearestCity(55.76,37.62,100000),null);
  assert.equal(nearestCity(NaN,37),null);
  assert.equal(nearestCity(200,37),null);
});
test('manual city is retained, including a city outside the offline list',()=>{
  const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
  assert.equal(readCity(),null);
  persistCity(cities.find(c=>c.name==='Казань'));
  assert.equal(readCity().inCity,'Казани');
  persistCity({name:'Дубна'});assert.deepEqual(readCity(),{name:'Дубна',inCity:''});
  storage.set('droney-city','{invalid');assert.equal(readCity(),null);
  storage.set('droney-city',JSON.stringify({name:'x'.repeat(100)}));assert.equal(readCity(),null);
});
