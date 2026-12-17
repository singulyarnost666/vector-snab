"""Import 300 drone/accessory products from the supplied XLSX without network access."""
from pathlib import Path
import collections, json, shutil, zipfile, xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'product-parser/outputs/taktichesky/products.xlsx'
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}

def read_rows():
    with zipfile.ZipFile(SOURCE) as archive:
        strings = []
        if 'xl/sharedStrings.xml' in archive.namelist():
            strings = [''.join(n.itertext()) for n in ET.fromstring(archive.read('xl/sharedStrings.xml')).findall('m:si', NS)]
        sheet = ET.fromstring(archive.read('xl/worksheets/sheet1.xml'))
        for row in sheet.findall('m:sheetData/m:row', NS):
            values = {}
            for cell in row:
                column = ''.join(c for c in cell.attrib['r'] if c.isalpha())
                v = cell.find('m:v', NS)
                value = v.text or '' if v is not None else ''.join(cell.itertext())
                if cell.attrib.get('t') == 's': value = strings[int(value)]
                values[column] = value
            if values.get('A', '').isdigit() and values.get('B'):
                values['_row'] = int(row.attrib['r'])
                yield values

def is_drone(row):
    return any(word in row.get('E', '').casefold() for word in ('дрон', 'беспилот', 'коптер'))

def brand_for(name):
    names = ['DJI', 'Autel', 'TRIMBLE', 'ГЕОСКАН', 'Альбатрос', 'Supercam', 'FIMI', 'Hubsan', 'Walkera', 'BETAFPV', 'iFlight', 'GEPRC', 'Eachine', 'Foxeer', 'RunCam', 'Caddx', 'TBS', 'Radiomaster', 'FrSky', 'Happymodel', 'Rush', 'SpeedyBee', 'Holybro', 'Skyzone', 'FatShark', 'FlySky', 'Matek', 'EMAX', 'T-Motor', 'Sunnysky', 'Gemfan', 'HQProp']
    import re
    for brand in names:
        if re.search(r'(?<!\w)' + re.escape(brand) + r'(?!\w)', name, re.I): return brand
    return ''

rows = list(read_rows())
selected = [r for r in rows if is_drone(r)]
selected += [r for r in rows if not is_drone(r)]
selected = selected[:300]
assert len(selected) == 300
output = ROOT / 'assets/products'
output.mkdir(parents=True, exist_ok=True)
products, missing, copied = [], [], set()
for row in selected:
    images = []
    for value in row.get('J', '').splitlines():
        if not value.strip(): continue
        source = (SOURCE.parent / value.strip()).resolve()
        if not source.is_relative_to((SOURCE.parent / 'images').resolve()):
            raise ValueError(f'Unsafe image path in row {row["_row"]}')
        if source.is_file() and source.suffix.lower() in {'.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'}:
            dest = output / source.name
            if source.name not in copied: shutil.copyfile(source, dest); copied.add(source.name)
            images.append('./assets/products/' + dest.name)
        else: missing.append({'row': row['_row'], 'path': value})
    try: value = float(row.get('F') or 0)
    except ValueError: value = 0
    price = value if value > 0 else None
    if price is not None and price.is_integer(): price = int(price)
    categories = [c.strip() for c in row.get('E', '').splitlines() if c.strip()]
    products.append({
        'id': int(row['A']), 'name': row['B'].strip(), 'sourceUrl': row.get('C', ''),
        'slug': row.get('D', ''), 'categories': categories, 'category': categories[0] if categories else 'Другое',
        'brand': brand_for(row['B']), 'price': price, 'oldPrice': None, 'currency': row.get('G') or 'RUB',
        'description': row.get('H', '').strip(), 'sku': row.get('K', '').strip(),
        'images': images, 'image': images[0] if images else './assets/product-placeholder.svg',
        'sourceRow': row['_row'], 'weight': None, 'flight': None, 'range': None, 'resolution': None,
    })
assert len({p['id'] for p in products}) == 300
# Escape markup delimiters because the build embeds this data inside a script element.
serialized = json.dumps(products, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
(ROOT / 'catalog-data.js').write_text('// Generated from products.xlsx by scripts/import-products.py.\nexport const importedProducts = ' + serialized + ';\n')
report = {'source': str(SOURCE.relative_to(ROOT)), 'selection': 'Drone and accessory categories first; spreadsheet order preserved', 'imported': len(products), 'priced': sum(p['price'] is not None for p in products), 'priceOnRequest': sum(p['price'] is None for p in products), 'localImages': len(copied), 'productsWithoutImages': sum(not p['images'] for p in products), 'missingImages': missing, 'categories': dict(collections.Counter(c for p in products for c in p['categories'])), 'ids': [p['id'] for p in products]}
(ROOT / 'catalog-import.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({k:v for k,v in report.items() if k not in ('ids', 'missingImages')}, ensure_ascii=False, indent=2))
