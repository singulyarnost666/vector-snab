"""Conservative, lossless draft split; never claims a full semantic review."""
import collections
import csv
import hashlib
import json
import pathlib
import re

ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'outputs/remaining'
OUT.mkdir(parents=True,exist_ok=True)
products=json.loads((ROOT/'outputs/taktichesky/products.json').read_text())
intersection=json.loads((ROOT/'outputs/intersection/intersection.json').read_text())
excluded={m['match']['takt_id'] for m in intersection['accepted']}
products=[p for p in products if p['id'] not in excluded]
alkor=json.loads((ROOT/'outputs/alkortactical/products.json').read_text())
keys=set()
for p in alkor:
    for line in p['specifications'].splitlines():
        if ':' in line:
            key=line.split(':',1)[0].strip()
            if 2<len(key)<75:keys.add(key.casefold())
keys.update(x.casefold() for x in ['Вес','Масса','Габариты','Размер','Размеры','Длина','Ширина','Высота','Цвет','Материал','Производитель','Бренд','Серия','Модель','Артикул','Товар','Вид товара','Назначение','Сезон','Пол','Тактическое','Непромокаемый','Подкладка','Тип брюк','Мембрана','Нешуршащий','Верхняя часть','Подошва','Конструкция','Шнуровка','Внутренняя/внешняя высота голенища','Общая длина','Материал черенка','Ручка/черенок в комплекте','Длина рукоятки','Длина рабочей части','Ширина рабочей части','Тип','Вес нетто','Габариты без упаковки','Ручка на черенке','Разборная','Объем','Объём','Фурнитура','Температурный диапазон','Температурный режим эксплуатации','Масса респиратора','Тип крепления фильтра','Марка фильтра','Класс фильтра','Материал обтюратора','Размер лицевой части','Гарантийный срок хранения','Коллекция','Держит тепло (ч.)','Держит холод (ч.)','Высота (см)','Диаметр (см)','Объем (л.) (Термопродукция)','Материал (Термопродукция)','Назначение','Беспроводная связь','Тип дисплея','Частота кадров, Гц','Наличие дальномера','Питание','Гарантия','Рабочая температура','Рабочее напряжение','Выходная мощность','Потребляемая мощность','Количество каналов','Число каналов','Рабочая частота','Диапазон частот','Емкость','Ёмкость','Размер сенсора','Разрешение матрицы','Страна производитель','Страна-изготовитель','Тип оружия','Тип боеприпаса','Крепление','Совместимость','Встроенная память','Габариты и вес'])
ordered=sorted(keys,key=len,reverse=True)
TECH=re.compile(r'^(?:технические\s+(?:характеристики|параметры|данные)|(?:основные\s+)?характеристики)(?:\s*[:.]|\s+.{1,120})?$',re.I)
DESC=re.compile(r'^(?:описание|преимущества|особенности|комплект(?:ация| поставки)?|инструкция|способ (?:применения|укладки)|условия (?:доставки|оплаты)|обзор|покупка|доставка|заключение)(?:\s*[:.!]|\s+.{1,140})?$',re.I)
NARRATIVE=re.compile(r'\b(?:предназначен[аоы]?|представляет|позволяет|обеспечивает|используется|применяется|производится|защитит|подходит|рекомендуется|помогает|можно|идеально|купить|указан[аоы]?|оснащен[аоы]?|состоит|имеет|выполнен[аоы]?|отличается|изготовлен[аоы]?|поставляется|сертифицирован[аоы]?)\b',re.I)
UNIT=re.compile(r'\d+(?:[.,]\d+)?\s*(?:кг|гр|г|g|мм|см|мАч|Гц|МГц|ГГц|Вт|вольт|ватт|Гб|л|литр|час|°С|°C)(?![a-zа-я])',re.I)
NUMSTART=re.compile(r'^(?:(?:от|до|не более|не менее|менее|более|около)\s+)?[+−-]?\d',re.I)
GROUPS={'Беспроводная связь','Габариты и вес','Дальномер','Дисплей','Дистанция','Дополнительные параметры','Источник питания и время работы','Объектив','Ограничения','Оптические характеристики','Сенсор','Матрица','Физические характеристики','Оружие и калибр','Фото, видео, аудио','Эксплуатация'}

def key_value(line):
    raw=line.strip(' •—–\t')
    for key in ordered:
        if not raw.casefold().startswith(key):continue
        rest=raw[len(key):]
        if rest and not (rest[0].isspace() or rest[0] in ':—–−-0123456789'):continue
        value=rest.lstrip(' :—–\t')
        if not value:return raw,''
        if len(raw)<220 and len(value.split())<=18 and not NARRATIVE.search(value):
            return raw[:len(key)],value
    return None

def split(source):
    lines=[x.strip() for x in source.splitlines() if x.strip()]
    tags=['desc']*len(lines)
    mode=False
    methods=set()
    switches=False
    explicit=0
    for i,line in enumerate(lines):
        if TECH.fullmatch(line):
            mode=True;tags[i]='heading';explicit+=1;continue
        if DESC.fullmatch(line):
            mode=False;tags[i]='desc';continue
        kv=key_value(line)
        short=len(line)<200 and len(line.split())<24
        prose=bool(NARRATIVE.search(line)) or len(line)>240 or (len(line.split())>8 and line.endswith('.') and not kv)
        if line in GROUPS:
            mode=True;tags[i]='spec';methods.add('Технические группы');continue
        if kv and not kv[1] and i+1<len(lines):
            value=lines[i+1]
            if len(value)<130 and len(value.split())<=15 and not NARRATIVE.search(value) and not TECH.fullmatch(value) and not DESC.fullmatch(value):
                tags[i]='spec';tags[i+1]='spec';methods.add('Параметр и значение в соседних строках');continue
        if tags[i]=='spec':continue
        if kv and kv[1] and short and not prose:
            tags[i]='spec';methods.add('Строки свойств товара');continue
        if mode and not prose and short:
            tags[i]='spec';methods.add('Явный блок характеристик');continue
        if prose:
            if mode:switches=True
            mode=False
        if len(line)<160 and NUMSTART.match(line) and UNIT.search(line):
            tags[i]='spec';methods.add('Отдельное числовое значение с единицей');continue
    # A heading alone is not a specification. Keep it with the original prose.
    for i,tag in enumerate(tags):
        if tag=='heading':
            end=next((j for j in range(i+1,len(lines)) if tags[j]=='heading'),len(lines))
            tags[i]='spec' if any(t=='spec' for t in tags[i+1:end]) else 'desc'
    desc_lines=[line for line,tag in zip(lines,tags) if tag=='desc']
    spec_lines=[line for line,tag in zip(lines,tags) if tag=='spec']
    description='\n\n'.join(desc_lines)
    characteristics='\n'.join(spec_lines)
    left_units=bool(UNIT.search(description))
    if not lines:status='Нет исходного текста';reason='Разделить нечего: описание отсутствует на источнике.'
    elif not spec_lines:
        status='Нужен смысловой разбор' if left_units or explicit else 'Характеристики не выделены'
        reason='Параметры встречаются внутри повествования или формат не распознан.' if left_units or explicit else 'Явных строк параметров не найдено. Это не доказывает, что характеристик в тексте нет.'
    elif left_units:
        status='Частично: параметры остались в описании';reason='Есть отдельные параметры, но в описании также встречаются числовые величины. Полное разделение не подтверждено.'
    elif not description:
        status='Только блок характеристик';reason='Отдельное связное описание автоматически не найдено. Проверить, не попал ли описательный текст в блок параметров.'
    elif switches:
        status='Разделено: проверить границы';reason='Внутри технического раздела встречается повествование; границы определены автоматически.'
    else:
        status='Разделено по структуре';reason='Выделены блоки или строки свойств. Смысловую корректность каждой строки человек не подтверждал.'
    if 'ВидНоменклатуры' in source:reason+=' В исходнике встречаются служебные поля номенклатуры.'
    if len(re.findall(r'(?im)^характеристики\s*[:.]?$',source))>1:reason+=' В исходнике повторяются блоки характеристик; повторы сохранены.'
    weights=re.findall(r'(?:вес|масса)\s*[^\n]{0,30}?(\d+(?:[.,]\d+)?)\s*(кг|гр|г|g)(?![a-zа-я])',source,re.I)
    grams={round(float(v.replace(',','.'))*(1000 if unit.casefold()=='кг' else 1),3) for v,unit in weights}
    if len(grams)>1:
        status='Проверить: несколько значений веса'
        reason+=' Указано несколько значений веса; проверить, относятся ли они к изделию, упаковке или противоречат друг другу.'
    assert len(lines)==len(desc_lines)+len(spec_lines)
    # Every field is made only from whole, original lines: no rewritten values.
    assert collections.Counter(lines)==collections.Counter(desc_lines+spec_lines)
    return description,characteristics,status,reason,'; '.join(sorted(methods)) or 'Автоматически не определено',len(lines)

headers=['ID товара','Название','Категории','Описание: предварительное','Характеристики: предварительные','Статус разделения','Ограничения и замечания','Смысловая проверка','URL','Цена','Валюта','Исходный текст полностью','Способ выделения','Изображения: оригиналы','Изображения: файлы','Артикул / SKU','SEO Title','SEO Description','SEO-данные','Slug']
rows=[]
counts=collections.Counter()
for p in products:
    description,specs,status,reason,method,line_count=split(p['description'])
    counts[status]+=1
    manual='Автоматическая разметка; вручную не проверено'
    if p['id'] in {'18509','7618','14583','6421','1822','16654','1706','16010'}:manual='Пример просмотрен: проверка разделения, не достоверности характеристик'
    rows.append([p['id'],p['name'],'; '.join(c['name'] for c in p['categories']),description,specs,status,reason,manual,p['url'],p['price'],p['currency'],p['description'],method,'\n'.join(i['source_url'] for i in p['images']),'\n'.join('../taktichesky/'+i['local_path'] if i['local_path'] else '' for i in p['images']),p['sku'],p['seo']['title'],p['seo']['description'],json.dumps(p['seo'],ensure_ascii=False),p['slug']])
    assert max(map(lambda x:len(str(x)),rows[-1]))<32768
report={'source_products':4982,'excluded_unique_products':len(excluded),'remaining_products':len(rows),'statuses':dict(counts),'full_semantic_review':False,'integrity':'Каждая непустая исходная строка сохранена ровно один раз в двух полях; исходный текст также сохранён полностью. Значения не переписывались.'}
payload={'headers':headers,'rows':rows,'report':report}
(OUT/'products.json').write_text(json.dumps(payload,ensure_ascii=False))
(OUT/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
with (OUT/'products.csv').open('w',encoding='utf-8-sig',newline='') as file:
    writer=csv.writer(file,delimiter=';');writer.writerow(headers);writer.writerows(rows)
print(json.dumps(report,ensure_ascii=False))
