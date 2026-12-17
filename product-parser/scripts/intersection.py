"""Build an auditable intersection from the two existing exports, offline."""
import collections
import csv
import json
import pathlib
import re
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'outputs/intersection'
OUT.mkdir(parents=True, exist_ok=True)
A = json.loads((ROOT / 'outputs/taktichesky/products.json').read_text())
B = json.loads((ROOT / 'outputs/alkortactical/products.json').read_text())
AA = {p['id']: p for p in A}
BB = {p['id']: p for p in B}
SALES = json.loads((ROOT / 'outputs/alkortactical/sales.json').read_text())

def norm(s):
    return re.sub(r'[^a-zа-я0-9]+', ' ', unicodedata.normalize('NFKC', s).casefold().replace('ё', 'е')).strip()

def pick(prefix):
    found = [p for p in B if p['id'].startswith(prefix)]
    assert len(found) == 1, (prefix, [p['id'] for p in found])
    return found[0]['id']

confirmed = {}
review = {}
def add(a, b, reason, note='', uncertain=False):
    b = pick(b)
    assert a in AA
    key = (a, b)
    item = {'takt_id': a, 'alkor_id': b, 'reason': reason, 'note': note}
    (review if uncertain else confirmed)[key] = item

# Identity is model-specific. Similarity scores are used only to discover candidates,
# never to assert that two different model numbers or product types are identical.
by_name = collections.defaultdict(list)
for b in B:
    by_name[norm(b['name'])].append(b)
for a in A:
    for b in by_name[norm(a['name'])]:
        confirmed[(a['id'], b['id'])] = {'takt_id': a['id'], 'alkor_id': b['id'], 'reason': 'Совпадение полного названия', 'note': ''}

rules = [
 ('35447','detektor-bpla-aldan-12','Алдан 12; совпадает обозначение модели'),
 ('21275','3611-','Булат v4; совпадают модель и версия'),
 ('30059','95959-','Марс; детектор цифровых видеолинков'),
 ('33783','333530508533-','Аккумулятор DJI Mavic 3 Enterprise; 1 штука'),
 ('33783','60642-','Аккумулятор DJI Mavic 3 Enterprise; 1 штука'),
 ('34121','706440507833-','Аккумулятор DJI Mavic 4 Pro'),
 ('34291','200961261773-','Аккумулятор DJI Matrice 4'),
 ('21630','8532-','Квадрокоптер DJI Mavic 3T; тепловизионная версия'),
 ('25962','8643-promyshlennyy','Квадрокоптер DJI Matrice 4T; тепловизионная версия'),
 ('33983','213097004153-','Пульт DJI RC Pro'),
 ('33730','259573192933-','Пульт DJI RC; без Pro'),
 ('4709','12653-','Holosun HS403C; совпадает код модели'),
 ('2718','12653-','Holosun HS403C; совпадает код модели'),
 ('4725','86321-','Holosun HS503R; совпадает код модели'),
 ('4713','2887-','Holosun HS403B; совпадает код модели'),
 ('9818','0755-','Dedal / ДеДал DK-9; вариант написания бренда'),
 ('3625','9537-','PMX-75 Tactical Pro; чёрное исполнение BK / Black'),
 ('3181','56322-radiostanciya','Терек РК-322-2Д; совпадает полный индекс'),
 ('17426','56322-radiostanciya','Терек РК-322-2Д; совпадает полный индекс'),
 ('17433','410041-','Терек РК-501-2Д; совпадает полный индекс'),
 ('21510','7653-','Ромашка-8; 8 каналов, 400 Вт'),
 ('21228','87544-','Капюшон ФПВ-3; совпадает индекс'),
 ('21230','789214-','Капюшон ФПВ-4; совпадает индекс'),
 ('21232','742215-','Капюшон ФПВ-5; совпадает индекс'),
 ('6878','6534-','Гарпия ПРО 120W; совпадают исполнение и мощность'),
 ('22989','57854-','Капюшон ТП 7-100; совпадает индекс'),
 ('21536','43652-','МУ 400-5900 Комплекс Pro; исполнение Pro названо в описании Takt'),
 ('24086','56531-','Зонт XL2; совпадает индекс модели'),
 ('21104','5670-','Ромашка-6; 6 каналов, 300 Вт'),
 ('21101','1440-','Ромашка; 4 канала, 200 Вт'),
 ('34375','5321-','Guide TR450; совпадает код модели'),
 ('34378','0635639-','Sytong AM06-35LRF; АМ / AM — кириллица и латиница'),
 ('34361','88002-teplovizionnyy','Sytong LM02-25LRF; пробел перед LRF не меняет модель'),
 ('18668','5611-teplovizionnyy','iRay Hybrid HYH 50W; совпадает полный индекс'),
 ('18569','88032-','iRay Saim SCL 25W; совпадает полный индекс'),
 ('21451','654821-','Инкубатор 2.0; совпадают модель и версия'),
 ('21451','158742923313-','Инкубатор 2.0; совпадают модель и версия'),
 ('26588','269658153643-','Инкубатор 3.0; полный комплект в двух чемоданах'),
]
for a, b, reason in rules:
    add(a, b, reason)

for key, item in confirmed.items():
    a, b = AA[key[0]], BB[key[1]]
    if key[0] == '21615':
        item['note'] = 'Названия совпадают, но описание Takt также упоминает Cine Premium Combo / DJI RC Pro. Комплектацию нужно сверить.'
    if key[0] == '34375':
        item['note'] = 'В названии Takt дополнительно указан суффикс «75000h»; тексты обоих источников сохранены.'
    if key[0] in ('2718', '4709', '3181', '17426'):
        item['note'] = 'В первой таблице есть другая карточка той же модели. Сохранены обе исходные записи с разными ID.'
    if key[0] == '18668':
        item['note'] = 'В Alkor характеристики и описание расходятся по разрешению матрицы: 640×512 и 640×480. Данные не объединены в одно значение.'

ambiguous = [
 ('9311','8666-','Saber Advanced','В Alkor бренд указан «Алькор», в Takt — Wiley X. Требуется подтвердить производителя.'),
 ('1052','8666-','Saber Advanced','В Alkor бренд указан «Алькор», в Takt — Wiley X. Требуется подтвердить производителя.'),
 ('17116','0323-','Кросс Light','Во втором источнике указано поколение Gen.2; в первом поколение не указано.'),
 ('21624','4433-','DJI Mavic 3 Classic','В Alkor комплект с DJI RC; комплектация Takt не определена однозначно.'),
 ('21624','4434-','DJI Mavic 3 Classic','В Alkor тушка; комплектацию Takt требуется подтвердить.'),
 ('21620','5697-','DJI Mavic 3 Pro','В Alkor тушка; комплектацию Takt требуется подтвердить.'),
 ('21620','5698-','DJI Mavic 3 Pro','В Alkor RC-N1; комплектацию Takt требуется подтвердить.'),
 ('2582','4435-','DJI Mavic 3','В Alkor Standart; комплектация Takt требует сверки.'),
 ('2582','4436-','DJI Mavic 3','В Alkor тушка; комплектация Takt требует сверки.'),
 ('2582','1542-','DJI Mavic 3','В Alkor тушка без пульта; комплектация Takt требует сверки.'),
 ('21630','8533-','DJI Mavic 3T','В Alkor тушка; комплектация Takt требует сверки.'),
 ('27197','mavic-4-pro-fly-','DJI Mavic 4 Pro','В Alkor тушка; комплектация Takt требует сверки.'),
 ('27197','kvadrokopter-dji-mavic-4-pro-512','DJI Mavic 4 Pro','В Alkor Fly More Combo; комплектация Takt требует сверки.'),
 ('25962','promyshlennyy-kvadrokopter-dji-matrice-4t-s-teplovizorom-kopiya','DJI Matrice 4T','В Alkor тушка; комплектация Takt требует сверки.'),
 ('9824','9976-','Holosun AEMS','У Alkor упомянута модификация 221301 с зелёной маркой; исполнение Takt требует сверки.'),
 ('3179','41006-','Терек РК-212 MILITARY','В Takt исполнение BT; у Alkor BT в названии не указан.'),
 ('3183','41002-','Терек РК-322 DMR','В Alkor PRO UHF; индекс исполнения отличается.'),
 ('3183','410061-','Терек РК-322 DMR','В Alkor v.2024; версия Takt не указана.'),
 ('17436','410021-','Терек РМ-302','DMR и UHF нельзя считать одним исполнением без проверки.'),
 ('21510','1975-','Ромашка-8','В Alkor Gen.4; в Takt поколение не указано.'),
 ('21104','8922-','Ромашка-6','В Alkor Gen.4; в Takt поколение не указано.'),
 ('21230','9754389-','Капюшон ФПВ-4','В Alkor исполнение СЧ, не указанное в Takt.'),
 ('22999','95879-','Капюшон ТП 4-28','В Alkor ТП 4-28А; индекс исполнения не полностью совпадает.'),
 ('21322','5939-','Гарпия, 8 каналов','В Alkor 170W; точное исполнение и мощность Takt требуют сверки.'),
 ('21493','7461-','Гарпия 380W Pro','DN-13 и Perimeter — разные обозначения; нельзя подтвердить идентичность.'),
 ('21213','0001-','Капюшон К15 ВИП','В Alkor К-15М, в Takt К15; модификацию М требуется подтвердить.'),
 ('21215','kapyushon-k12-','Капюшон К12','Модель совпадает, но исполнение «купол» и комплектация требуют сверки.'),
 ('21096','2046-','Ромашка, 3 канала','В Alkor 3.0 с указанными частотами; диапазоны Takt требуют сверки.'),
 ('21536','65437-','МУ 400-5900','В Takt Комплекс Pro, у Alkor Комплекс плюс: комплектации различаются.'),
 ('21536','243464-','МУ 400-5900','В Takt Комплекс Pro, у Alkor Комплекс: комплектации различаются.'),
 ('18620','1622-','Arkon Alfa LT35','В Alkor Alfa II; поколение Takt не указано.'),
 ('34356','88009-','Sytong XM06-50LRF','В Takt версия V2.0; версия Alkor не указана.'),
 ('34378','35468-','Sytong AM06-35','LRF / лазерный дальномер во втором названии не указан.'),
 ('34361','88001-teplovizionnyy','Sytong LM02-25','В Takt LRF; у Alkor версия без LRF в названии.'),
 ('26588','664821-','Инкубатор 3.0','В Takt полный комплект с двумя чемоданами; комплектация Alkor требует сверки.'),
 ('26588','688252589063-','Инкубатор 3.0','В Takt полный комплект, в Alkor только ящик №1.'),
 ('25263','386817879513-','AvengeAngel','В Takt дополнительно Avenger; модификацию требуется подтвердить.'),
 ('34339','311309388993-','Тарантул','Премиум-комплект и сеткосброс могут отличаться по составу.'),
 ('34339','569739136023-','Тарантул','Стартовый комплект и сеткосброс могут отличаться по составу.'),
 ('34133','at-komp-5-6-','Foxeer Lollipop 4 Plus','У Alkor комплект 2 шт., длина 10 см; количество и длина Takt требуют сверки.'),
 ('34260','motor-motor-axisflying-4214-','Мотор 4214 380KV','Маркировка AE4214 и Axisflying 4214: необходимо подтвердить производителя.'),
]
for a,b,reason,note in ambiguous:
    add(a,b,reason,note,True)

# The second workbook also contains a sale-price sheet. An offer without a
# product card must not be assigned characteristics from an unrelated card.
sale = next(s for s in SALES if s['number'] == 79)
BB[sale['id']] = {
    'id':sale['id'],'name':sale['name'],'url':'https://alkortactical.ru/sales/?item='+sale['id'],
    'sku':'','price':sale['cashless'],'price_svo':sale['svo'],'currency':'RUB',
    'group':'Распродажа','category':sale['section'],'description':'','specifications':'',
    'compatibility':'','delivery':'','images':[],'seo':{},'kit':'','variants':[]
}
confirmed[('28499',sale['id'])] = {'takt_id':'28499','alkor_id':sale['id'],'reason':'DJI FPV Fly More Kit; предложение из листа «Распродажа»','note':'У предложения нет отдельной карточки и характеристик Alkor. Использованы сведения Takt; состав комплекта показан в исходном описании.'}

TECH = re.compile(r'^(?:технические\s+характеристики|характеристики|технические\s+параметры|основные\s+(?:параметры|характеристики)|технические\s+данные|каналы\s+блокирования)(?:\s+[^!?]{1,140})?\s*[:.]?$',re.I)
NONTECH = re.compile(r'^(?:описание|особенности|преимущества|комплектация|комплект\s+поставки|комплект|применение|назначение|рекомендации|как\s+использовать|доставка|покупка|гарантия|вывод|итог|заключение|ключевые\s+преимущества)[\s:!—-]*$',re.I)
GROUPS = {'Беспроводная связь','Габариты и вес','Дальномер','Дисплей','Дистанция','Дополнительные параметры','Источник питания и время работы','Объектив','Ограничения','Оптические характеристики','Сенсор','Матрица','Питание','Физические характеристики'}
KEYS = ['Артикул производителя','Разрешение дисплея видоискателя, пикс','Разрешение матрицы','Материал объектива','Диаметр объектива, мм','Количество элементов питания','Наличие дальномера','Максимальная дистанция наблюдения, м','Дальность эффективной стрельбы по ростовой фигуре, м','Активный индекс шумоподавления','Рабочая температура','Рабочие температуры','Диапазон рабочих температур','Ограничение по дульной энергии, Дж','Время работы, час','Частота кадров, Гц','Частота смены кадров','Вес, кг','Масса, кг','Чувствительность','Ток потребления','Материал корпуса','Тип дисплея','Напряжение питания','Источник питания','Элемент питания','Диапазон частот','Рабочая частота','Количество каналов','Выходная мощность','Потребляемая мощность','Угол обзора','Поле зрения','Дальность обнаружения','Тип матрицы','Тип сенсора','Тип питания','Размер пикселя','Диапазон увеличения','Класс защиты','Степень защиты','Время работы','Размеры','Габариты','Размер','Объектив','Материал','Увеличение','Увеличение, крат','Кратность','Интерфейс','Wi-Fi','Цвет','Вес','Масса','Высота','Длина','Ширина','Мощность','Напряжение','Частота','Дальность','Дисплей','Матрица','Модель','Бренд','Серия','Товар','Вид товара','Артикул','Производитель','Ресурс','Ёмкость','Емкость','Число каналов','Рабочий диапазон','Питание']
KEYS.sort(key=len,reverse=True)
KEY = re.compile(r'^('+ '|'.join(re.escape(k) for k in KEYS)+r')(?::|\s+|(?=\d))\s*(.+)$',re.I)

def split_text(source):
    lines=[line.strip() for line in source.splitlines() if line.strip()]
    groups=[]
    technical=False
    evidence=set()
    extra_keys=['Размер матрицы','Плотность матрицы','Материал объектива','Ёмкость аккумулятора','Емкость аккумулятора','Мощность передатчика VHF/UHF','Мощность передатчика','Степень защиты корпуса','Вес в сборе','Чувствительность приёмника (12дБ SINAD) EIA','Чувствительность приемника','Длина штатной антенны','Общая мощность','Время автономной работы','Длина кабелей','Максимальное напряжение заряда','Разрешение дисплея','Цифровое увеличение','Угол зрения','Чувствительность сенсора','Дальномер','Палитры','Влагозащита (IP)','Время работы и питание','Ударная стойкость','Внешнее питание','Баллистический калькулятор','Выходной зрачок','Регулировка диоптрий','Цена клика','Память устройства','Вес прибора','Размер (мм)','Страна производителя','Распознание автомобиля','Модель оружия','Дисплей']
    labels=sorted(set(KEYS+extra_keys),key=len,reverse=True)
    numeric=re.compile(r'^(?:(?:до|от|не более|не менее|более|менее|около)\s+)?[+−-]?\d',re.I)
    categorical=re.compile(r'^(?:Да|Нет|OLED|AMOLED|LCD|CR\d|USB|Wi.?Fi|IP\d|германий|полимер|сталь|алюминий|Picatinny|Weaver)\b',re.I)
    def key_value(line):
        for label in labels:
            if not line.casefold().startswith(label.casefold()):continue
            rest=line[len(label):]
            if rest and not (rest[0].isspace() or rest[0] in ':—–−-0123456789' or rest[0].isupper()):continue
            value=rest.lstrip(' :—–\t')
            if not value:return label,''
            if value.startswith(':'):value=value.lstrip(': ')
            if numeric.match(value) or categorical.match(value):return line[:len(label)],value
            if re.match(r'^(Артикул|Бренд|Серия|Модель|Тип|Вид товара|Материал|Интерфейс|Цвет|Товар|Дисплей|Дальномер|Страна|Баллистический|Внешнее питание)',label,re.I) and len(value.split())<=7 and len(value)<100:return line[:len(label)],value
        return None
    i=0
    while i<len(lines):
        line=lines[i]
        if TECH.fullmatch(line):technical=True;groups.append(('spec',line));evidence.add('Явный раздел характеристик');i+=1;continue
        nontech=NONTECH.fullmatch(line) or (len(line)<180 and re.search(r'купить|сравнение|правила и условия|функциональные возможности',line,re.I)) or (len(line)<130 and re.match(r'^(Преимущества|Особенности|Комплектация|Применение|Эксплуатация|Возможности|Назначение)\b',line,re.I))
        if nontech:technical=False;groups.append(('desc',line));i+=1;continue
        if line in GROUPS:technical=True;groups.append(('spec',line));evidence.add('Технический раздел');i+=1;continue
        if technical and len(line)>240:technical=False
        kv=key_value(line)
        short=len(line)<=190 and len(line.split())<=24
        if kv and not kv[1] and i+1<len(lines) and len(lines[i+1])<120 and (numeric.match(lines[i+1]) or categorical.match(lines[i+1])):
            groups.extend([('spec',line),('spec',lines[i+1])]);evidence.add('Соседние строки параметра и значения');i+=2;continue
        is_parameter=bool(kv and kv[1] and short)
        if is_parameter:evidence.add('Строки параметров')
        groups.append(('spec' if technical or is_parameter else 'desc',line));i+=1
    remnants=' '.join(line for kind,line in groups if kind=='desc')
    if len(remnants)<250 and re.match(r'^(ВидНоменклатуры|Назначение|Эксплуатация)',remnants):
        groups=[('spec',line) for _,line in groups];evidence.add('Описание состоит из табличных параметров')
    description='\n\n'.join(line for kind,line in groups if kind=='desc')
    spec_lines=[line for kind,line in groups if kind=='spec']
    formatted=[];i=0
    while i<len(spec_lines):
        line=spec_lines[i];kv=key_value(line)
        if line in GROUPS or TECH.fullmatch(line):formatted.append(line);i+=1;continue
        if kv and kv[1]:formatted.append(kv[0]+': '+kv[1]);i+=1;continue
        if kv and not kv[1] and i+1<len(spec_lines) and len(spec_lines[i+1])<120 and (numeric.match(spec_lines[i+1]) or categorical.match(spec_lines[i+1])):
            formatted.append(kv[0]+': '+spec_lines[i+1]);i+=2;continue
        formatted.append(line);i+=1
    assert [line for _,line in groups]==lines
    assert len(groups)==len(lines)
    return {'description':description,'specifications':'\n'.join(formatted),'specifications_original':'\n'.join(spec_lines),'method':'; '.join(sorted(evidence)) if spec_lines else 'Надёжно выделить характеристики не удалось','source_lines':len(lines),'description_lines':sum(k=='desc' for k,_ in groups),'spec_lines':sum(k=='spec' for k,_ in groups)}

HEADERS=['Товар','Название Takt','Название Alkor','Основание совпадения','Примечание','Описание','Характеристики','Источник описания','Источник характеристик','ID Takt','URL Takt','Цена Takt','Валюта Takt','Категории Takt','Описание Takt: исходное','Описание Takt: выделенное','Характеристики Takt: выделенные','Способ разделения','Изображения Takt: URL','Изображения Takt: файлы','SEO Takt','ID Alkor','Артикул Alkor','URL Alkor','Цена Alkor','Цена для СВОих Alkor','Валюта Alkor','Категории Alkor','Описание Alkor','Характеристики Alkor','Совместимость Alkor','Доставка и оплата Alkor','Изображения Alkor: URL','Изображения Alkor: файлы','SEO Alkor','Комплектация Alkor']
def make_row(item):
    a,b=AA[item['takt_id']],BB[item['alkor_id']]
    split=split_text(a['description'])
    description=split['description'] or b['description']
    useful_specs=bool(split['specifications']) and not ('ВидНоменклатуры' in a['description'] and not re.search(r'Вес|Питание|Диаметр|Габариты|Размер|Мощность|Напряжение',a['description'],re.I))
    specs=split['specifications'] if useful_specs else b['specifications']
    images=lambda p:'\n'.join(i['source_url'] for i in p['images'])
    files=lambda p,site:'\n'.join('../'+site+'/'+i['local_path'] if i['local_path'] else '' for i in p['images'])
    row=[b['name'],a['name'],b['name'],item['reason'],item['note'],description,specs,'Takt: выделенное описание' if split['description'] else 'Alkor: описание','Takt: извлечённые строки' if useful_specs else 'Alkor: характеристики',a['id'],a['url'],a['price'],a['currency'],'; '.join(c['name'] for c in a['categories']),a['description'],split['description'],split['specifications'],split['method'],images(a),files(a,'taktichesky'),json.dumps(a['seo'],ensure_ascii=False),b['id'],b['sku'],b['url'],b['price'],b['price_svo'],b['currency'],b['group']+' / '+b['category'],b['description'],b['specifications'],b['compatibility'],b['delivery'],images(b),files(b,'alkortactical'),json.dumps(b['seo'],ensure_ascii=False),b['kit']]
    assert len(row)==len(HEADERS)
    assert max(len(str(v)) for v in row)<32768
    return {'match':item,'split':split,'row':row}

accepted=[make_row(x) for x in confirmed.values()]
uncertain=[make_row(x) for k,x in review.items() if k not in confirmed]
accepted.sort(key=lambda x:(x['row'][0].casefold(),x['match']['takt_id']))
uncertain.sort(key=lambda x:(x['row'][0].casefold(),x['match']['takt_id']))
report={'source_takt':len(A),'source_alkor':len(B),'confirmed_pairs':len(accepted),'confirmed_takt_products':len({x['match']['takt_id'] for x in accepted}),'confirmed_alkor_products':len({x['match']['alkor_id'] for x in accepted}),'review_pairs':len(uncertain),'takt_specs_extracted':sum(bool(x['split']['specifications']) for x in accepted),'takt_descriptions_extracted':sum(bool(x['split']['description']) for x in accepted),'rules':'Полное название либо проверенное обозначение модели; разные модели и типы товаров исключены. Неопределённые исполнения и комплектации вынесены на проверку. Исходные строки описаний сохранены без потерь.'}
variant_rows=[]
for bid in sorted({x['match']['alkor_id'] for x in accepted}):
    b=BB[bid]
    for v in b.get('variants',[]):
        variant_rows.append([bid,b['name'],v['id'],v.get('label',''),v.get('art',''),v.get('price') or None,v.get('svo') or None,v['url'],'; '.join(x['match']['takt_id'] for x in accepted if x['match']['alkor_id']==bid),'Вариант общей модели; соответствие конкретной комплектации Takt не подтверждено'])
offer_rows=[]
for sale in SALES:
    linked=sale.get('productHref','').split('#')[0].rstrip('/')
    for m in accepted:
        b=BB[m['match']['alkor_id']]
        if (linked and b['url'].removeprefix('https://alkortactical.ru').rstrip('/')==linked) or sale['id']==b['id']:
            offer_rows.append([m['match']['takt_id'],b['id'],sale['id'],sale['name'],sale['cashless'],sale['svo'],'https://alkortactical.ru/sales/?item='+sale['id'],sale.get('productHref','')])
report.update({'source_alkor_sale_offers':len(SALES),'related_variants':len(variant_rows),'related_sale_offers':len(offer_rows)})
payload={'headers':HEADERS,'accepted':accepted,'review':uncertain,'variants':variant_rows,'offers':offer_rows,'report':report}
(OUT/'intersection.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2))
for name,data in [('intersection',accepted),('review',uncertain)]:
    with (OUT/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as file:
        writer=csv.writer(file,delimiter=';');writer.writerow(HEADERS);writer.writerows(x['row'] for x in data)
(OUT/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False))
