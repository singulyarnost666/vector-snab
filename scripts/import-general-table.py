"""Rebuild the supplemental storefront catalog from the local general-table workbook."""
from collections import defaultdict
import json
from pathlib import Path
import re
import shutil
import unicodedata
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from general_images import SOURCE, prepare

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets/products/detsys'

# Reviewed against title, revision and kit contents. Supplier SKUs and IDs
# are local to their source, so a matching number alone is never sufficient.
REVIEWED = {
    '02594': (22675, 'Терминатор 37-5G'),
    '04946': (1001749, 'Гарпия Про 120W'),
    '07339': (1001763, 'Гарпия 140W'),
    '07341': (1001762, 'Гарпия Про 170W'),
    '14233': (1001755, 'Гарпия Про 160W, 8 каналов'),
    '20834': (1013472, 'Аккумулятор Гарпия Про 170W'),
    '23734': (34332, 'Сеткомет для DJI Mavic 3'),
    '29142': (1009346, 'aSel Labs H231B'),
    '29147': (1009344, 'aSel Labs H233'),
    '10569': (19012, 'BETAFPV Cetus X Kit'),
    '10570': (19020, 'BETAFPV Cetus Kit'),
    '10573': (1004233, 'DJI Mini 3, RC-N1'),
    '10574': (1004243, 'DJI Mini 3 Pro, DJI RC'),
    '10575': (1004548, 'DJI Mavic 3 Pro, DJI RC'),
    '10695': (1004546, 'DJI Mavic 3 Pro Fly More Combo, RC Pro'),
    '10717': (1004219, 'DJI Air 2S Fly More Combo, RC-N1'),
    '10718': (1004202, 'DJI Mavic 2 Enterprise Advanced'),
    '10736': (1004298, 'Autel EVO Lite+ Premium Bundle'),
    '10737': (1004292, 'Autel EVO Lite Standard'),
    '10738': (1004290, 'Autel EVO Nano Premium Bundle'),
    '10739': (1004284, 'Autel EVO Nano+ Standard, одна батарея'),
    '10853': (2590, 'Hubsan Zino Mini Pro 64GB, одна батарея'),
    '10884': (1004322, 'FIMI X8 SE 2022 V2 Combo'),
    '13478': (2654, 'Hubsan Zino 2 Plus'),
    '18118': (1002417, 'DJI Agras T50'),
    '18514': (1002401, 'DJI Agras T30'),
    '18517': (1002411, 'DJI Agras T40'),
    '18925': (1002467, 'BETAFPV Aquila16 FPV Kit'),
    '19058': (1002756, 'Avenge Angel 2.4G/5.8G'),
    '19059': (1002507, 'Инкубатор 2.0'),
    '19064': (1007532, 'ALIENTECH DEIMOX'),
    '19088': (1004483, 'ALIENTECH DUO 3 RC Pro'),
    '19095': (1004485, 'ALIENTECH DUO 2 RC Pro'),
    '23199': (1004495, 'Инкубатор 3.0, два чемодана'),
    '31993': (1001936, 'DJI Power 500'),
}


def normalized(name):
    name = unicodedata.normalize('NFKC', name).casefold().replace('ё', 'е')
    return re.sub(r'[^а-яa-z0-9+]', '', name)


def read_workbook():
    with ZipFile(SOURCE / 'general-table.xlsx') as book:
        strings = []
        if 'xl/sharedStrings.xml' in book.namelist():
            strings = [''.join(s.itertext()) for s in ET.fromstring(book.read('xl/sharedStrings.xml'))]
        sheets = ET.fromstring(book.read('xl/workbook.xml')).find('{*}sheets')
        targets = {r.get('Id'): r.get('Target') for r in ET.fromstring(book.read('xl/_rels/workbook.xml.rels'))}
        result = {}
        for sheet in sheets:
            name = sheet.get('name')
            if name not in ('Товары', 'Сведения', 'Фотографии'):
                continue
            rid = sheet.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
            target = targets[rid]
            path = target.lstrip('/') if target.startswith('/') else 'xl/' + target
            rows = result[name] = []
            for row in ET.fromstring(book.read(path)).findall('.//{*}row'):
                cells = {}
                for cell in row:
                    value = ''.join(cell.itertext())
                    if cell.get('t') == 's':
                        value = strings[int(value)]
                    cells[cell.get('r').rstrip('0123456789')] = value.strip()
                if cells.get('A') == 'Артикул':
                    headers = cells
                elif cells.get('A', '').isdigit():
                    rows.append({**{label: cells.get(col, '') for col, label in headers.items()},
                                 'row': int(row.get('r'))})
        return result


def entries(lines, value_key):
    items = []
    for line in lines:
        label, sep, value = line.partition(' — ')
        if value.lower() in ('количество', 'кол-во') or not label:
            continue
        if not sep and (value_key == 'value' or label.endswith(':')):
            if items and not label.endswith(':') and not label.isupper() and label not in ('Заводские данные', 'Габариты и вес'):
                items[-1][value_key] += '\n' + line
            continue
        items.append({'name': label, value_key: value})
    return items


def main():
    sheets = read_workbook()
    rows = sheets['Товары']
    by_sku = {r['Артикул']: r for r in rows}
    if not rows or len(by_sku) != len(rows):
        raise ValueError('Missing products or duplicate SKUs')
    details = defaultdict(lambda: defaultdict(list))
    photos = defaultdict(list)
    for r in sheets['Сведения']:
        details[r['Артикул']][r['Содержание']].extend(r['Текст с сайта'].splitlines())
    for r in sheets['Фотографии']:
        path = (SOURCE / r['Путь к файлу']).resolve()
        if not path.is_relative_to((SOURCE / 'originals').resolve()) or not path.is_file():
            raise ValueError(path)
        photos[r['Артикул']].append((int(r['№']), path))
    if (set(details) | set(photos)) - by_sku.keys():
        raise ValueError('Unknown SKU in detail or photo sheet')
    for sku, r in by_sku.items():
        photos[sku].sort()
        if not photos[sku] or len(photos[sku]) != int(r['Фото']) or photos[sku][0][1] != (SOURCE / r['Первое фото']).resolve():
            raise ValueError(f'Check gallery for {sku}')

    original = (ROOT / 'catalog-data.js').read_text().split('export const importedProducts = ')[1]
    existing = json.loads(original.rsplit(';', 1)[0])
    ids = {p['id']: p for p in existing}
    names = {normalized(p['name']): p for p in existing}
    matches, duplicates, additions = [], [], {}
    for sku, row in by_sku.items():
        name = row['Наименование']
        match = names.get(normalized(name))
        reason = 'Название'
        if sku in REVIEWED:
            site_id, reason = REVIEWED[sku]
            match = ids[site_id]
        if match:
            matches.append(dict(sku=sku, name=name, siteId=match['id'], siteName=match['name'], reason=reason))
        elif sku == '07434' and '07465' in by_sku and name == by_sku['07465']['Наименование']:
            # The same inspection kit appears under two departments.
            duplicates.append(dict(sku=sku, name=name, keptSku='07465'))
        else:
            additions[sku] = row

    for duplicate in duplicates:
        sku, kept = duplicate['sku'], duplicate['keptSku']
        if kept in additions:
            photos[kept].extend(photos[sku])
            for label, lines in details[sku].items():
                if label == 'Характеристики' or not details[kept][label]:
                    details[kept][label].extend(lines)
    images = prepare(sorted({path for sku in additions for _, path in photos[sku]}))
    ASSETS.mkdir(parents=True, exist_ok=True)
    for image in set(images.values()):
        target = ASSETS / (image.stem[:24] + image.suffix)
        if not target.exists():
            shutil.copyfile(image, target)
    products = []
    used_ids = set(ids)
    for sku, row in additions.items():
        data = details[sku]
        sid = row['ID товара']
        site_id = 2000000 + int(sid)
        if site_id in used_ids:
            raise ValueError(f'ID collision {site_id}')
        used_ids.add(site_id)
        categories = [row['Раздел'], row['Категория']]
        aliases = [d['sku'] for d in duplicates if d['keptSku'] == sku]
        categories.extend(by_sku[alias]['Категория'] for alias in aliases)
        gallery = list(dict.fromkeys('./assets/products/detsys/' + images[path].stem[:24] + images[path].suffix
                                     for _, path in photos[sku]))
        properties = entries(data['Характеристики'], 'value')
        brand = next((p['value'] for p in properties if p['name'].lower() in ('бренд', 'производитель')), '')
        if not brand:
            brands = ('DJI', 'Autel', 'FIMI', 'Hubsan', 'BETAFPV', 'SJRC', 'MJX', 'Xiaomi',
                      'Levenhuk', 'Pulsar', 'iStorage', 'Metascan', 'Axis', 'ALIENTECH', 'AvengeAngel')
            brand = next((b for b in brands if re.search(r'(?<!\w)' + b + r'(?!\w)', row['Наименование'], re.I)
                          and ' для ' not in row['Наименование'].lower()), '')
        price = int(row['Цена, ₽'] or 0)
        products.append(dict(
            id=site_id, source='detsys', sourceId=sid, sourceRow=row['row'], sourceUrl=row['Источник'],
            name=row['Наименование'], sku=sku, alternateSkus=aliases, categories=list(dict.fromkeys(categories)),
            category=row['Категория'], price=price if price > 0 else None, currency='RUB', brand=brand,
            description='\n'.join(data['Описание'] or data['Краткое описание']), properties=properties,
            box=entries(data['Комплектация'], 'quantity'), image=gallery[0], images=gallery,
        ))
    report = dict(rows=len(rows), matched=len(matches), duplicates=duplicates, added=len(products),
                  priced=sum(p['price'] is not None for p in products), images=len(set(images.values())),
                  matches=matches)
    # This module is also inlined into the offline HTML build.
    lines = [json.dumps(p, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c') for p in products]
    (ROOT / 'catalog-general.js').write_text('export const generalProducts = [\n' + ',\n'.join(lines) + '\n];\n')
    (ROOT / 'catalog-general-import.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print({k: v for k, v in report.items() if k != 'matches'})


if __name__ == '__main__':
    main()
