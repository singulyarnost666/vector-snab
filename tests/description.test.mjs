import test from 'node:test';
import assert from 'node:assert/strict';
import {descriptionParts} from '../product-details.js';
import {importedProducts} from '../catalog-data.js';
test('combined dimensions and weight and all bullet fields survive',()=>{
 const {fields}=descriptionParts(importedProducts.find(p=>p.id===25688));
 assert.deepEqual(fields.map(f=>[f.label,f.value]),[
 ['Габариты','79,6 × 152 мм'],['Вес','340 г'],['Тип волокна','одномодовое'],
 ['Диаметр','0,5 мм'],['Материал корпуса','углеродное волокно ABS']]);
});
test('fields survive long text, duplicate records and store ads',()=>{
 const {fields}=descriptionParts({name:'Товар',description:'Первое. Второе. Третье. Четвёртое.\nХарактеристики:\nВес: 20 г\n•Вес — 20 г\nКупить в магазине\nЦвет: серый'});
 assert.deepEqual(fields.map(f=>f.value),['20 г','серый']);
});
