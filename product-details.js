// Product information is derived only from the imported title and description.
export const catalogGroups=[
 {id:'chop',name:'Спецсредства для ЧОП',children:[['auto-barriers','Автозаградители'],['blast-localizers','Локализаторы взрыва'],['impact-shields','Противоударные щиты'],['armored-folders','Бронепапки']]},
 {id:'drones',name:'Дроны и коптеры',children:[['camera-drones','Дроны с камерой'],['fpv-drones','FPV-дроны'],['industrial-drones','Промышленные БПЛА'],['underwater-drones','Подводные дроны']]},
 {id:'accessories',name:'Аксессуары и запчасти',children:[['batteries','Аккумуляторы'],['chargers','Зарядные устройства'],['controllers','Пульты управления'],['propellers','Пропеллеры'],['cases','Кейсы и сумки'],['goggles','Очки и видеосистемы'],['arms','Лучи'],['parts','Запчасти и комплектующие']]},
 {id:'equipment',name:'Другое оборудование',children:[['factory-kits','Заводские комплекты'],['detectors','Детекторы дронов'],['power-stations','Зарядные станции'],['other','Остальное оборудование']]},
];
export function productGroup(p){
 if(p.securityGroup)return p.securityGroup;
 const n=p.name.toLocaleLowerCase('ru').replace(/ё/g,'е');
 if(p.source==='detsys' && p.category!=='Дроны и квадрокоптеры'){
  if(p.category==='Локализаторы взрыва')return 'blast-localizers';
  if(p.category==='Бронепапки'||/^бронепапка/.test(n))return 'armored-folders';
  if(/^автозаградитель/.test(n))return 'auto-barriers';
  if(/детектор (дронов|бпла)|обнаружитель дронов/.test(n))return 'detectors';
  if(/^портативная электростанция/.test(n))return 'power-stations';
  if(/^аккумулятор/.test(n))return 'batteries';
  return 'other';
 }
 if(p.source==='detsys' && /^(?:fpv[ -]дрон|готовый fpv набор)/.test(n))return 'fpv-drones';
 const path=p.source==='drones_russia'?p.sourceUrl||'':'';
 if(/\/(?:underwater-drones|chasing|fifish)\//.test(path)&&!p.categories.some(c=>/аксессуар|запчаст|аккумулятор/i.test(c)))return 'underwater-drones';
 if(/детектор|радар/.test(n)&&!p.categories.some(c=>/аксессуар|запчаст/i.test(c)))return 'detectors';
 if(/зарядная электростанция|портативная электростанция/.test(n))return 'power-stations';
 if(p.source==='drones_russia'&&p.categories.some(c=>/наборы аксессуаров/i.test(c)))return 'factory-kits';
 if(/кейс|сумк|чехол|рюкзак/.test(n)&&!/^квадрокоптер|^радиоуправляемый/.test(n))return 'cases';
 if(/fly more kit|комплект аккумуляторов/.test(n))return 'factory-kits';
 if(/заряд|адаптер питания/.test(n))return 'chargers';
 if(/аккумулятор|батарея|battery/.test(n)&&!/^квадрокоптер/.test(n))return 'batteries';
 if(p.categories.includes('Лучи')||/^луч(?:и)?\s/.test(n))return 'arms';
 if(/пропеллер|лопаст/.test(n))return 'propellers';
 if(/пульт|джойстик|^dji rc motion|motion controller/.test(n)&&!/^квадрокоптер/.test(n))return 'controllers';
 if(/очки|goggles|видеопередатчик|видеоприемник/.test(n)&&!/^квадрокоптер/.test(n))return 'goggles';
 if(/^(?:радиоуправляемый\s+)?квадрокоптер|^дрон\s|^dji mini\s|^autel evo/.test(n))return /fpv|betafpv|iflight|geprc|cinewhoop|nazgul|hglrc|flywoo/.test(n)&&!/syma|mjx|sjrc/.test(n)?'fpv-drones':'camera-drones';
 if(/^бпла|^беспилотн/.test(n))return 'industrial-drones';
 if(p.categories.some(c=>/аксессуар|комплектующ|запчаст|оптоволокно/i.test(c)))return 'parts';
 return 'other';
}
export function groupLabel(id){for(const g of catalogGroups){if(g.id===id)return g.name;const child=g.children.find(c=>c[0]===id);if(child)return child[1];}return 'Все товары';}
export function matchesProductGroup(p,value){if(!value)return true;const group=productGroup(p);const parent=catalogGroups.find(g=>g.id===value);return parent?parent.children.some(c=>c[0]===group):group===value||p.categories.includes(value);}
const detailCache=new WeakMap();
export function productDetails(p){
 if(detailCache.has(p))return detailCache.get(p);
 const text=(p.description||'').replace(/\u200c/g,''),group=productGroup(p),facts=[...(p.facts||[])];
 if(p.source==='drones_russia'||p.source==='detsys'){const mapping={'вес':['weight','Вес'],'взлётный вес':['weight','Вес'],'время работы, мин':['runtime','Время работы, мин'],'время полета, мин':['flight','Время полёта, мин'],'время полёта, мин':['flight','Время полёта, мин'],'разрешение видео':['video','Видео'],'емкость аккумулятора, мач':['capacity','Ёмкость, мА·ч'],'емкость аккумулятора':['capacity','Ёмкость'],'совместимость':['compatibility','Совместимость']};for(const property of p.properties||[]){const key=property.name.toLocaleLowerCase('ru').replace(/ё/g,'е'),mapped=mapping[key]||[key,property.name];if(!facts.some(f=>f.key===mapped[0]))facts.push({key:mapped[0],label:mapped[1],value:property.value,source:property.name+': '+property.value});}const result={group,facts,contents:(p.box||[]).map(item=>item.name+(item.quantity?' — '+item.quantity:'')),models:modelsFor(p)};detailCache.set(p,result);return result;}
 const fact=(key,label,pattern,format)=>{const match=text.match(pattern)||p.name.match(pattern);if(match)facts.push({key,label,value:format(match),source:match[0].trim()});};
 const number=s=>s.replace(',', '.');
 if(['camera-drones','fpv-drones','industrial-drones'].includes(group)){
  fact('weight','Вес',/(?:взл[её]тн(?:ая|ый)\s+(?:масса|вес)|вес|масса)\s*(?:дрона|модели|квадрокоптера)?\s*[:—–-]?\s*(\d+(?:[.,]\d+)?)\s*(кг|г)(?![а-я])/i,m=>`${number(m[1])} ${m[2].toLowerCase()}`);
  fact('flight','Время полёта',/(?:время\s+пол[её]та|продолжительность\s+пол[её]та|длительность\s+пол[её]та|пол[её]т)\s*[:—–-]?\s*(?:до\s*)?(\d+(?:[.,]\d+)?)\s*мин/i,m=>`${number(m[1])} мин`);
  fact('camera','Камера',/(?:камера|разрешение\s+камеры)[^\n]{0,40}?(\d+(?:[.,]\d+)?)\s*(?:МП|MP|Мпикс)/i,m=>`${number(m[1])} МП`);
  fact('video','Видео',/(?:видео|видеос[ъь][её]мка|разрешение\s+видео)[^\n]{0,30}?\b(8K|6K|5[.,]1K|4K|2[.,]7K|2160p|1080p|720p)\b/i,m=>m[1]);
 }
 if(['batteries','chargers'].includes(group)){
  fact('capacity','Ёмкость',/(\d{2,6}(?:[.,]\d+)?)\s*(?:мА[·⋅]?ч|mAh)/i,m=>`${number(m[1])} мА·ч`);
  fact('voltage','Напряжение',/(\d{1,3}(?:[.,]\d+)?)\s*(?:V|В)(?![а-яa-z])/i,m=>`${number(m[1])} В`);
  if(group==='batteries')fact('chargingPower','Мощность зарядки',/(?:максимальная\s+)?мощность\s+зарядки\s*[:—–-]?\s*(\d{1,4}(?:[.,]\d+)?)\s*(?:Вт|W)/i,m=>`${number(m[1])} Вт`);
  else fact('power','Мощность',/(\d{1,4}(?:[.,]\d+)?)\s*(?:Вт|W)(?![а-яa-z])/i,m=>`${number(m[1])} Вт`);
 }
 const lines=text.split('\n').map(s=>s.trim()).filter(Boolean);let contents=(p.box||[]).map(item=>item.name+(item.quantity?' — '+item.quantity:''));
 const heading=lines.findIndex(l=>/^(?:комплектация|комплект поставки|в комплекте|состав комплекта)(?:\s*[:—–-]|$|\s+включает)/i.test(l));
 if(!contents.length&&heading>=0){for(const line of lines.slice(heading+1,heading+21)){if(/^(?:характеристики|тип аппарата|особенности|описание|управление|габариты|технические|доставка|гарантия)/i.test(line)||line.length>180)break;contents.push(line.replace(/^[—–•*-]\s*/,''));}}
 const result={group,facts,contents,models:modelsFor(p)};detailCache.set(p,result);return result;
}
export function modelsFor(p){
 const n=p.name.toLowerCase(),found=[];
 const patterns=[['DJI Mavic Pro',/mavic\s+pro\b/],['DJI Mavic 3',/mavic\s*3(?![\w]|\s*(?:pro|classic|enterprise|thermal))/],['DJI Mavic 3 Pro',/mavic\s*3\s*pro/],['DJI Mavic 4 Pro',/mavic\s*4\s*pro/],['DJI Mini 2',/mini\s*2(?!\s*se)/],['DJI Mini 3 Pro',/mini\s*3\s*pro/],['DJI Mini 4 Pro',/mini\s*4\s*pro/],['DJI Mini 4K',/mini\s*4k/],['DJI Avata',/avata(?!\s*2)/],['Hubsan Zino 2 Plus',/hubsan\s+zino\s*2\s*plus/]];
 for(const [name,re] of patterns)if(re.test(n))found.push(name);return found;
}
// Deliberately curated exact-product links. Brand matching alone never establishes compatibility.
export const compatibilityLinks=[
 {ids:[10712,33700],model:'DJI Mavic 3',evidence:'Аккумулятор DJI Mavic 3 и зарядный хаб для Mavic 3: назначение указано в названиях и описаниях обеих позиций.'},
 {ids:[33804,33700],model:'DJI Mavic 3 Pro',evidence:'Названия аккумулятора и хаба прямо указывают Mavic 3 Pro.'},
 {ids:[34079,33846],model:'DJI Mavic 4 Pro',evidence:'Кейс и зарядный хаб предназначены для Mavic 4 Pro согласно названиям и описаниям.'},
];
export function compatibleProducts(p,all){const result=new Map();for(const link of compatibilityLinks){if(!link.ids.includes(p.id))continue;for(const id of link.ids){const candidate=all.find(x=>x.id===id);if(candidate&&id!==p.id)result.set(id,{product:candidate,model:link.model,evidence:link.evidence});}}return [...result.values()];}
export const bundleDefinitions=[
 {id:'mavic3-power',name:'Питание DJI Mavic 3',description:'Аккумулятор и зарядный хаб для одной серии.',ids:[10712,33700],note:'Для DJI Mavic 3; комплект составлен из отдельных позиций каталога.'},
 {id:'mavic4-care',name:'Хранение и зарядка Mavic 4 Pro',description:'Кейс и зарядный хаб для DJI Mavic 4 Pro.',ids:[34079,33846],note:'Для DJI Mavic 4 Pro; аккумуляторы и сам дрон в этот набор не входят.'},
 {id:'hubsan-combo',name:'Hubsan Zino Mini Pro Combo',description:'Квадрокоптер с тремя аккумуляторами.',ids:[2658],note:'Состав поставки уточняется перед покупкой; это одна заводская позиция.'},
];
export function availableBundles(all){return bundleDefinitions.map(b=>({...b,products:b.ids.map(id=>all.find(p=>p.id===id))})).filter(b=>b.products.every(Boolean)).map(b=>({...b,total:b.products.every(p=>p.price>0)?b.products.reduce((s,p)=>s+p.price,0):null}));}

export const sellerText=/магазин|дрон[ыаов-]*\s*росси|drones?[-. ]?russia|дронс\s*раша|купить|закажит|заказывай|нашем сайте|продавц|сервисн(?:ый|ого) центр|https?:|www\.|[\wа-я-]+\.(?:ru|com|рф)(?![а-яa-z])|телеграм|whatsapp|@[a-z]/i;

// Keep complete field lists independent of the introductory text limit.
export function descriptionParts(product) {
  const intro=[], fields=[], seen=new Set();
  const key=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[\s.;:]+$/,'').replace(/\s+/g,' ');
  seen.add(key(product.name));
  function add(label,value) {
    value=value.trim().replace(/[,;]$/,'').replace(/(\d)\.(?=\d+\s*(?:мм|см|кг|г)(?:\s|$))/gi,'$1,')
      .replace(/(\d)(мм|см|кг|г)(?![а-я])/gi,'$1 $2').replace(/АВS/g,'ABS');
    const id=key(label+' '+value);
    if(!value||seen.has(id))return;
    seen.add(id);
    fields.push({label,value});
  }
  let section='';
  for(const raw of (product.description||'').replace(/[\u200b-\u200d]/g,'').split(/\r?\n|(?=[•▪●])/)){
    const line=raw.trim().replace(/^(?:[•▪●]|[-–—*]\s+)\s*/,'').trim();
    if(!line||seen.has(key(line))||sellerText.test(line))continue;
    if(/^(?:доставка|гарантия|оплата|условия покупки)[:.]?$/i.test(line)){section='skip';continue}
    if(/^(?:комплектация|состав комплекта|в комплекте|комплект поставки)[:.]?$/i.test(line)){section='skip';continue}
    if(/^(?:(?:основные|технические|ключевые)\s+)?(?:характеристики|параметры|особенности|преимущества(?: и особенности)?)(?:\s+[^:]{1,80})?:?$/i.test(line)){section='list';continue}
    if(/^описание[:.]?$/i.test(line)){section='';continue}
    if(section==='skip')continue;
    const size=line.match(/^([\d.,]+)\s*мм\s*\(диаметр\)\s*[*хx×]\s*([\d.,]+)\s*мм,?\s*([\d.,]+)\s*г\.?$/i);
    if(size){add('Габариты',size[1]+' × '+size[2]+' мм');add('Вес',size[3]+' г');continue}
    const field=line.match(/^([^:!?]{1,72}?)(?:\s*:\s*|\s+[—–-]\s+)(.+)$/);
    if(field&&!/^это\s/i.test(field[2])&&field[2].length<220){
      add(field[1].trim(),field[2]);continue;
    }
    if(/^(?:[•▪●]|[-–—*]\s)/.test(raw.trim())||section==='list'&&line.length<175){add('',line);continue}
    for(const sentence of line.split(/(?<=[.!?])\s+(?=[А-ЯЁA-Z0-9«])/u)){
      if(intro.length>=3||seen.has(key(sentence))||sentence.length<3)continue;
      if(intro.length&&intro.join(' ').length+sentence.length>450)break;
      intro.push(sentence);seen.add(key(sentence));
    }
  }
  return {intro,fields};
}

export function isCatalogAccessory(product) {
  return product.categories.some(label => /запчаст|аксессуар|комплектующ|^зарядные устройства/i.test(label))
    || matchesProductGroup(product, 'accessories')
    || /^(?:чехол|кейс|кабель|антенна|крепление|переходник|запасная|ремкомплект)\s/i.test(product.name);
}
