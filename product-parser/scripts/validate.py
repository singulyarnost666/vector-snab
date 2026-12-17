"""Verify collected records and original image files without changing source data."""
import collections
import json
import pathlib
import sys
from PIL import Image

root = pathlib.Path(__file__).resolve().parents[1]
output = root / 'outputs/taktichesky'
catalog = json.loads((root / '.cache/catalog.json').read_text())
products = [json.loads(p.read_text()) for p in (root / '.cache/products').glob('*.json')]
urls = {p['url'] for p in products}
ids = collections.Counter(p['id'] for p in products)
errors = []
source_unavailable = []
checked = set()
image_bytes = 0
for p in products:
    if not p['id'] or not p['name']:
        errors.append({'url': p['url'], 'error': 'Missing ID or name'})
    for image in p['images']:
        relative = image['local_path']
        if not relative:
            item = {'url': p['url'], 'image': image['source_url'], 'error': image.get('error', 'Missing local image')}
            if '404' in image.get('error', ''):
                source_unavailable.append(item)
            else:
                errors.append(item)
            continue
        if relative in checked:
            continue
        checked.add(relative)
        file = output / relative
        try:
            image_bytes += file.stat().st_size
            if file.suffix.lower() == '.svg':
                import xml.etree.ElementTree as ET
                ET.parse(file)
            else:
                with Image.open(file) as im:
                    im.verify()
        except Exception as error:
            errors.append({'file': relative, 'error': str(error)})

missing = sorted(set(catalog['urls']) - urls)
report = {
    'catalog_pages': len(catalog['pages']),
    'discovered_products': len(catalog['urls']),
    'saved_products': len(products),
    'missing_products': missing,
    'duplicate_ids': {key: value for key, value in ids.items() if value > 1},
    'image_references': sum(len(p['images']) for p in products),
    'unique_images': len(checked),
    'image_bytes': image_bytes,
    'products_without_description': sum(not p['description'] for p in products),
    'products_without_images': sum(not p['images'] for p in products),
    'products_without_downloaded_images': sum(not any(i['local_path'] for i in p['images']) for p in products),
    'products_without_price': sum(p['price'] is None for p in products),
    'products_with_zero_price': sum(p['price'] == 0 for p in products),
    'products_without_sku': sum(not p['sku'] for p in products),
    'max_description_characters': max((len(p['description']) for p in products), default=0),
    'errors': errors,
    'source_unavailable': source_unavailable,
}
if '--partial' not in sys.argv:
    (output / 'validation.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
print(json.dumps({**report, 'missing_products': len(missing), 'errors': errors[:10]}, ensure_ascii=False))
if errors or report['duplicate_ids'] or (missing and '--partial' not in sys.argv):
    sys.exit(1)
