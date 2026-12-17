// Offline city matching: browser coordinates are never sent to this application server.
export const cities = [
  {name:'Москва',inCity:'Москве',lat:55.76,lon:37.62},
  {name:'Санкт-Петербург',inCity:'Санкт-Петербурге',lat:59.94,lon:30.31},
  {name:'Казань',inCity:'Казани',lat:55.79,lon:49.12},
  {name:'Нижний Новгород',inCity:'Нижнем Новгороде',lat:56.33,lon:44.01},
  {name:'Екатеринбург',inCity:'Екатеринбурге',lat:56.84,lon:60.61},
  {name:'Новосибирск',inCity:'Новосибирске',lat:55.03,lon:82.92},
  {name:'Краснодар',inCity:'Краснодаре',lat:45.04,lon:38.98},
  {name:'Ростов-на-Дону',inCity:'Ростове-на-Дону',lat:47.24,lon:39.7},
  {name:'Самара',inCity:'Самаре',lat:53.2,lon:50.1},
  {name:'Уфа',inCity:'Уфе',lat:54.74,lon:55.96},
  {name:'Пермь',inCity:'Перми',lat:58.01,lon:56.25},
  {name:'Челябинск',inCity:'Челябинске',lat:55.16,lon:61.4},
  {name:'Воронеж',inCity:'Воронеже',lat:51.67,lon:39.18},
  {name:'Волгоград',inCity:'Волгограде',lat:48.71,lon:44.51},
  {name:'Красноярск',inCity:'Красноярске',lat:56.02,lon:92.87},
  {name:'Омск',inCity:'Омске',lat:54.99,lon:73.37},
  {name:'Тюмень',inCity:'Тюмени',lat:57.15,lon:65.53},
  {name:'Саратов',inCity:'Саратове',lat:51.53,lon:46.03},
  {name:'Тольятти',inCity:'Тольятти',lat:53.51,lon:49.42},
  {name:'Ижевск',inCity:'Ижевске',lat:56.85,lon:53.2},
  {name:'Сочи',inCity:'Сочи',lat:43.6,lon:39.73},
  {name:'Калининград',inCity:'Калининграде',lat:54.71,lon:20.51},
  {name:'Иркутск',inCity:'Иркутске',lat:52.29,lon:104.28},
  {name:'Хабаровск',inCity:'Хабаровске',lat:48.48,lon:135.08},
  {name:'Владивосток',inCity:'Владивостоке',lat:43.12,lon:131.89},
];
export function nearestCity(latitude,longitude,accuracy=0){
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude < -90||latitude > 90||longitude < -180||longitude > 180||accuracy>25000)return null;
  const rad=n=>n*Math.PI/180;
  const distances=cities.map(city=>{const a=Math.sin(rad(city.lat-latitude)/2)**2+Math.cos(rad(latitude))*Math.cos(rad(city.lat))*Math.sin(rad(city.lon-longitude)/2)**2;return {city,distance:6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))};});
  distances.sort((a,b)=>a.distance-b.distance);
  return distances[0].distance<=35?distances[0].city:null;
}
export function readCity(){try{const saved=JSON.parse(localStorage.getItem('droney-city')||'null');if(saved&&typeof saved.name==='string'&&saved.name.trim().length>=2&&saved.name.trim().length<=60){const known=cities.find(c=>c.name.toLocaleLowerCase('ru')===saved.name.trim().toLocaleLowerCase('ru'));return known||{name:saved.name.trim(),inCity:''};}}catch{}return null;}
export function persistCity(city){try{localStorage.setItem('droney-city',JSON.stringify({name:city.name}));}catch{}}
