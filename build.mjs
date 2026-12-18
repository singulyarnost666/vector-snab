import fs from 'node:fs';
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync('dist',{recursive:true});
const css=fs.readFileSync('style.css','utf8');
const data=['catalog-data.js','catalog-general.js','security-products.js','drone-arms.js','inventory.js']
  .map(file=>fs.readFileSync(file,'utf8').replace(/^import .*?;\n/gm,'').replaceAll('export const ', 'const '))
  .join('\n');
const locationCode=fs.readFileSync('location.js','utf8').replaceAll('export ','');
const searchCode=fs.readFileSync('search.js','utf8').replaceAll('export ','');
const detailCode=fs.readFileSync('product-details.js','utf8').replaceAll('export ','');
const requestCode=fs.readFileSync('requests.js','utf8').replaceAll('export ','');
const store=fs.readFileSync('store.js','utf8').replace(/^import .*?;\n/gm,'').replaceAll('export ','');
const mobileCode=fs.readFileSync('mobile.js','utf8').replaceAll('export ','');
const app=fs.readFileSync('app.js','utf8').replace(/^import .*?;\n/gm,'');
const html=fs.readFileSync('index.html','utf8').replace('<link rel="stylesheet" href="/style.css">',()=>`<style>${css}</style>`).replace('<link rel="stylesheet" href="/mobile.css" media="(max-width: 767px)">',()=>'<style media="(max-width: 767px)">'+fs.readFileSync('mobile.css','utf8')+'</style>').replace('<script type="module" src="/app.js"></script>',()=>`<script type="module">${data}\n${store}\n${locationCode}\n${searchCode}\n${detailCode}\n${requestCode}\n${mobileCode}\n${app}</script>`);
fs.writeFileSync('dist/index.html',html);
fs.cpSync('assets','dist/assets',{recursive:true});
console.log('Built standalone dist/index.html');
