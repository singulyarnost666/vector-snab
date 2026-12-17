import test from 'node:test';
import assert from 'node:assert/strict';
import {saveLocalRequest,listLocalRequests,deleteLocalRequest,validateRequest,encodeAttachment,requestText,requestTotals} from '../requests.js';
const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
const input=()=>({type:'price',name:'Тест',contact:'test@example.com',company:'',city:'Москва',comment:'Уточнить цену',items:[{id:18209,name:'Товар без цены',price:null,quantity:2}],attachments:[]});
test('price requests preserve unknown prices and can be saved, read and deleted locally',async()=>{
 const saved=await saveLocalRequest(input());assert.equal(saved.status,'local');assert.equal(saved.items[0].price,null);
 assert.equal((await listLocalRequests()).find(r=>r.id===saved.id).items[0].quantity,2);
 const text=requestText(saved);assert.ok(text.includes('Не отправлена'));assert.ok(text.includes('Цена по запросу'));
 await deleteLocalRequest(saved.id);assert.equal((await listLocalRequests()).some(r=>r.id===saved.id),false);
});
test('requests validate contacts, company, products and quantity',()=>{
 assert.throws(()=>validateRequest({...input(),contact:'bad'}),/телефон или email/);
 assert.throws(()=>validateRequest({...input(),type:'quote'}),/компанию/);
 assert.throws(()=>validateRequest({...input(),items:[]}),/Добавьте/);
 assert.throws(()=>validateRequest({...input(),items:[{id:1,name:'Товар',price:100,quantity:0}]}),/Количество/);
 assert.equal(validateRequest({...input(),type:'quote',company:'Компания',contact:'+7 999 123-45-67'}),true);
});
test('file contents are preserved and unsupported or oversized attachments are rejected',async()=>{
 const file={name:'specification.txt',type:'text/plain',size:3,arrayBuffer:async()=>new Uint8Array([65,66,67]).buffer};
 const encoded=await encodeAttachment(file);assert.equal(atob(encoded.base64),'ABC');
 const saved=await saveLocalRequest({...input(),attachments:[encoded]});assert.equal((await listLocalRequests()).find(r=>r.id===saved.id).attachments[0].base64,'QUJD');
 await deleteLocalRequest(saved.id);
 await assert.rejects(encodeAttachment({...file,name:'run.exe'}),/Поддерживаются/);
 await assert.rejects(encodeAttachment({...file,size:6*1024*1024}),/превышает/);
});
test('known subtotal does not turn unknown-price lines into free products',()=>{
 assert.deepEqual(requestTotals([{price:100,quantity:3},{price:null,quantity:2}]),{known:300,unknown:1});
});
test('storage failures propagate instead of falsely confirming a saved request',async()=>{
 const original=globalThis.localStorage;globalThis.localStorage={getItem:()=>null,setItem:()=>{throw new Error('Storage full');}};
 try{await assert.rejects(saveLocalRequest(input()),/Storage full/);}finally{globalThis.localStorage=original;}
});
