// Shared matching for live suggestions and the full catalogue.
export function normalizeSearch(value){
  return String(value??'').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ')
    .replace(/\b(?:mavik|mavick)\b/g,'mavic')
    .replace(/(^|\s)(?:мавик|мэвик)(?=\s|$)/g,'$1mavic')
    .replace(/(^|\s)джиай(?=\s|$)/g,'$1dji');
}
export function searchProducts(items,query){
  const phrase=normalizeSearch(query);if(!phrase)return [...items];
  const tokens=phrase.split(' ');
  return items.map((product,index)=>{
    const title=normalizeSearch(product.name),sku=normalizeSearch(product.sku);
    const titleWords=title.split(' ');
    const extra=normalizeSearch([product.brand,...(product.categories||[])].join(' '));
    const all=[title,sku,extra,...(product.alternateSkus||[])].join(' ');
    if(!tokens.every(token=>all.includes(token)))return null;
    const coverage=60*tokens.filter(token=>titleWords.some(word=>word.startsWith(token))).length/Math.max(titleWords.length,1);
    const score=coverage+(title===phrase?1000:0)+(sku===phrase?900:0)+(title.startsWith(phrase)?300:0)+(title.includes(phrase)?150:0)+tokens.reduce((sum,token)=>sum+(titleWords.some(word=>word.startsWith(token))?30:title.includes(token)?15:2),0);
    return {product,index,score};
  }).filter(Boolean).sort((a,b)=>b.score-a.score||a.index-b.index).map(result=>result.product);
}

// Navigation uses the full inventory. Keep direct matches above incidental mentions.
export const securityGroups = [
  ['Автозаградители', /авто ?заградител/],
  ['Сеткомёт «Паук»', /сеткомет .*паук/],
  ['Средство сковывания движения «Невод-М»', /невод м(?: |$)/],
  ['Щит «Пионер»', /щит .*пионер/],
  ['Бронепапки', /броне ?папк/],
];

export function navigationCollections(items, isAccessory) {
  const rules = [
    ['featured-detectors', 'Детекторы БПЛА', /детектор/i],
    ['featured-quadcopters', 'Квадрокоптеры', /квадр[оа][ -]?копт[еёо]р|quadcopter/i],
    ['suppressors', 'Подавители дронов', /подавител/i],
    ['reb', 'Станции РЭБ', /рэб/i],
    ['incubators', 'Инкубаторы', /инкубатор/i],
  ];
  const entries = rules.map(([id,title,pattern]) => ({id,title,pattern,buckets:[[],[],[],[],[],[]], accessoryIds:new Set()}));
  for (const item of items) {
    const categories = (item.categories || []).map(label => label.replace(/^все\s+/i,''));
    const description = [item.preview,item.description].join(' ');
    const accessory = isAccessory(item);
    for (const {pattern,buckets,accessoryIds} of entries) {
      const first = text => text.search(pattern) === 0;
      const rank = first(item.name) || categories.some(first) ? 0
        : pattern.test(item.name) || categories.some(label => pattern.test(label)) ? 1
        : pattern.test(description) ? 2 : -1;
      if (rank < 0) continue;
      if (accessory) accessoryIds.add(item.id);
      buckets[rank + (accessory ? 3 : 0)].push(item.id);
    }
  }
  const collections = entries.map(({id,title,buckets,accessoryIds}) => [id,{title,ids:buckets.flat(),accessoryIds}]);
  const ids = items.filter(item => {
    const name = normalizeSearch(item.name);
    return Boolean(item.securityGroup) || item.category==='Локализаторы взрыва' ||
      item.category==='Бронепапки' || securityGroups.some(([,pattern]) => pattern.test(name));
  }).map(item=>item.id);
  collections.push(['chop',{title:'Спецсредства для ЧОП',ids}]);
  return collections;
}
