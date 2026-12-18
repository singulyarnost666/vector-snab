import { importedProducts } from './catalog-data.js';
import { generalProducts } from './catalog-general.js';
import { securityProducts } from './security-products.js';
import { droneArms } from './drone-arms.js';

// Keep established storefront IDs for URLs, saved carts and orders.
// Keys are the IDs used by the separately maintained security catalog.
const securityMatches = new Map([
  [2033302, 2033302], // Секрет-1М
  [2000537, 2001701], // Лиана-6000 60 (6 м), not the 9 m variant
  [2001001, 2000751], // Фонтан-2 05У
  [2001002, 2000752], // Фонтан-2 10У
  [2001003, 2000747], // Фонтан-1 05К
  [2001004, 2000754], // Фонтан-2 3М2
  [2001005, 2000748], // Фонтан-1 10К
  [2001006, 2000749], // Фонтан-1 20К
  [2001007, 2000753], // Фонтан-2 20У
  [2001008, 2000755], // Фонтан-2 50М
  [2001009, 2001921], // Фонтан-4
  [2001010, 2000750], // Фонтан-1 50К
  [2001011, 2001744], // Уют
  [2001012, 2001917], // Фонтан-3 МК-2000
]);

function combineProduct(base, extra) {
  // The folder has the same seven photos in both galleries (PNG and WebP).
  const folder = base.id === 2033302;
  const images = folder ? base.images : [...new Set([...extra.images, ...base.images])];
  const barrier = base.id === 2001701;
  const properties = base.properties.map(p => barrier && p.name === 'Вес'
    ? {...p, name: 'Вес (общая таблица)'} : p);
  for (const {name, value} of extra.properties) {
    if (properties.some(p => p.name === name && p.value === value)) continue;
    if (folder && name === 'Гарантия' && value === '12 месяцев' &&
        properties.some(p => p.name === name && p.value === '12 мес')) continue;
    const label = barrier && name === 'Масса' ? 'Масса (каталог ЧОП)' : name;
    properties.push({name: label, value});
  }
  return {
    ...base,
    price: extra.price,
    brand: extra.brand || base.brand,
    alternateSkus: [...new Set([...base.alternateSkus, extra.sku].filter(s => s !== base.sku))],
    securityGroup: extra.securityGroup,
    categories: [...new Set([...base.categories, ...extra.categories])],
    securitySourceUrl: extra.sourceUrl,
    preview: extra.preview,
    properties,
    box: base.box.length ? base.box : extra.box,
    images, image: images[0],
    zoomImages: folder ? extra.images : undefined,
  };
}

function buildInventory() {
  const general = new Map(generalProducts.map(p => [p.id, p]));
  const additions = [];
  for (const extra of securityProducts) {
    const id = securityMatches.get(extra.id);
    if (id === undefined) {
      additions.push(extra);
      continue;
    }
    const base = general.get(id);
    if (!base) throw new Error('Missing product for security catalog: ' + id);
    general.set(id, combineProduct(base, extra));
  }
  const items = [...droneArms, ...importedProducts, ...general.values(), ...additions];
  if (new Set(items.map(p => p.id)).size !== items.length) throw new Error('Duplicate product ID');
  return items;
}

export const inventory = buildInventory();

// Pre-import CHOP links take precedence. Only the shield's old number
// is also a live product ID in the general catalog.
const previousSecurityIds = new Map(securityMatches);
previousSecurityIds.set(2000330, 4000330);

export const productHash = id => {
  const previous = previousSecurityIds.get(Number(id));
  return '#product/' + id + (previous && previous !== Number(id) ? '/general' : '');
};

export const resolveProductHash = hash => {
  const match = /^#product\/(\d+)(\/general)?(\?.*)?$/.exec(hash);
  if (!match) return hash;
  const id = Number(match[1]);
  const target = match[2] ? id : previousSecurityIds.get(id) ?? id;
  return productHash(target) + (match[3] || '');
};
