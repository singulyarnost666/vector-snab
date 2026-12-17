"""Merge the supplied XLSX, preserving exact model/variant identities and local IDs."""
from pathlib import Path
import collections, json, re, shutil, unicodedata, zipfile, xml.etree.ElementTree as E
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'product-parser/outputs/drones_russia/products.xlsx'
BASE=ROOT/'data/catalog-before-drones-russia.js'
NS={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def sheets():
 result={}
 with zipfile.ZipFile(SOURCE) as z:
  strings=[]
  if 'xl/sharedStrings.xml' in z.namelist(): strings=[''.join(e.itertext()) for e in E.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',NS)]
  book=E.fromstring(z.read('xl/workbook.xml'));rels={x.attrib['Id']:x.attrib['Target'] for x in E.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
  for sheet in book.find('m:sheets',NS):
   target=rels[sheet.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']];target=target.lstrip('/') if target.startswith('/') else 'xl/'+target
   rows=[];headers=None
   for row in E.fromstring(z.read(target)).findall('m:sheetData/m:row',NS):
    cells={}
    for c in row:
     v=c.find('m:v',NS);value=(v.text or '') if v is not None else ''.join(c.itertext())
     if c.attrib.get('t')=='s':value=strings[int(value)]
     cells[re.sub(r'\d','',c.attrib['r'])]=value
    if cells.get('A') in ['ID товара','Группа комплектаций','ID исходной карточки'] and headers is None:headers=cells;continue
    if headers and cells:rows.append({**{label:cells.get(col,'') for col,label in headers.items()},'_row':int(row.attrib['r'])})
   result[sheet.attrib['name']]=rows
 return result

def clean(s):
 s=unicodedata.normalize('NFKC',s).casefold().replace('ё','е').replace('мatrice','matrice')
 s=re.sub(r'[^\w]+',' ',s);s=re.sub(r'\b(радиоуправляемый|квадрокоптер|для|дрона|дронов|комплект|аксессуаров)\b',' ',s)
 return ' '.join(s.split())
def num(v):
 try:x=float(str(v).replace(',','.'));return int(x) if x.is_integer() and x>0 else x if x>0 else None
 except (ValueError,TypeError):return None

datasets=sheets();old=json.loads(BASE.read_text().split('export const importedProducts = ')[1].rsplit(';',1)[0]);rows=datasets['Товары'];assert len(rows)==2746
old_by_key=collections.defaultdict(list)
for p in old:old_by_key[clean(p['name'])].append(p)
# Reviewed equivalences: exact same model/revision, with wording differences only.
overrides={34169:'3892',34153:'3893',34161:'3894',22763:'2761',34245:'1444',34194:'3899',33846:'8461'}
new_by_source={r['ID товара']:r for r in rows};idmap={};replaced={};match_report=[];used_old=set()
for row in rows:
 matches=old_by_key.get(clean(row['Название']),[])+[p for p in old if overrides.get(p['id'])==row['ID товара']]
 matches=list({p['id']:p for p in matches}.values());matches=[p for p in matches if p['id'] not in used_old]
 site_id=matches[0]['id'] if matches else 1000000+int(row['ID товара']);idmap[row['ID товара']]=site_id
 for p in matches:
  used_old.add(p['id']);replaced[p['id']]=site_id;match_report.append({'oldId':p['id'],'newId':site_id,'sourceId':row['ID товара'],'oldName':p['name'],'newName':row['Название'],'method':'reviewed equivalence' if p['id'] in overrides else 'normalized exact model and configuration'})
output=ROOT/'assets/products/drones-russia';output.mkdir(parents=True,exist_ok=True);copied=set();missing=[]
def local_image(value):
 if not value:return ''
 source=ROOT/'product-parser'/value
 if not source.resolve().is_relative_to((SOURCE.parent/'images').resolve()):raise ValueError('Unsafe image path '+value)
 if not source.is_file():missing.append(value);return ''
 if source.suffix.lower() not in {'.png','.jpg','.jpeg','.webp','.avif','.gif'}:return ''
 if source.name not in copied:shutil.copy2(source,output/source.name);copied.add(source.name)
 return './assets/products/drones-russia/'+source.name

def parse_properties(value):
 out=[]
 for line in value.splitlines():
  if ':' in line:
   name,val=line.split(':',1)
   if name.strip() and val.strip():out.append({'name':name.strip(),'value':val.strip()})
 return out
brands=['DJI','Autel','Chasing','BETAFPV','iFlight','GEPRC','Hubsan','FIMI','Flywoo','DarwinFPV','ToolkitRC','Antigravity','Radiomaster','Skyzone','Insta360','GoPro','Foxeer','RunCam','Caddx','HGLRC']
imported=[]
for row in rows:
 categories=[x.strip() for x in row['Категории'].split(' / ') if x.strip()];images=list(dict.fromkeys(filter(None,(local_image(x) for x in row['Изображения — скачанные файлы'].splitlines()))));sid=row['ID товара']
 properties=parse_properties(row['Характеристики — текст']);brand=next((v['value'] for v in properties if v['name'].lower() in ['бренд','производитель']),None) or next((b for b in brands if re.search(r'(?<!\w)'+re.escape(b)+r'(?!\w)',row['Название'],re.I)),'')
 imported.append({'id':idmap[sid],'sourceId':sid,'source':'drones_russia','name':row['Название'],'sku':row['Артикул / SKU'],'categories':categories,'category':categories[-1] if categories else 'Другое','price':num(row['Цена']),'oldPrice':num(row['Старая цена']),'currency':row['Валюта'] or 'RUB','brand':brand,'description':row['Описание'],'preview':row['Краткое описание'],'properties':properties,'characteristicsText':row['Характеристики — текст'],'box':[],'contentsText':row['В коробке — текст'],'compatibilityText':row['Совместимость — из характеристик'],'sourceAvailability':row['Наличие'],'sourceDelivery':row['Доставка'],'sourceUrl':row['URL'],'slug':row['Slug'],'sourceRow':row['_row'],'variantGroup':row['Группа комплектаций'],'variants':[],'kitComparison':[],'image':images[0] if images else './assets/product-placeholder.svg','images':images,'weight':None,'flight':None,'range':None,'resolution':None})
by_id={p['sourceId']:p for p in imported}
# Workbook-native offer IDs with a query-string represent distinct purchasable variants.
for row in datasets['Торговые предложения']:
 source_id=row['ID предложения'];parent=by_id.get(row['ID исходной карточки'])
 if not parent:continue
 if source_id not in by_id:
  offer={**parent,'id':1000000+int(source_id),'sourceId':source_id,'name':row['Название предложения'] or parent['name']+' — вариант '+source_id,'price':num(row['Цена']),'sku':row['Артикул / SKU'],'sourceUrl':row['URL предложения'],'properties':parse_properties(row['Характеристики — текст']),'description':row['Описание'] or parent['description'],'variants':[],'kitComparison':[],'box':[]}
  images=list(filter(None,(local_image(x) for x in row['Изображения — файлы'].splitlines())))
  if images:offer.update(images=images,image=images[0])
  imported.append(offer);by_id[source_id]=offer;idmap[source_id]=offer['id']
 url=row['URL предложения'];base=row['URL исходной карточки'];parent['variantGroup']=parent['variantGroup'] or 'offer-'+row['ID исходной карточки']
 if source_id in by_id:by_id[source_id]['variantGroup']=parent['variantGroup']
 for item in [parent,by_id[source_id]]:
  if not any(v['id']==idmap[source_id] for v in item['variants']):item['variants'].append({'id':idmap[source_id],'name':row['Название предложения'] or parent['name']+' — вариант '+source_id,'price':num(row['Цена']),'order':int(row['Порядок'] or 1)})
for row in datasets['В коробке']:
 p=by_id.get(row['ID товара'])
 if p:p['box'].append({'name':row['Компонент'],'quantity':row['Количество — текст источника'],'quantityNumber':num(row['Количество — число']),'image':local_image(row['Изображение — скачанный файл']),'order':int(row['Порядок'] or 0)})
for row in datasets['Варианты']:
 p=by_id.get(row['ID исходной карточки']);target=idmap.get(row['ID варианта'])
 if p and target and not any(v['id']==target for v in p['variants']):p['variants'].append({'id':target,'name':row['Название варианта в переключателе'],'price':num(row['Цена в переключателе']),'image':local_image(row['Изображение — скачанный файл']),'order':int(row['Порядок'] or 0)})
# Complete shared groups to ensure all siblings remain reachable even from an offer-only page.
groups=collections.defaultdict(list)
for p in imported:
 if p['variantGroup']:groups[p['variantGroup']].append(p)
for members in groups.values():
 for p in members:
  for sibling in members:
   if not any(v['id']==sibling['id'] for v in p['variants']):p['variants'].append({'id':sibling['id'],'name':sibling['name'],'price':sibling['price'],'image':sibling['image'],'order':len(p['variants'])+1})
for row in datasets['Сравнение']:
 p=by_id.get(row['ID исходной карточки']);target=idmap.get(row['ID сравниваемого варианта'])
 if p and target:p['kitComparison'].append({'variantId':target,'variantName':row['Название варианта в сравнении'],'component':row['Компонент'],'value':row['Значение источника'],'quantity':num(row['Количество — число']),'inclusion':row['Включение в комплект'],'image':local_image(row['Изображение — скачанный файл']),'order':int(row['Порядок компонента'] or 0)})
# Store prices override the supplier spreadsheet for these exact source IDs.
retail_prices = {
 '9434': 89_700,   # Диспетчер 835+
 '9926': 110_000,  # АЛДАН 12
 '4539': 148_000,  # Mavic 3 (Тушка)
 '4533': 157_000,  # Mavic 3 Classic (Тушка)
 '4544': 175_000,  # Mavic 4 Pro (Тушка)
 '4543': 213_000,  # Mavic 4 Pro (DJI RC 2)
 '4209': 434_000,  # Matrice 4T (Тушка)
 '4541': 280_000,  # Mavic 4 Pro Fly More Combo
 '4542': 315_000,  # Mavic 4 Pro Creator Combo
}
for source_id, price in retail_prices.items():
 by_id[source_id]['price'] = price

for p in imported:
 for variant in p['variants']:
  target=next(item for item in imported if item['id']==variant['id'])
  variant['sourceSelectorPrice']=variant['price'];variant['price']=target['price']
 p['variants'].sort(key=lambda v:v['order']);p['box'].sort(key=lambda b:b['order'])
# Keep old product IDs where a same-model replacement exists; never repurpose another source's raw ID.
merged=imported+[p for p in old if p['id'] not in used_old];assert len({p['id'] for p in merged})==len(merged)
for p in merged:
 if not p['images']:p['images']=[p['image']]
serialized=json.dumps(merged,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026')
(ROOT/'catalog-data.js').write_text('// Merged local XLSX catalog; generated by scripts/import-drones-russia.py.\nexport const importedProducts = '+serialized+';\n')
report={'source':str(SOURCE.relative_to(ROOT)),'newRows':len(rows),'importedSourceRecords':len(imported),'replacedLegacyRecords':len(used_old),'addedRecords':len(imported)-len({m['newId'] for m in match_report}),'retainedLegacyRecords':len(old)-len(used_old),'totalProducts':len(merged),'localImages':len(copied),'missingImages':list(dict.fromkeys(missing)),'productsWithoutGallery':sum(p['image'].endswith('placeholder.svg') for p in imported),'variantGroups':len(groups),'productsWithVariants':sum(len(p['variants'])>1 for p in imported),'productsWithBox':sum(bool(p['box']) for p in imported),'productsWithComparison':sum(bool(p['kitComparison']) for p in imported),'matches':match_report,'legacyAliases':{str(k):v for k,v in replaced.items() if k!=v}}
(ROOT/'catalog-drones-russia-import.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k not in ['matches','missingImages','legacyAliases']},ensure_ascii=False,indent=2));print('Missing files:',len(report['missingImages']))
