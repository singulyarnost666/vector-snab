// Independently maintained items, outside the generated workbook exports.
const securityRows = [
  [2000537,"Автозаградитель «Лиана 6000»",36400,"https://bron-zaschita.ru/catalog/spetssredstva_dlya_chop/537/","./assets/product-placeholder.svg"],
  [2001001,"Локализатор взрыва «Фонтан-2» 05У",103500,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-05u","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-2%2005%D1%83/fontan-2-05u-explosion-localizer-500x500.jpg","10","220 × 220 × 180"],
  [2001002,"Локализатор взрыва «Фонтан-2» 10У",111600,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-10u","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-2%2010%D1%83/fontan-2-10u-explosion-localizer-500x500.jpg","до 15","280 × 280 × 160"],
  [2001003,"Локализатор взрыва «Фонтан-1» 05К",135600,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-05k","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-1%2005%D0%BA/fontan-1-05k-explosion-localizer-500x500.jpg","10","220 × 220 × 180"],
  [2001004,"Локализатор взрыва «Фонтан-2» 3М2",135600,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-3m2","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-2%203%D0%BC2/fontan-2-3m2-explosion-localizer-500x500.jpg","до 49","520 × 520 × 180"],
  [2001005,"Локализатор взрыва «Фонтан-1» 10К",143050,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-10k","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-1%2010%D0%BA/fontan-1-10k-explosion-localizer-500x500.jpg","15","280 × 280 × 160"],
  [2001006,"Локализатор взрыва «Фонтан-1» 20К",145100,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-20k","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-1%2020%D0%BA/fontan-1-20k-explosion-localizer-500x500.jpg","до 92","520 × 520 × 340"],
  [2001007,"Локализатор взрыва «Фонтан-2» 20У",155500,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-20u","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-2%2020%D1%83/fontan-2-20u-explosion-localizer-500x500.jpg","до 92","620 × 520 × 340"],
  [2001008,"Локализатор взрыва «Фонтан-2» 50М",196800,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-2-50m","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-2%2050%D0%BC/fontan-2-50m-explosion-localizer-500x500.jpg","до 455","870 × 870 × 600"],
  [2001009,"Авиационный локализатор взрыва «Фонтан-4»",237150,"https://holse-group.ru/lokalizatory-vzryva/aviacionnyj-lokalizator-vzryva-fontan-4","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-4/fontan-4-aviation-explosion-localizer-500x500.jpg","до 10 / до 15",null],
  [2001010,"Локализатор взрыва «Фонтан-1» 50К",248800,"https://holse-group.ru/lokalizatory-vzryva/lokalizator-vzryva-fontan-1-50k","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-1%2050%D0%BA/fontan-1-50k-explosion-localizer-500x500.jpg","до 455","750 × 1000 × 600"],
  [2001011,"Противоосколочное одеяло «Уют»",262900,"https://holse-group.ru/lokalizatory-vzryva/protivooskolochnoe-odeyalo-uyut","https://holse-group.ru/image/cache/catalog/%D0%BF%D1%80%D0%BE%D1%82%D0%B8%D0%B2%D0%BE%D0%BE%D1%81%D0%BA%D0%BE%D0%BB%D0%BE%D1%87%D0%BD%D0%BE%D0%B5%20%D0%BE%D0%B4%D0%B5%D1%8F%D0%BB%D0%BE%20%D1%83%D1%8E%D1%82/uyut-anti-fragmentation-blanket-500x500.jpg",null,"1970 × 1550"],
  [2001012,"Авиационный локализатор взрыва «Фонтан-3» МК-2000",476650,"https://holse-group.ru/lokalizatory-vzryva/aviacionnyj-lokalizator-vzryva-fontan-3-mk-2000","https://holse-group.ru/image/cache/catalog/%D1%84%D0%BE%D0%BD%D1%82%D0%B0%D0%BD-3%20%D0%BC%D0%BA-2000/fontan-3-mk-2000-aviation-explosion-localizer-500x500.jpg","до 18",null],
];

export const securityProducts = securityRows.map(([id,name,price,sourceUrl,image,volume,size])=>{
  const barrier = id===2000537;
  const blanket = id===2001011;
  const category = barrier ? 'Автозаградители' : 'Локализаторы взрыва';
  const type = barrier ? 'Переносное заграждение' : blanket ? 'Противоосколочное одеяло'
    : name.startsWith('Авиационный') ? 'Авиационный локализатор'
    : name.includes('Фонтан-1') ? 'Контейнер' : 'Накрывной локализатор';
  const facts=[{key:'type',label:'Тип изделия',value:type}];
  if(volume) facts.push({key:'volume',label:'Объём полости',value:volume+' дм³'});
  if(size) facts.push({key:'size',label:blanket?'Размер одеяла':'Размер полости',value:size+' мм'});
  if(barrier) facts.push(
    {key:'length',label:'Длина заграждения',value:'6 м'},
    {key:'weight',label:'Масса',value:'около 22 кг'},
    {key:'size',label:'Размер пенала',value:'645 × 400 × 110 мм'},
    {key:'temperature',label:'Рабочая температура',value:'от −60 до +50 °C'}
  );
  const description = barrier ? 'Переносное автомобильное заграждение для контроля въезда на охраняемую территорию. В сложенном виде образует пенал с ручкой для переноски.'
    : blanket ? 'Защитное одеяло для снижения воздействия осколков. Размер полотна — 1970 × 1550 мм.'
    : type+' серии «Фонтан» для ограничения воздействия ударной волны и осколков. Объём внутренней полости — '+volume+' дм³.';
  return {id,name,price,sourceUrl,image,images:[image],source:barrier?'bron_zaschita':'holse_group',
    category,categories:['Спецсредства для ЧОП',category],securityGroup:barrier?'auto-barriers':'blast-localizers',
    currency:'RUB',brand:'',sku:String(id),oldPrice:null,description,preview:description,facts,
    properties:facts.map(({label,value})=>({name:label,value})),box:[]};
});
