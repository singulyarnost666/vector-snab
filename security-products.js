// Independently maintained items, outside the generated workbook exports.
const securityRows = [
  [2000330,"Щит противоударный «Пионер»",15200,"https://bron-zaschita.ru/catalog/zashchitnye_shchity/protivoudarnye_shchity/330/","./assets/products/2000330-cover.webp"],
  [2000537,"Автозаградитель «Лиана 6000»",36400,"https://bron-zaschita.ru/catalog/spetssredstva_dlya_chop/537/","./assets/products/2000537-cover.webp"],
  [2001001,"Локализатор взрыва «Фонтан-2» 05У",108675,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-05u","./assets/products/2001001-cover.jpg","10","220 × 220 × 180"],
  [2001002,"Локализатор взрыва «Фонтан-2» 10У",117180,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-10u","./assets/products/2001002-cover.jpg","до 15","280 × 280 × 160"],
  [2001003,"Локализатор взрыва «Фонтан-1» 05К",142380,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-05k","./assets/products/2001003-cover.jpg","10","220 × 220 × 180"],
  [2001004,"Локализатор взрыва «Фонтан-2» 3М2",142380,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-3m2","./assets/products/2001004-cover.jpg","до 49","520 × 520 × 180"],
  [2001005,"Локализатор взрыва «Фонтан-1» 10К",150203,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-10k","./assets/products/2001005-cover.jpg","15","280 × 280 × 160"],
  [2001006,"Локализатор взрыва «Фонтан-1» 20К",152355,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-20k","./assets/products/2001006-cover.jpg","до 92","520 × 520 × 340"],
  [2001007,"Локализатор взрыва «Фонтан-2» 20У",163275,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-20u","./assets/products/2001007-cover.jpg","до 92","620 × 520 × 340"],
  [2001008,"Локализатор взрыва «Фонтан-2» 50М",206640,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-50m","./assets/products/2001008-cover.jpg","до 455","870 × 870 × 600"],
  [2001009,"Авиационный локализатор взрыва «Фонтан-4»",249008,"https://holse-group.ru/lokalizatory-vzryva/aviacionnyj-lokalizator-vzryva-fontan-4","./assets/products/2001009-cover.jpg","до 10 / до 15",null],
  [2001010,"Локализатор взрыва «Фонтан-1» 50К",261240,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-50k","./assets/products/2001010-cover.jpg","до 455","750 × 1000 × 600"],
  [2001011,"Противоосколочное одеяло «Уют»",276045,"https://holse-group.ru/lokalizatory-vzryva/protivooskolochnoe-odeyalo-uyut","./assets/products/2001011-cover.jpg",null,"1970 × 1550"],
  [2001012,"Авиационный локализатор взрыва «Фонтан-3» МК-2000",500483,"https://holse-group.ru/lokalizatory-vzryva/aviacionnyj-lokalizator-vzryva-fontan-3-mk-2000","./assets/products/2001012-cover.jpg","до 18",null],
];

export const securityProducts = securityRows.map(([id,name,price,sourceUrl,image,volume,size])=>{
  const shield = id===2000330;
  const barrier = id===2000537;
  const blanket = id===2001011;
  const securityGroup = shield ? 'impact-shields' : barrier ? 'auto-barriers' : 'blast-localizers';
  const category = shield ? 'Противоударные щиты' : barrier ? 'Автозаградители' : 'Локализаторы взрыва';
  const type = shield ? 'Противоударный щит' : barrier ? 'Переносное заграждение' : blanket ? 'Противоосколочное одеяло'
    : name.startsWith('Авиационный') ? 'Авиационный локализатор'
    : name.includes('Фонтан-1') ? 'Контейнер' : 'Накрывной локализатор';
  const facts=[{key:'type',label:'Тип изделия',value:type}];
  if(volume) facts.push({key:'volume',label:'Объём полости',value:volume+' дм³'});
  if(size) facts.push({key:'size',label:blanket?'Размер одеяла':'Размер полости',value:size+' мм'});
  if(shield) facts.push(
    {key:'size',label:'Размеры исполнений',value:'600, 1000, 1200 или 1500 × 600 мм'},
    {key:'handle',label:'Ручка',value:'Двухплоскостная'},
    {key:'strap',label:'Лямка',value:'Регулируемая, с быстроразъёмным соединением'}
  );
  if(barrier) facts.push(
    {key:'length',label:'Длина заграждения',value:'6 м'},
    {key:'weight',label:'Масса',value:'около 22 кг'},
    {key:'size',label:'Размер пенала',value:'645 × 400 × 110 мм'},
    {key:'temperature',label:'Рабочая температура',value:'от −60 до +50 °C'}
  );
  const description = shield ? 'Щит «Пионер» предназначен для защиты от ударов. Ручка рассчитана на хват одной или двумя руками. Доступны четыре исполнения высотой от 600 до 1500 мм при ширине 600 мм.'
    : barrier ? 'Переносное автомобильное заграждение для контроля въезда на охраняемую территорию. В сложенном виде образует пенал с ручкой для переноски.'
    : blanket ? 'Защитное одеяло для снижения воздействия осколков. Размер полотна — 1970 × 1550 мм.'
    : type+' серии «Фонтан» для ограничения воздействия ударной волны и осколков. Объём внутренней полости — '+volume+' дм³.';
  const imageCount = shield ? 6 : barrier ? 8 : 1;
  const images = Array.from({length:imageCount},(_,i)=>i ? './assets/products/'+id+'-'+i+'.webp' : image);
  // 2000330 already belongs to Импульс-7В SSD. Keep the existing photo filenames.
  return {id:shield ? 4000330 : id,name,price,sourceUrl,image,images,source:shield||barrier?'bron_zaschita':'holse_group',
    category,categories:['Спецсредства для ЧОП',category],securityGroup,
    currency:'RUB',brand:shield?'НПО Спецматериалов':'',sku:String(id),oldPrice:null,description,preview:description,facts,
    properties:facts.map(({label,value})=>({name:label,value})),box:[]};
});

const secretFolderImages = ['cover',1,2,3,4,5,6].map(part=>'./assets/products/2033302-'+part+'.png');
const secretFolderDescription = '«Секрет-1М» — односекционная папка для документов со встроенным защитным элементом из СВМПЭ. Наружный чехол из ткани Cordura выпускается в чёрном и зелёном цветах.';
const secretFolderFacts = [
  ['type','Тип изделия','Бронепапка'],
  ['protection','Класс защиты по данным поставщика','Бр1 / С'],
  ['area','Площадь защиты','до 7 дм²'],
  ['material','Материал бронеэлемента','СВМПЭ'],
  ['cover','Покрытие','Ткань Cordura'],
  ['color','Цвет','Чёрный или зелёный'],
  ['weight','Масса','не более 1 кг'],
  ['temperature','Температура эксплуатации','от −40 до +40 °C'],
  ['humidity','Влажность','до 98%'],
  ['warranty','Гарантия','12 месяцев'],
  ['country','Страна производства','Россия']
].map(([key,label,value])=>({key,label,value}));

securityProducts.unshift({
  id:2033302,sku:'33302',name:'Бронепапка «Секрет-1М»',price:12900,oldPrice:null,currency:'RUB',
  source:'detsys',sourceUrl:'https://detsys.ru/catalog/bronepapki/bronepapka_sekret_1m/',brand:'',
  category:'Бронепапки',categories:['Спецсредства для ЧОП','Бронепапки'],securityGroup:'armored-folders',
  image:secretFolderImages[0],images:secretFolderImages,description:secretFolderDescription,preview:secretFolderDescription,
  facts:secretFolderFacts,properties:secretFolderFacts.map(({label,value})=>({name:label,value})),
  box:['Бронепапка «Секрет-1М»','Паспорт','Упаковочный пакет'].map(name=>({name,quantity:'1 шт.'}))
});
