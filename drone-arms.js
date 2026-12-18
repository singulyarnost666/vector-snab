const matriceArmRows = [
  ['14531','передний левый','peredniy-levyy',5],
  ['14532','передний правый','peredniy-pravyy',4],
  ['14533','задний правый','zadniy-pravyy',5],
  ['14534','задний левый','zadniy-levyy',4],
];

export const droneArms = matriceArmRows.map(([sku,position,slug,count])=>{
  const id=3000000+Number(sku);
  const name='Луч '+position+' в сборе с мотором для DJI Matrice 4T';
  const description='Запасной луч для DJI Matrice 4T. Расположение — '+position+'. Мотор установлен на луче. Перед заказом сверьте сторону и положение луча на квадрокоптере.';
  const images=Array.from({length:count},(_,i)=>'./assets/products/'+id+'-'+i+'.png');
  const facts=[
    {key:'model',label:'Совместимость',value:'DJI Matrice 4T'},
    {key:'position',label:'Положение',value:position},
    {key:'motor',label:'Мотор',value:'В сборе с лучом'}
  ];
  return {
    id,sku,name,description,preview:description,image:images[0],images,
    price:14900,currency:'RUB',oldPrice:null,brand:'DJI',source:'godrone',
    sourceUrl:'https://godrone.ru/catalog/product/luch-'+slug+'-v-sbore-s-motorom-matrice-4t/',
    category:'Лучи',categories:['Аксессуары и запчасти','Лучи','DJI Matrice 4T'],
    facts,properties:facts.map(({label,value})=>({name:label,value})),box:[{name,quantity:'1 шт.'}]
  };
});
