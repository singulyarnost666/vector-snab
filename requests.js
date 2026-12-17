// Local-only requests. No network calls or automatic sending.
const REQUEST_KEY='droney-requests';
let requestDBPromise;
function requestDatabase(){
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 if(!requestDBPromise)requestDBPromise=new Promise((resolve,reject)=>{const request=indexedDB.open('droney-local-requests',1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('requests'))request.result.createObjectStore('requests',{keyPath:'id'});};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Закройте другие вкладки магазина и попробуйте снова.'));});
 return requestDBPromise;
}
function fallbackRequests(){const raw=JSON.parse(localStorage.getItem(REQUEST_KEY)||'[]');if(!Array.isArray(raw))throw new Error('Не удалось прочитать локальные заявки.');return raw;}
export function requestTotals(items){return {known:items.reduce((sum,p)=>sum+(p.price>0?p.price*p.quantity:0),0),unknown:items.filter(p=>!(p.price>0)).length};}
export function validateRequest(input){
 if(!['price','quote','inquiry'].includes(input.type))throw new Error('Неизвестный тип заявки.');
 if(!input.name?.trim())throw new Error('Укажите ваше имя.');
 const contact=input.contact?.trim()||'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)&&contact.replace(/\D/g,'').length<10)throw new Error('Укажите корректный телефон или email.');
 if(input.type==='inquiry'){
   if(!/^[+\d ()-]+$/.test(contact)||!/^\d{10,15}$/.test(contact.replace(/\D/g,'')))throw new Error('Проверьте номер телефона.');
   return true;
 }
 if(input.type==='quote'&&!input.company?.trim())throw new Error('Укажите компанию или ИП.');
 if(!input.items?.length)throw new Error('Добавьте хотя бы один товар.');
 for(const item of input.items){if(!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>99)throw new Error('Количество товара должно быть от 1 до 99.');if(!Number.isInteger(item.id)||!item.name||!(item.price===null||Number.isFinite(item.price)&&item.price>0))throw new Error('Некорректная позиция заявки.');}
 if((input.attachments||[]).length>3||(input.attachments||[]).reduce((s,f)=>s+f.size,0)>10*1024*1024)throw new Error('Приложите не более 3 файлов общим размером до 10 МБ.');
 return true;
}
export async function encodeAttachment(file){
 if(!/\.(pdf|xlsx?|csv|txt|docx|png|jpe?g)$/i.test(file.name))throw new Error('Поддерживаются PDF, Excel, CSV, TXT, DOCX и изображения JPG/PNG.');
 if(file.size>5*1024*1024)throw new Error(`Файл «${file.name}» превышает 5 МБ.`);
 const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {name:file.name,size:file.size,type:file.type||'application/octet-stream',base64:btoa(binary)};
}
export async function saveLocalRequest(input){
 validateRequest(input);
 const record={...input,id:crypto.randomUUID(),createdAt:new Date().toISOString(),status:'local',attachments:input.attachments||[]};
 const database=await requestDatabase();
 if(database)await new Promise((resolve,reject)=>{const transaction=database.transaction('requests','readwrite');transaction.objectStore('requests').put(record);transaction.oncomplete=resolve;transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error||new Error('Сохранение прервано.'));});
 else {const records=fallbackRequests();records.push(record);localStorage.setItem(REQUEST_KEY,JSON.stringify(records));}
 return record;
}
export async function listLocalRequests(){
 const database=await requestDatabase();let records;
 if(database)records=await new Promise((resolve,reject)=>{const request=database.transaction('requests','readonly').objectStore('requests').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
 else records=fallbackRequests();
 return records.filter(r=>r&&typeof r.id==='string'&&Array.isArray(r.items)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export async function deleteLocalRequest(id){
 const database=await requestDatabase();
 if(database)await new Promise((resolve,reject)=>{const transaction=database.transaction('requests','readwrite');transaction.objectStore('requests').delete(id);transaction.oncomplete=resolve;transaction.onerror=()=>reject(transaction.error);});
 else localStorage.setItem(REQUEST_KEY,JSON.stringify(fallbackRequests().filter(r=>r.id!==id)));
}
export function requestText(record){
 if(record.type==='inquiry')return [record.subject,record.company,record.name,record.contact,record.city,record.comment,...(record.items||[]).map(p=>`${p.name} × ${p.quantity} — ${p.price*p.quantity} ₽`),record.items?.length?`Стоимость товаров: ${requestTotals(record.items).known} ₽`:""].filter(Boolean).join('\n');
 const price=value=>value===null?'Цена по запросу':new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:2}).format(value);
 const totals=requestTotals(record.items);
 return [record.type==='quote'?'Запрос коммерческого предложения — Droney':'Запрос цены — Droney','Локальная заявка. Не отправлена.',`Номер: ${record.id}`,`Дата: ${new Date(record.createdAt).toLocaleString('ru-RU')}`,`Имя: ${record.name}`,`Контакт: ${record.contact}`,record.company?`Компания: ${record.company}`:'',record.city?`Город: ${record.city}`:'',record.budget?`Бюджет: ${record.budget}`:'','Товары:',...record.items.map((p,i)=>`${i+1}. ${p.name} | ${p.quantity} шт. | ${price(p.price)} | ${p.price>0?price(p.price*p.quantity):'Сумма уточняется'}`),totals.known===0&&totals.unknown?'Общая стоимость уточняется':`Сумма позиций с ценой: ${price(totals.known)}`,totals.unknown?`Позиций с ценой по запросу: ${totals.unknown}`:'',record.comment?`Комментарий: ${record.comment}`:'',record.attachments.length?`Приложения: ${record.attachments.map(f=>f.name).join(', ')}`:''].filter(Boolean).join('\n');
}
