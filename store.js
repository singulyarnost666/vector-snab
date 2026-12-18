import { droneArms } from './drone-arms.js';
import { securityProducts } from './security-products.js';
import { importedProducts } from './catalog-data.js';

// Snapshot of the marked search results. Keep source records intact across imports.
const hiddenProductIds = new Set([
  18209,18229,18230,18235,18237,18246,18252,18254,18256,18260,1004282,1004283,
  18211,18239,18240,18243,18257,1004275,1004279,1004278,1004281,1004280,1004274,1004273,
  1004272,1004276,1004277,18780
]);
export const products = [...droneArms,...importedProducts,...securityProducts].filter(p=>!hiddenProductIds.has(p.id));

const validId = (id) => products.some((product) => product.id === Number(id));
const cleanList = (value, limit = products.length) => Array.isArray(value)
  ? [...new Set(value.map(Number).filter(validId))].slice(0, limit)
  : [];

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem('droney-store') || '{}');
    const cart = {};
    if (saved.cart && typeof saved.cart === 'object') {
      for (const [id, quantity] of Object.entries(saved.cart)) {
        if (validId(id) && products.find(p => p.id === Number(id)).price > 0 && Number.isInteger(quantity) && quantity > 0) {
          cart[id] = Math.min(quantity, 99);
        }
      }
    }
    return { cart, favorites: cleanList(saved.favorites), compare: cleanList(saved.compare, 4) };
  } catch {
    return { cart: {}, favorites: [], compare: [] };
  }
}

export const state = restore();

export function save() {
  try {
    localStorage.setItem('droney-store', JSON.stringify(state));
    return true;
  } catch {
    // The current session remains usable when browser storage is unavailable.
    return false;
  }
}

export function toggle(list, id) {
  id = Number(id);
  if (!['favorites', 'compare'].includes(list) || !validId(id)) return false;
  const index = state[list].indexOf(id);
  if (index >= 0) state[list].splice(index, 1);
  else {
    if (list === 'compare' && state.compare.length >= 4) return false;
    state[list].push(id);
  }
  save();
  return true;
}

export function addCart(id, quantity = 1) {
  id = Number(id);
  if (!validId(id) || !(products.find(p => p.id === id).price > 0)) return false;
  const total = (state.cart[id] || 0) + quantity;
  if (!Number.isInteger(quantity) || quantity < 1) return false;
  state.cart[id] = Math.min(99, total);
  save();
  return true;
}

export const money = (value) => value == null ? 'Цена по запросу' : new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2,
}).format(value);

export function addBundle(ids){
 if(!Array.isArray(ids)||!ids.length)return false;
 const additions=new Map();for(const id of ids){const p=products.find(p=>p.id===id);if(!p||!(p.price>0))return false;additions.set(id,(additions.get(id)||0)+1);}
 for(const [id,count] of additions)if((state.cart[id]||0)+count>99)return false;
 for(const [id,count] of additions)state.cart[id]=(state.cart[id]||0)+count;
 save();return true;
}
