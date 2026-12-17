"""Build workbook payloads from the completed public catalog crawl."""
import json,csv,re,collections,hashlib
from pathlib import Path
R=Path(__file__).resolve().parents[1]
O=R/'outputs/drones_russia'
products=json.loads((O/'products.json').read_text())
urlmap={u:p for p in products for u in [p['url'],p['requested_url']]}
ids={p['id']:p for p in products}
parent={p['id']:p['id'] for p in products}
def find(x):
 while parent[x]!=x:parent[x]=parent[parent[x]];x=parent[x]
 return x
def union(a,b):
 a,b=find(a),find(b)
 if a!=b:parent[max(a,b,key=lambda x:int(x))]=min(a,b,key=lambda x:int(x))
for p in products:
 for k in p['kit_variants']:
  if k['url'] in urlmap:union(p['id'],urlmap[k['url']]['id'])
groups=collections.defaultdict(list)
for p in products:groups[find(p['id'])].append(p['id'])
groupid={i:'DR-G-'+min(v,key=int) for v in groups.values() if len(v)>1 for i in v}
native=[o for p in products for o in p.get('native_offers',[])]
for o in native:groupid[o['id']]='DR-O-'+o['parent_id']
unresolved=[];issues=[]
def target(u):return urlmap.get(u,{})
def quantity(raw):
 m=re.fullmatch(r'[xхXХ×]?\s*(\d+)',raw.strip());return int(m[1]) if m else None
def no_undefined(s):return '' if isinstance(s,str) and s.endswith('/undefined') else s
def local(u):
 if not u or u.endswith('/undefined'):return ''
 from urllib.parse import urlparse
 ext=Path(urlparse(u).path).suffix or '.img'
 name=hashlib.sha256(u.encode()).hexdigest()[:20]+ext
 f=O/'images'/name
 return 'outputs/drones_russia/images/'+name if f.exists() and f.stat().st_size else ''

main_h=['ID товара','Название','Группа комплектаций','Артикул / SKU','Категории','Цена','Валюта','Старая цена','Наличие','Краткое описание','Описание','Характеристики — текст','В коробке — текст','Совместимость — из характеристик','Доставка','URL','Slug','Изображения — URL','Изображения — скачанные файлы','Видео — URL','Документы — URL','SEO title','SEO description','SEO keywords','Описание HTML','Получено UTC','Примечание','Торговые предложения JSON']
variant_h=['Группа комплектаций','ID исходной карточки','ID варианта','Название варианта в переключателе','Цена в переключателе','Валюта','Порядок','Текущий вариант','URL варианта','Изображение варианта — URL','Изображение — скачанный файл','URL исходной карточки']
box_h=['ID товара','Название товара','Порядок','Компонент','Количество — текст источника','Количество — число','Изображение компонента — URL','Изображение — скачанный файл','URL карточки']
compare_h=['Группа комплектаций','ID исходной карточки','ID сравниваемого варианта','Название варианта в сравнении','Цена в сравнении','Порядок варианта','Порядок компонента','Компонент','Значение источника','Количество — число','Включение в комплект','Изображение компонента — URL','Изображение — скачанный файл','URL варианта','URL исходной карточки']
related_h=['ID исходной карточки','Тип блока на сайте','ID связанного товара','Название связанного товара','Цена связанного товара','Валюта','Порядок в блоке','URL связанного товара','URL исходной карточки']
main=[];variants=[];boxes=[];compares=[];related=[];groupsrows=[];image_rows=[];offer_rows=[]
for p in products:
 ident=p['id'];gid=groupid.get(ident,'')
 source_note=[]
 if not p['description']:source_note.append('Отдельное описание отсутствует в HTML карточки.')
 if not p['characteristics']:source_note.append('Отдельный блок характеристик отсутствует.')
 if not p['box']:source_note.append('Блок «В коробке» не заполнен; состав из повествования автоматически не выводился.')
 if any(im.get('error') for im in p['images']):source_note.append('Часть изображений не скачана; исходные URL сохранены.')
 compat='\n'.join(x['name']+': '+x['value'] for x in p['properties'] if re.search('совмест|подходит',x['name'],re.I))
 if ident=='2956':source_note.append('В источнике разные времена работы: 5 ч в повествовании, до 6,5 ч в ключевых параметрах и 900 мин в характеристиках. Сохранены без исправления.')
 main.append([ident,p['name'],gid,p['sku'],' / '.join(c['name'] for c in p['categories']),p['price'],p['currency'],p['old_price'],p['availability'].split('/')[-1],p['preview'],p['description'],p['characteristics'],'\n'.join(x['name']+(' — '+x['quantity_text'] if x['quantity_text'] else '') for x in p['box']),compat,p['delivery'],p['url'],p['slug'],'\n'.join(im['source_url'] for im in p['images']),'\n'.join(local(im['source_url']) for im in p['images'] if local(im['source_url'])),'\n'.join(no_undefined(u) for u in p['media'] if no_undefined(u)),'\n'.join(f['url'] for f in p['files']),p['seo']['title'],p['seo']['description'],p['seo']['keywords'],p['description_html'],p['fetched_at'],' '.join(source_note)])
 main[-1].append(json.dumps(p['offers'],ensure_ascii=False) if p['offers'] else '')
 for ix,im in enumerate(p['images'],1):
  image_rows.append([ident,ix,im['role'],im['alt'],im['source_url'],local(im['source_url']),im.get('error',''),p['url']])
 for k in p['kit_variants']:
  if p.get('native_offers'):continue
  t=target(k['url']);target_url=k['url']
  if not target_url and len(p['offers'])==1 and str(p['offers'][0]['ID'])==ident:
   t=p;target_url=p['url']
  tid=t.get('id','')
  if not tid:unresolved.append({'source':ident,'type':'kit','url':k['url']})
  variants.append([gid,ident,tid,k['name'],k['price'],p['currency'],k['order'],tid==ident,target_url,no_undefined(k['image_url']),local(k['image_url']),p['url']])
 for b in p['box']:
  boxes.append([ident,p['name'],b['order'],b['name'],b['quantity_text'],quantity(b['quantity_text']),no_undefined(b['image_url']),local(b['image_url']),p['url']])
 for c in p['comparison_columns']:
  t=target(c['url']);tid=t.get('id','')
  if not tid:unresolved.append({'source':ident,'type':'comparison','url':c['url'],'name':c['name']})
  for item in p['comparison']:
   ix=c['order']-1;raw=item['values'][ix] if ix<len(item['values']) else ''
   q=quantity(raw);state='Нет в комплекте' if raw in ['–','—','-'] else 'В комплекте' if q is not None and q>0 else 'Не указано' if not raw else 'По тексту источника'
   compares.append([gid,ident,tid,c['name'],c['price'],c['order'],item['order'],item['name'],raw,q,state,no_undefined(item['image_url']),local(item['image_url']),c['url'],p['url']])
   if tid==ident:
    actual=next((b for b in p['box'] if b['name']==item['name']),None)
    if actual and quantity(actual['quantity_text']) is not None and q is not None and quantity(actual['quantity_text'])!=q:
     issues.append({'id':ident,'component':item['name'],'box':actual['quantity_text'],'comparison':raw,'url':p['url']})
 for rel in p['relations']:
  t=target(rel['url']);tid=t.get('id',rel.get('target_id',''))
  if not t:unresolved.append({'source':ident,'type':'relation','url':rel['url']})
  related.append([ident,rel['type'],tid,rel['name'],t.get('price'),t.get('currency',''),rel['order'],rel['url'],p['url']])
for root,members in groups.items():
 if len(members)<2:continue
 gid=groupid[members[0]]
 for i in sorted(members,key=int):groupsrows.append([gid,i,ids[i]['name'],ids[i]['price'],ids[i]['currency'],ids[i]['url']])
for o in native:
 gid=groupid[o['id']];u=o['offer_url'] or o['requested_url'];name=o['offer_name'] or o['name']
 variants.append([gid,o['parent_id'],o['id'],name,o['price'],o['currency'],o['order'],o['id']==o['parent_id'],u,o['images'][0]['source_url'] if o['images'] else '',local(o['images'][0]['source_url']) if o['images'] else '',o['parent_url']])
 groupsrows.append([gid,o['id'],name,o['price'],o['currency'],u])
 offer_rows.append([o['parent_id'],o['id'],name,o['sku'],o['price'],o['currency'],o['order'],bool(o['can_buy']),u,o['characteristics'],o['description'],'\n'.join(i['source_url'] for i in o['images']),'\n'.join(local(i['source_url']) for i in o['images'] if local(i['source_url'])),json.dumps(o['tree'],ensure_ascii=False),o['parent_url'],o.get('linked_product_id',''),o.get('source_note','')])
 if o['id']!=o['parent_id']:
  for ix,im in enumerate(o['images'],1):image_rows.append([o['id'],ix,im['role'],im['alt'],im['source_url'],local(im['source_url']),im.get('error',''),o['requested_url']])

crawl=json.loads((O/'crawl-report.json').read_text());imgs=json.loads((O/'image-report.json').read_text())
report={'products':len(products),'products_with_kit_selector':sum(bool(p['kit_variants']) for p in products),'native_offer_parents':sum(bool(p.get('native_offers')) for p in products),'native_offer_count':len(native),'kit_groups':len(set(groupid.values())),'variant_links':len(variants),'box_rows':len(boxes),'comparison_rows':len(compares),'related_links':len(related),'comparison_box_discrepancies':issues,'unresolved_links':unresolved,'page_errors':crawl['errors'],'nonproducts':crawl['nonproducts'],'images':imgs,'missing_description':sum(not p['description'] for p in products),'missing_characteristics':sum(not p['characteristics'] for p in products)}
summary=[['Выгрузка drones-russia.ru',''],['Источник','https://drones-russia.ru/'],['Товары',len(products)],['Карточки с переключателем комплектаций',report['products_with_kit_selector']],['Группы комплектаций',report['kit_groups']],['Связи вариантов',len(variants)],['Строки сравнения комплектаций',len(compares)],['Компоненты в блоках «В коробке»',len(boxes)],['Аксессуары, запчасти и рекомендации',len(related)],['Скачанные уникальные изображения',imgs['downloaded']],['Ошибки загрузки страниц',len(crawl['errors'])],['Ошибки загрузки изображений',len(imgs['errors'])],['Не разрешённые ссылки на товары',len(unresolved)],['Сверка состава коробки и сравнения',str(len(issues))+' расхождений количества при точном совпадении названий. Подробности ниже.'],['Как связаны комплектации','На сайте это самостоятельные карточки с собственными ID, URL и ценами. Лист «Варианты» сохраняет направленные связи и порядок переключателя. Лист «Группы» объединяет карточки только по явным связям сайта.'],['Сравнение','Лист «Сравнение» сохраняет матрицу комплектаций: исходная карточка → вариант → компонент → количество. Знак «–» сохранён и означает отсутствие компонента. Пустое значение не заменено нулём.'],['Разделение блоков','«В коробке», сравнение комплектаций и аксессуары — разные структуры. Рекомендации не считаются совместимыми товарами автоматически.'],['Характеристики','Технические свойства сохранены текстом в одной ячейке. Описание и состав коробки находятся отдельно. HTML описания также сохранён.'],['Изображения','Скачаны опубликованные изображения галереи, описания и компонентов комплектов. URL сохраняют размер, предоставленный сайтом; оригинал до обработки сервером не гарантируется. Файлы лежат в папке images рядом с таблицей.'],['Актуальность','Цены, наличие, относительные сроки доставки и рекомендации — снимок сайта на дату загрузки. Достоверность заявлений магазина не проверялась по производителям.'],['Важный пример','У «Булат v.4» расходятся времена работы: 5 часов, до 6,5 часа и 900 минут. Поля сохранены по источнику.'],['Восстановление карточки','Используйте Товары для текста/галереи/цены; Варианты для переключателя; Сравнение для модального окна; В коробке для состава; Связанные товары для аксессуаров и рекомендаций. Программный интерфейс сайта этой выгрузкой не создаётся.']]
for e in crawl['errors']:summary.append(['Ошибка страницы',json.dumps(e,ensure_ascii=False)])
for e in unresolved:summary.append(['Ссылка без товара',json.dumps(e,ensure_ascii=False)])
for e in issues:summary.append(['Расхождение количества',f"ID {e['id']}: {e['component']} — в коробке {e['box']}, сравнение {e['comparison']}. {e['url']}"])
issue_ids={e['id'] for e in issues}
for row in main:
 if row[0] in issue_ids:row[26]+=' В блоках «В коробке» и «Сравнение» есть расхождения количества; подробности на листе «О выгрузке».'
summary.append(['Варианты внутри страницы',f"{len(native)} торговых предложений в {report['native_offer_parents']} карточках дополнительно извлечены через публичный выбор oid. Это варианты одной карточки, а не новые карточки каталога. Подробности на листе «Торговые предложения»."])
for o in native:
 if o.get('source_note'):summary.append(['Особенность торгового предложения',f"ID {o['id']}: {o['source_note']} {o['requested_url']}"])
for e in imgs['errors']:summary.append(['Недоступное изображение',e['url']+' — '+e['error']])
datasets=[{'name':'Товары','headers':main_h,'rows':main,'widths':[16,56,22,22,42,16,12,16,20,75,100,95,75,60,90,65,45,75,75,65,65,70,90,50,100,28,95,90],'preview':'A4:F8'},
 {'name':'Варианты','headers':variant_h,'rows':variants,'widths':[22,20,20,65,20,12,12,18,70,70,65,70],'preview':'A4:H9'},
 {'name':'Группы','headers':['Группа комплектаций','ID товара','Название','Цена','Валюта','URL'],'rows':groupsrows,'widths':[22,18,70,18,12,70],'preview':'A4:F9'},
 {'name':'Сравнение','headers':compare_h,'rows':compares,'widths':[22,20,20,62,18,16,18,58,22,18,25,70,65,70,70],'preview':'B4:K10'},
 {'name':'В коробке','headers':box_h,'rows':boxes,'widths':[18,60,14,60,24,20,70,65,70],'preview':'A4:F9'},
 {'name':'Связанные товары','headers':related_h,'rows':related,'widths':[20,32,22,65,20,12,20,70,70],'preview':'A4:G9'},
 {'name':'Изображения','headers':['ID товара','Порядок','Роль','Alt','URL изображения','Скачанный файл','Ошибка скачивания','URL карточки'],'rows':image_rows,'widths':[18,12,20,65,85,80,65,70],'preview':'A4:F8'},
 {'name':'Торговые предложения','headers':['ID исходной карточки','ID предложения','Название предложения','Артикул / SKU','Цена','Валюта','Порядок','Можно купить — по источнику','URL предложения','Характеристики — текст','Описание','Изображения — URL','Изображения — файлы','Дерево свойств JSON','URL исходной карточки','ID отдельной карточки после перехода','Примечание источника'],'rows':offer_rows,'widths':[20,20,70,24,18,14,14,24,80,90,90,80,80,60,80,22,100],'preview':'A4:H9'}]
for ds in datasets:
 assert all(len(r)==len(ds['headers']) for r in ds['rows']),ds['name']
 for r in ds['rows']:
  for v in r:
   if isinstance(v,str) and len(v)>32767:raise ValueError(f"Excel cell limit {ds['name']} {len(v)}")
with (O/'products.csv').open('w',encoding='utf-8-sig',newline='') as f:w=csv.writer(f);w.writerow(main_h);w.writerows(main)
(O/'table-data.json').write_text(json.dumps({'datasets':datasets,'summary':summary},ensure_ascii=False))
(O/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ['images','comparison_box_discrepancies','unresolved_links']},ensure_ascii=False))
