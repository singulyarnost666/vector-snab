import {productHash,resolveProductHash} from './inventory.js';
import {mountMobile} from './mobile.js';
import {products,state,save,toggle,addCart,addBundle,money} from './store.js';
import {cities,nearestCity,readCity,persistCity} from './location.js';
import {searchProducts,normalizeSearch,navigationCollections,securityGroups} from './search.js';
import {isCatalogAccessory,catalogGroups,productGroup,groupLabel,matchesProductGroup,productDetails,descriptionParts,sellerText,availableBundles} from './product-details.js';
import {saveLocalRequest,listLocalRequests,deleteLocalRequest,encodeAttachment,requestTotals,requestText} from './requests.js';
const icons={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',compare:'<path d="M5 20V10m7 10V4m7 16V7"/>',cart:'<path d="m3 3 2 2 2 12h12l2-9H6"/><circle cx="9" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>',arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m5 12 4 4L19 6"/>',box:'<path d="m3 7 9-4 9 4v11l-9 4-9-4V7Zm0 0 9 5 9-5M12 12v10"/>',shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',support:'<path d="M4 13v-2a8 8 0 0 1 16 0v2M4 12H2v7h5v-7H4Zm16 0h2v7h-5v-7h3ZM17 21h-5"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',chevron:'<path d="m9 5 7 7-7 7"/>',filter:'<path d="M4 7h16M7 12h10M10 17h4"/>'};
const ico=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]||icons.box}</svg>`;
const priceLimit=Math.ceil(Math.max(...products.map(p=>p.price||0))/1000)*1000;
const categoryNames=[...new Set(products.filter(p=>p.source==='detsys').flatMap(p=>p.categories))].sort((a,b)=>a.localeCompare(b,'ru'));
const brandNames=[...new Set(products.map(p=>p.brand).filter(Boolean))].sort();
const collectionFor=(title,match)=>({title,bannerOnly:true,ids:products.filter(match).map(p=>p.id)});
const storefrontCategories = new Map([
  ['fpv-all',collectionFor('FPV-дроны и комплектующие',p=>productGroup(p)==='fpv-drones'||/fpv/i.test(p.name))],
  ['dji-all',collectionFor('Дроны DJI и промышленные',p=>productGroup(p)==='industrial-drones'||(/dji/i.test(p.name)&&/дрон|коптер|бпла/i.test(p.name)&&!/^для | для /i.test(p.name)))],
  ...navigationCollections(products, isCatalogAccessory),
  ['dji-mavic', { title: 'DJI Mavic', ids: [1004539, 1004533, 1004544, 1004543, 1004541, 1004542], bannerOnly: true }],
]);
const homeBanners = [
  {
    id: 'mavic',
    category: 'dji-mavic',
    label: 'DJI Mavic',
    title: 'Квадрокоптеры DJI Mavic',
    description: 'Mavic 3 и Mavic 4 Pro для аэросъёмки. Сравните модели и выберите подходящую комплектацию.',
    action: 'Смотреть DJI Mavic',
    image: './assets/hero/vector-mavic.jpg',
  },
  {
    id: 'detectors',
    category: 'featured-detectors',
    label: 'Детекторы БПЛА',
    title: 'Пассивные детекторы БПЛА',
    description: 'Портативные модели «Алдан», «Булат» и «Диспетчер». Характеристики и комплектации в каталоге.',
    action: 'Смотреть детекторы',
    image: './assets/hero/vector-trio.jpg',
  },
  {
    id: 'power', category: 'power-stations', label: 'Зарядные станции',
    title: 'Резервное питание для дома',
    description: 'EcoFlow DELTA 2, ALLPOWERS R600 и S200. Выберите зарядную станцию на случай отключения электричества.',
    action: 'Смотреть станции',
    image: './assets/hero/vector-power.jpg',
  },
  {
    id: 'equipment', label: 'Станции РЭБ',
    title: 'Подавители дронов и станции РЭБ',
    description: '«Капюшон», «Ромашка», «Гарпия» и «Скания».',
    action: 'Перейти в каталог',
    image: './assets/hero/vector-cases.jpg',
  },
];
let activeHomeBanner = homeBanners[0];

const pageSize=24;let catalogPage=1;
let searchDraft='',searchMatches=[],searchActive=-1;
let selectedCount=1;
const clampCount=value=>Math.max(1,Math.min(99,Math.trunc(Number(value))||1));
document.addEventListener('change',e=>{
 if(e.target.matches('.purchase-count input'))setPurchaseCount(e.target,e.target.value);
});
let productTab='description',lightboxProduct=null,lightboxIndex=0,requestDraft=null,requestSaving=false,requestsCache=[],requestsLoaded=false,requestsLoading=false,requestsError='';
let currentCity = readCity(), cityStatus = '', locating = false;
const featured=products.find(p=>/^(?:Радиоуправляемый\s+)?Квадрокоптер\s+DJI\b/i.test(p.name)&&p.price>0)||products.find(p=>p.price>0)||products[0];
const app=document.querySelector('#app'),modal=document.querySelector('#modal');let view = 'home', query = '', brand = '', category = '', min = 0, max = priceLimit, pricedOnly = false, sort = 'popular', differences = false;
let currentRoute = location.hash;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const catalogSorts = [['popular', 'По порядку каталога'], ['asc', 'Сначала дешевле'], ['desc', 'Сначала дороже']];
function catalogHash() {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: query, brand, category, min: min || '', max: max === priceLimit ? '' : max, priced: pricedOnly ? '1' : '', sort: sort === 'popular' ? '' : sort, page: catalogPage > 1 ? catalogPage : '' })) {
    if (value !== '') params.set(key, value);
  }
  return params.size ? `#catalog?${params}` : '#catalog';
}
function restoreRoute() {
  const hash = resolveProductHash(location.hash);
  if (hash !== location.hash) {
    history.replaceState(history.state, '', hash);
    currentRoute = hash;
  }
  const [page, search] = hash.slice(1).split('?');
  view = page || 'home';
  if (view !== 'catalog') return;
  const params = new URLSearchParams(search);
  query = searchDraft = (params.get('q') || '').trim().slice(0, 150);
  const requestedBrand = params.get('brand');
  brand = brandNames.includes(requestedBrand) ? requestedBrand : '';
  const requestedCategory = params.get('category');
  category = catalogCategoryOptions().some(([id]) => id === requestedCategory) ? requestedCategory : '';
  const readPrice = (key, fallback) => /^(?:0|[1-9]\d*)$/.test(params.get(key) || '') ? Math.min(priceLimit, Number(params.get(key))) : fallback;
  min = readPrice('min', 0);
  max = Math.max(min, readPrice('max', priceLimit));
  pricedOnly = params.get('priced') === '1';
  sort = catalogSorts.some(([id]) => id === params.get('sort')) ? params.get('sort') : 'popular';
  const requestedPage = Number(params.get('page'));
  catalogPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
}
function resetCatalog() {
  query = searchDraft = brand = category = '';
  min = 0; max = priceLimit; pricedOnly = false; sort = 'popular'; catalogPage = 1;
}
function nav(next, scroll = true) {
  if (next !== view && next.startsWith('product/')) {selectedCount=1;productTab='description';}
  closeMega(); closeSearch(); closeDialog();
  view = next;
  render();
  const target = next === 'catalog' ? catalogHash()
    : next.startsWith('product/') ? productHash(next.split('/')[1]) : `#${next}`;
  if (target !== location.hash) history.pushState(null, '', new URL(target, location.href));
  currentRoute = location.hash;
  if (scroll) window.scrollTo({top: 0, behavior: 'auto'});
}
function onRouteChange() {
  if (location.hash === currentRoute) return;
  currentRoute = location.hash;
  selectedCount=1;
  productTab = 'description';
  closeDialog();
  restoreRoute();
  render();
  window.scrollTo({top: 0, behavior: 'auto'});
}
window.addEventListener('hashchange', onRouteChange);
window.addEventListener('popstate', onRouteChange);
function toast(s){const t=modal.querySelector('.quick-status');if(modal.open&&t){t.textContent=s;clearTimeout(t.timer);t.timer=setTimeout(()=>t.textContent='',2500);return;}showToast(s)}
function showToast(s){const t=document.querySelector('#toast');t.textContent=s;t.classList.add('show');clearTimeout(window.tid);window.tid=setTimeout(()=>t.classList.remove('show'),2500)}
function brandLogo() {
  return `<a class="logo" href="#home"><span class="brand-mark" aria-hidden="true"></span>vector-snab</a>`;
}
function header(){return `<header><div class="container header-main">${brandLogo()}<form id="search-form" class="search">${ico('search')}<input id="product-search" name="search" role="combobox" aria-label="Поиск товаров" aria-autocomplete="list" aria-expanded="false" aria-controls="search-results" autocomplete="off" placeholder="Название, бренд или артикул" value="${escape(searchDraft)}"><button aria-label="Найти">${ico('arrow')}</button><div id="search-panel" class="search-suggestions" hidden><div id="search-results" role="listbox" aria-label="Подходящие товары"></div><button class="search-all" type="submit" hidden></button></div><span class="visually-hidden" id="search-status" role="status" aria-live="polite"></span></form><div class="header-actions">${[['compare','compare','Сравнение',state.compare.length],['favorites','heart','Избранное',state.favorites.length],['cart','cart','Корзина',Object.values(state.cart).reduce((a,b)=>a+b,0)]].map(([v,i,t,c])=>`<button data-nav="${v}" aria-label="${t}${c ? `, ${c}` : ''}" class="nav-icon ${view===v?'active':''}"><span>${ico(i)}${c?`<b>${c}</b>`:''}</span><small>${t}</small></button>`).join('')}</div></div>${storefrontNavigation()}${megaMenu()}</header>`}
function storefrontNavigation() {
  const links = [...storefrontCategories].filter(([, entry]) => !entry.bannerOnly).map(([id, { title }]) => {
    const current = view === 'catalog' && category === id;
    const label = id === 'chop' ? 'Для ЧОП' : title;
    return `<button type="button" data-storefront-category="${id}" ${current ? 'aria-current="page"' : ''}>${escape(label)}</button>`;
  }).join('');
  return `<nav class="container storefront-nav" aria-label="Каталог и контакты">
    <button class="catalog-btn" data-mega aria-expanded="false" aria-controls="mega-menu"><span class="menu-lines">☰</span> Каталог</button>
    <div class="storefront-nav-categories">${links}</div>
    <div class="nav-help">
      <button data-info="Доставка и оплата" title="Доставка и оплата"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M4 17H2V5h13v12H8m7-9h4l3 5v4h-2m-5 0h1"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/></svg>Доставка и оплата</button>
      <button data-contacts title="Контакты">${ico('support')}Контакты</button>
    </div>
    
  </nav>`;
}
function photo(p,extra=''){return `<img class="drone-photo ${extra}" src="${escape(p.image)}" alt="${escape(p.name)}" loading="lazy">`}
function buyButton(p,compact=false){return p.price>0?`<button class="${compact?'add-cart '+(state.cart[p.id]?'added':''):'primary'}" data-add="${p.id}" aria-label="В корзину ${escape(p.name)}">${compact?ico(state.cart[p.id]?'check':'cart'):'В корзину'}</button>`:`<button class="${compact?'request-price':'primary'}" data-request-price="${p.id}" aria-label="Уточнить цену ${escape(p.name)}">${compact?'Уточнить цену':'Уточнить цену'}</button>`}
function discount(p){return p.price>0&&p.oldPrice>p.price?(p.oldPrice-p.price)/p.oldPrice:0}
const catalogById = new Map(products.map(product => [product.id, product]));
function card(p){return `<article class="product-card"><div class="product-image"><a class="image-link" href="${productHash(p.id)}" aria-label="Открыть карточку ${escape(p.name)}">${photo(p)}</a><button class="quick-view-button" data-detail="${p.id}">Быстрый просмотр</button><div class="card-tools"><button data-toggle="favorites" data-id="${p.id}" class="${state.favorites.includes(p.id)?'is-active':''}" aria-label="В избранное ${escape(p.name)}" aria-pressed="${state.favorites.includes(p.id)}">${ico('heart')}</button><button data-toggle="compare" data-id="${p.id}" class="${state.compare.includes(p.id)?'is-active':''}" aria-label="Сравнить ${escape(p.name)}" aria-pressed="${state.compare.includes(p.id)}">${ico('compare')}</button></div></div><div class="product-body">${p.price>0?'':'<span class="availability">По запросу</span>'}<a class="product-title" href="${productHash(p.id)}">${escape(p.name)}</a><p class="product-spec">${productDetails(p).facts.length?productDetails(p).facts.filter(f=>!['Производитель','Бренд','Модель','Тип применения'].includes(f.label)).slice(0,2).map(f=>escape(f.label+': '+f.value)).join(' · '):escape(productCategory(p))}</p><div class="price-row ${p.price==null?'on-request':''}"><div>${p.oldPrice>p.price&&p.price>0?`<del>${money(p.oldPrice)}</del>`:''}<strong>${money(p.price)}</strong></div>${buyButton(p,true)}</div></div></article>`}

function home() {
  const popular = [1002956,1004544,1001927,1001749,1013451,1004469].map(id=>products.find(p=>p.id===id)).filter(Boolean);
  return `<main class="container home-page">${hero()}
    <section class="popular"><div class="section-heading"><h2>Популярные товары</h2><button class="text-link" data-nav="catalog">Весь каталог ${ico('arrow')}</button></div>
      ${rail(popular.map(card).join(""),"home-products","товары")}
    </section>
    ${homeShopSections()}
    ${reviewsSection()}
    <section class="help-band"><div><h2>Остались вопросы?</h2><p>Поможем разобраться с моделью, комплектацией и условиями покупки.</p></div><button class="primary" data-inquiry="Написать">Написать ${ico('arrow')}</button></section>
  </main>`;
}
function filtered() {
  const collection = storefrontCategories.get(category);
  const inventory = collection
    ? collection.ids.map(id => catalogById.get(id)).filter(Boolean)
    : products.filter(p => matchesProductGroup(p, category));
  const ps = searchProducts(inventory, query).filter(p =>
    (!brand || p.brand === brand) && (!pricedOnly || p.price > 0) &&
    (p.price > 0 ? p.price >= min && p.price <= max : min === 0 && max === priceLimit));
  if (sort === 'asc') ps.sort((a,b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  if (sort === 'desc') ps.sort((a,b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
  if (sort === 'discount') ps.sort((a,b) => discount(b) - discount(a));
  // Stable partition before pagination preserves the chosen order within each group.
  const accessories = collection?.accessoryIds;
  if (accessories && (query || sort !== 'popular')) {
    ps.sort((a,b) => Number(accessories.has(a.id)) - Number(accessories.has(b.id)));
  }
  return ps;
}

function filterFields() {
  const options = (entries, value) => entries.map(([id, name]) => `<option value="${escape(id)}" ${id === value ? 'selected' : ''}>${escape(name)}</option>`).join('');
  return `<form class="catalog-filter-form" data-catalog-filters>
    <label>Бренд<select name="brand">${options([['', 'Все бренды'], ...brandNames.map(name => [name, name])], brand)}</select></label>
    <label>Категория<select name="category">${options(catalogCategoryOptions(), category)}</select></label>
    <fieldset><legend>Цена, ₽</legend><div class="budget-fields">
      <label>От<input type="number" name="min" min="0" max="${priceLimit}" inputmode="numeric" placeholder="0" value="${min || ''}"></label>
      <label>До<input type="number" name="max" min="0" max="${priceLimit}" inputmode="numeric" placeholder="${priceLimit}" value="${max === priceLimit ? '' : max}"></label>
    </div></fieldset>
    <label class="price-check"><input name="priced" type="checkbox" ${pricedOnly ? 'checked' : ''}> Только с указанной ценой</label>
    <p class="filter-form-error" role="alert"></p>
    <button class="primary" type="submit">Показать товары</button>
  </form>`;
}
function appliedFilters() {
  const labels = [[
    'query', query ? 'Поиск: ' + query : '',
  ], ['brand', brand], ['category', category && catalogCategoryOptions().find(([id]) => id === category)?.[1]],
    ['min', min ? 'От ' + money(min) : ''], ['max', max !== priceLimit ? 'До ' + money(max) : ''], ['priced', pricedOnly ? 'С ценой' : '']];
  const chips = labels.filter(([, label]) => label).map(([id, label]) => `<button type="button" data-clear-filter="${id}" aria-label="Снять фильтр: ${escape(label)}">${escape(label)} <span aria-hidden="true">×</span></button>`).join('');
  return chips ? `<div class="applied-filters">${chips}<button type="button" data-reset>Сбросить всё</button></div>` : '';
}
function securityNav(current){
  const group=catalogGroups.find(g=>g.id==='chop');
  const links=[['chop','Все спецсредства'],...group.children];
  if(!links.some(([id])=>id===current))return '';
  return '<nav class="category-chips security-nav" aria-label="Спецсредства для ЧОП">'+links.map(([id,title])=>
    '<button data-category="'+id+'" '+(id===current?'aria-current="page"':'')+'>'+title+'</button>').join('')+'</nav>';
}
function catalog() {
  if (category === 'chop' && !storefrontCategories.get(category).ids.length) {
    return `<main class="container inner catalog-page">
      <div class="breadcrumbs"><a href="#home">Главная</a> / <a href="#catalog">Каталог</a></div>
      <h1>${escape(storefrontCategories.get(category).title)}</h1>
      <ul class="security-groups">${securityGroups.map(([name])=>`<li>${escape(name)}</li>`).join('')}</ul>
      <p class="muted">Карточки товаров пока не опубликованы.</p>
    </main>`;
  }
  const matches = filtered();
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  catalogPage = Math.min(catalogPage, pages);
  const start = (catalogPage - 1) * pageSize;
  const shown = matches.slice(start, start + pageSize);
  const title = category ? catalogCategoryOptions().find(([id]) => id === category)?.[1] : 'Каталог товаров';
  return `<main class="container inner catalog-page"><div class="breadcrumbs"><a href="#home">Главная</a> / Каталог</div>
    <div class="section-heading"><h1>${escape(title || 'Каталог товаров')}</h1><span class="count">Товаров: ${matches.length}</span></div>
    ${securityNav(category)}
    <div class="catalog-layout"><aside class="filters"><h2>Фильтры</h2>${filterFields()}</aside><div>
      <div class="catalog-toolbar"><span>Показано ${matches.length ? start + 1 : 0}–${Math.min(start + pageSize, matches.length)} из ${matches.length}</span>
        <button class="mobile-filter" data-filter>${ico('filter')} Фильтры</button>
        <div class="sort-control"><span>Сортировка</span>${selectControl('sort', 'Сортировка', catalogSorts, sort)}</div>
      </div>${appliedFilters()}
      <div class="product-grid catalog-grid">${shown.length ? shown.map(card).join('') : empty('Ничего не нашлось', 'Попробуйте изменить запрос или сбросить фильтры.', 'Сбросить фильтры', 'reset')}</div>
      ${pages > 1 ? `<nav class="pagination" aria-label="Страницы каталога"><button data-page="${catalogPage - 1}" ${catalogPage === 1 ? 'disabled' : ''}>Назад</button>${pageButtons(pages)}<button data-page="${catalogPage + 1}" ${catalogPage === pages ? 'disabled' : ''}>Далее</button></nav>` : ''}
    </div></div></main>`;
}
function empty(title,text,button='Перейти в каталог',action='catalog',icon='box'){return `<div class="empty">${ico(icon)}<h2>${title}</h2><p>${text}</p><button class="primary" ${action==='reset'?'data-reset':`data-nav="${action}"`}>${button}</button></div>`}
function favorites(){return `<main class="container inner"><div class="section-heading"><div><h1>Избранное</h1></div><span>Товаров: ${state.favorites.length}</span></div><div class="product-grid">${state.favorites.length?products.filter(p=>state.favorites.includes(p.id)).map(card).join(''):empty('Сохраните то, что нравится','Нажмите на сердечко в карточке товара, чтобы сохранить его здесь.',undefined,undefined,'heart')}</div></main>`}
function compare(){const ps=products.filter(p=>state.compare.includes(p.id));const keys=[...new Set(ps.flatMap(p=>productDetails(p).facts.map(f=>f.key)))];const rows=[['Цена',p=>money(p.price)],['Категория',productCategory],['Артикул',p=>p.sku||'Не указан'],...keys.map(key=>{const label=ps.flatMap(p=>productDetails(p).facts).find(f=>f.key===key).label;return [label,p=>productDetails(p).facts.find(f=>f.key===key)?.value||'Не указано'];})];return `<main class="container inner"><div class="section-heading"><div><h1>Сравнение товаров</h1><p>Характеристики из описаний — до четырёх товаров</p></div>${ps.length===1?'<button class="secondary" data-nav="catalog">Добавить второй товар</button>':''}${ps.length?`<label class="switch"><input id="differences" type="checkbox" ${differences?'checked':''}> Только различия</label>`:''}</div>${ps.length?`<div class="comparison"><table><thead><tr><th>Характеристики</th>${ps.map(p=>`<th><button class="remove" data-toggle="compare" data-id="${p.id}" aria-label="Убрать ${escape(p.name)}">${ico('close')}</button>${photo(p)}<h3><a href="${productHash(p.id)}">${escape(p.name)}</a></h3>${buyButton(p)}</th>`).join('')}</tr></thead><tbody>${rows.filter(([t,fn])=>!differences||new Set(ps.map(fn)).size>1).map(([t,fn])=>`<tr><th>${escape(t)}</th>${ps.map(p=>`<td>${escape(fn(p))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty('Сравните возможности','Добавьте товары к сравнению с помощью значка в карточке.',undefined,undefined,'compare')}</main>`}

function cart(){const ps=products.filter(p=>state.cart[p.id]),total=ps.reduce((s,p)=>s+p.price*state.cart[p.id],0);return `<main class="container inner"><div class="section-heading"><div><h1>Корзина</h1></div>${ps.length?'<button class="text-link" data-clear-cart>Очистить корзину</button>':''}</div>${ps.length?`<div class="cart-layout"><div class="cart-items">${ps.map(p=>`<article class="cart-item">${photo(p)}<div><a class="product-title" href="${productHash(p.id)}">${escape(p.name)}</a><p>${escape(p.category)}</p><button class="text-link" data-toggle="favorites" data-id="${p.id}">${state.favorites.includes(p.id)?'В избранном':'В избранное'}</button></div><div class="quantity"><button data-qty="${p.id}" data-delta="-1" aria-label="Уменьшить количество ${escape(p.name)}">−</button><span>${state.cart[p.id]}</span><button data-qty="${p.id}" data-delta="1" aria-label="Увеличить количество ${escape(p.name)}">+</button></div><strong>${money(p.price*state.cart[p.id])}</strong><button class="remove" data-delete="${p.id}" aria-label="Удалить ${escape(p.name)}">${ico('close')}</button></article>`).join('')}</div><aside class="order-summary"><h2>Ваш заказ</h2><p><span>Товары (${Object.values(state.cart).reduce((a,b)=>a+b,0)})</span><span>${money(total)}</span></p><p><span>Доставка</span><span>Уточняется</span></p><div class="total"><span>Стоимость товаров</span><strong>${money(total)}</strong></div><button class="primary" data-checkout>Перейти к оформлению ${ico('arrow')}</button><div class="company-order"><button data-quote-cart>Оформить на организацию</button></div></aside></div>`:empty('Здесь пока пусто','Выберите товары в каталоге, и они появятся здесь.')}</main>`}
Object.assign(icons,{
  phone:'<path d="M5 3h4l2 5-3 2a17 17 0 0 0 6 6l2-3 5 2v4q0 2-2 2C10 20 4 14 3 5q0-2 2-2Z"/>',
  mail:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>',
  truck:'<path d="M4 17H2V5h13v12H8m7-9h4l3 5v4h-2m-5 0h1"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/>',
  payment:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
  files:'<path d="M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4"/>'
});
const contactData=[
  ['phone','Телефон','+7 (000) 482-17-36','tel:+70004821736'],
  ['mail','Электронная почта','info@vector-snab.example','mailto:info@vector-snab.example']
];
const storeContacts='<div class="store-contact">'+contactData.map(([,label,value,href])=>`<a href="${href}" aria-label="${label}: ${value}">${value}</a>`).join('')+'</div>';
function footer(){return `<footer id="site-footer" tabindex="-1"><div class="container footer-main">
  <div>${brandLogo()}<p>Техника, запчасти и спецсредства для частных клиентов и организаций.</p>
    ${storeContacts}
    <button class="call-back" data-inquiry="Обратный звонок"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 1C10 20 4 14 3 6q0-3 1-3Z"/></svg>Обратный звонок</button>
  </div>
  <div><strong>Каталог</strong>
    <button data-storefront-category="fpv-all">FPV-дроны и комплектующие</button>
    <button data-storefront-category="dji-all">Дроны DJI и промышленные</button>
    <button data-storefront-category="reb">РЭБ и защита от БПЛА</button>
    <button data-storefront-category="featured-detectors">Обнаружение и перехват дронов</button>
    <button data-nav="catalog">Весь каталог →</button>
  </div>
  <div><strong>Организациям</strong>
    <button data-nav="business">Для компаний</button>
    <button data-inquiry="Получить прайс-лист">Получить прайс-лист</button>
    <button data-inquiry="Комплексные поставки">Комплексные поставки</button>
    <button data-inquiry="ЭДО и документы">ЭДО и документы</button>
  </div>
  <div><strong>Покупателям</strong><button data-info="Доставка и оплата">Доставка и оплата</button><button data-contacts>Контакты</button></div>
  </div><div class="container footer-bottom"><span>© 2026 vector-snab.</span><button data-info="Конфиденциальность">Конфиденциальность</button></div></footer>`}
const phoneLayout = window.matchMedia('(max-width: 767px)');
phoneLayout.addEventListener('change', () => render());
function render(){app.innerHTML=header()+(view.startsWith('product/')?productPage(Number(view.split('/')[1])):({home,catalog,favorites,compare,cart,business:businessPage,requests:requestsPage}[view]||home)())+footer();if(phoneLayout.matches || document.documentElement.hasAttribute("data-mobile-review"))mountMobile(app,view,ico);const p=view.startsWith('product/')?products.find(p=>p.id===Number(view.split('/')[1])):null;document.title=p?`${p.name} — vector-snab`:'vector-snab — магазин дронов';}

function setPurchaseCount(input,value){
  input.value=clampCount(value);
  if(!input.closest('dialog'))selectedCount=Number(input.value);
}
function purchaseRow(p,count=1){
  return `<div class="purchase-row">
            ${p.price>0?`<div class="purchase-count">
              <button data-step="-1" aria-label="Уменьшить количество">−</button>
              <input aria-label="Количество" inputmode="numeric" maxlength="2" value="${count}">
              <button data-step="1" aria-label="Увеличить количество">+</button>
            </div>`:''}
            ${buyButton(p)}
            <button class="purchase-icon" aria-label="Сравнить" data-toggle="compare" data-id="${p.id}" aria-pressed="${state.compare.includes(p.id)}">${ico('compare')}</button>
            <button class="purchase-icon" aria-label="В избранное" data-toggle="favorites" data-id="${p.id}" aria-pressed="${state.favorites.includes(p.id)}">${ico('heart')}</button>
          </div>
        </div>`;
}
function syncDialog(){
  for(const b of modal.querySelectorAll('[data-toggle]')){
    const active=state[b.dataset.toggle].includes(+b.dataset.id);
    b.setAttribute('aria-pressed',String(active));
  }
}
function detail(id){
  const p=catalogById.get(id);
  if(!p)return;
  const excerpt=renderDescription(p,true);
  openDialog(`<div class="quick-product">
    <div class="detail-media">${photo(p,'detail-main-photo')}${productGallery(p)}</div>
    <section class="quick-summary">
      <div class="product-meta"><span>${escape(productCategory(p))}</span><span>Арт. ${escape(p.sku||String(p.id))}</span></div>
      <h3><a href="${productHash(p.id)}">${escape(p.name)}</a></h3>
      ${excerpt && excerpt!==escape(p.name)?`<p class="quick-excerpt">${excerpt}</p>`:''}
      <strong class="quick-price">${money(p.price)}</strong>
      ${purchaseRow(p)}
      <div role="status" class="quick-status"></div>
      <a class="quick-link" href="${productHash(p.id)}">Перейти на страницу товара ${ico('arrow')}</a>
    </section>
  </div>`,{title:'Быстрый просмотр',className:'quick-dialog'});
}
const info={'Цена по запросу':'В выгрузке для этого товара нет действующей цены. Стоимость нужно уточнить перед оформлением. Локальная версия пока не отправляет запросы.','Гарантия и сервис':'Условия гарантии и сервисного обслуживания зависят от модели и поставщика. Перед коммерческим запуском здесь появятся условия обслуживания, сроки и контакты сервисного центра.','Как выбрать дрон':'Выберите категорию и бюджет в каталоге. В быстром просмотре можно оценить модель, а в полной карточке — прочитать всё описание и посмотреть фотографии. Добавьте до четырёх товаров в сравнение.','О магазине':'vector-snab — магазин квадрокоптеров, комплектующих и портативных электростанций.','Конфиденциальность':'Избранное, сравнение, корзина и выбранный город сохраняются в вашем браузере. Для определения города используются координаты браузера только с вашего разрешения; приложение сопоставляет их с локальным списком городов. Серверу магазина координаты не отправляются.'};

function deliveryInfo(){return `<div class="purchase-info"><div><span class="service-icon">${ico('truck')}</span><h3>Доставка</h3><p>СДЭК до пункта выдачи по России — 1–3 дня.</p><p>Курьер по Москве и области — на следующий день.</p></div><div><span class="service-icon">${ico('payment')}</span><h3>Оплата</h3><p>Карта, СБП, наличные при получении.</p></div><div><span class="service-icon">${ico('files')}</span><h3>Для организаций</h3><p>Счёт, договор, ЭДО и закрывающие документы.</p></div></div>`}
function showInfo(t){
 if(t==='Доставка и оплата')return openDialog(deliveryInfo(),{title:t,className:'delivery-dialog'});
 openDialog(`<div class="info-content"><p>${escape(info[t]||'Информация скоро появится.')}</p></div>`,{title:t,footer:'<button class="primary" data-close>Понятно</button>'});}
function checkout(business=false) {
  const items=products.filter(p=>state.cart[p.id]).map(p=>({id:p.id,name:p.name,price:p.price,quantity:state.cart[p.id]}));
  if(!items.length)return;
  const title=business?'Заказ для организации':'Оформление заказа';
  const total=money(requestTotals(items).known);
  openDialog(`<form id="contact-request" class="inquiry checkout-form" data-subject="${title}">
    <details><summary>Товары (${items.reduce((sum,p)=>sum+p.quantity,0)}) <strong>${total}</strong></summary>
    ${items.map(p=>`<div><span>${escape(p.name)} × ${p.quantity}</span><b>${money(p.price*p.quantity)}</b></div>`).join('')}</details>
    ${business?'<label>Организация или ИП<input name="company" required autocomplete="organization" maxlength="160"></label>':''}
    <label>${business?'Контактное лицо':'Имя и фамилия'}<input name="name" autocomplete="name" maxlength="100" required></label>
    <label>Телефон<input type="tel" name="contact" autocomplete="tel" placeholder="+7 (___) ___-__-__" required maxlength="24"></label>
    <label>Город доставки<input name="city" autocomplete="address-level2" required maxlength="120" value="${escape(currentCity?.name||'')}"></label>
    <label>Комментарий<textarea name="comment" rows="2" maxlength="2000" placeholder="Например, удобное время для связи"></textarea></label>
    <span role="alert"></span><button type="submit" class="primary">Отправить заявку</button>
  </form>`,{title,className:'contacts-dialog'});
  modal.querySelector('form').orderItems=items;
  modal.querySelector('input').focus();
}
function selectControl(name,label,options,value){
  const selected=options.find(([v])=>v===value)||options[0];
  return `<div class="select-control" data-select="${name}"><button type="button" class="select-trigger" role="combobox" aria-label="${escape(label)}" aria-expanded="false" aria-haspopup="listbox" aria-controls="options-${name}"><span>${escape(selected[1])}</span>${ico('chevron')}</button><div class="select-menu" id="options-${name}" role="listbox" aria-label="${escape(label)}" hidden>${options.map(([v,text])=>`<button type="button" role="option" tabindex="-1" data-select-value="${escape(v)}" aria-selected="${v===value}"><span>${escape(text)}</span>${v===value?ico('check'):''}</button>`).join('')}</div></div>`;
}
function closeSelects(except=null){document.querySelectorAll('.select-control').forEach(control=>{if(control!==except){control.querySelector('.select-menu').hidden=true;control.querySelector('.select-trigger').setAttribute('aria-expanded','false');}});}
function openSelect(control,focus=false){
  closeSelects(control);const menu=control.querySelector('.select-menu'),trigger=control.querySelector('.select-trigger');menu.hidden=false;trigger.setAttribute('aria-expanded','true');
  menu.classList.remove('above');const rect=trigger.getBoundingClientRect();const below=innerHeight-rect.bottom-12,above=rect.top-12;const up=below<180&&above>below;
  menu.classList.toggle('above',up);menu.style.maxHeight=Math.max(100,Math.min(260,up?above:below))+'px';
  if(focus)(menu.querySelector('[aria-selected="true"]')||menu.querySelector('[role="option"]'))?.focus({preventScroll:true});
}
function chooseSelect(control,value){const name=control.dataset.select;if(name==='brand')brand=value;if(name==='category')category=value;if(name==='sort')sort=value;catalogPage=1;nav('catalog',false);document.querySelector(`[data-select="${name}"] .select-trigger`)?.focus({preventScroll:true});}

function hero() {
  const banner = activeHomeBanner;
  return `<section class="hero-window"><div class="hero featured-hero" aria-label="Подборки каталога">
    <img class="featured-hero-image" src="${escape(banner.image)}" alt="" width="1920" height="800" fetchpriority="high">
    <div class="hero-copy" id="featured-hero-content" aria-live="polite">
      <h1>${escape(banner.title)}</h1>
      <p>${escape(banner.description)}</p>
      <button type="button" class="primary" ${banner.category ? `data-storefront-category="${banner.category}"` : 'data-nav="catalog"'}>${escape(banner.action)} ${ico('arrow')}</button>
    </div>
    </div><div class="featured-hero-controls" role="group" aria-label="Переключить подборку">
      <button data-slide="-1" aria-label="Предыдущий баннер">${ico('chevron')}</button>
      ${homeBanners.map((item,i)=>`<button class="slide-mark" data-home-banner="${item.id}" aria-label="Баннер ${i+1} из ${homeBanners.length}, ${item.label}" aria-pressed="${item===banner}"></button>`).join('')}
      <button data-slide="1" aria-label="Следующий баннер">${ico('chevron')}</button>
    </div>
  </section>`;
}
function productGallery(p){return p.images.length>1?`<div class="gallery" aria-label="Фотографии товара">${p.images.map((image,i)=>`<button data-gallery="${escape(image)}" aria-label="Фото ${i+1} товара" aria-pressed="${i===0}"><img src="${escape(image)}" alt="Фото ${i+1}" loading="lazy"></button>`).join('')}</div>`:'';}
function productPage(id) {
  const p = products.find(item => item.id === id);
  if (!p) return `<main class="container inner">${empty('Товар не найден','Вернитесь в каталог и выберите другую модель.')}</main>`;
  const details = productDetails(p);
  return `<main class="container inner product-page reference-product">
    <div class="breadcrumbs"><a href="#home">Главная</a> / <a href="${escape(catalogHash())}">Каталог</a> / ${escape(productCategory(p))}</div>
    <div class="product-detail-grid">
      <section class="product-summary">
        <div class="product-overview">
          <div class="product-meta"><span>${escape(productCategory(p))}</span><span>Арт. ${escape(p.sku || String(p.id))}</span></div>
          <h1>${escape(p.name)}</h1>
          <strong class="page-price">${money(p.price)}</strong>
          ${purchaseRow(p,selectedCount)}
        <div class="product-purchase-details">
          ${variantSelector(p)}
          <div class="product-purchase-terms" role="note">
            <p>Обращаем ваше внимание на&nbsp;то,&nbsp;что вся информация,&nbsp;размещённая на&nbsp;сайте,&nbsp;носит информационный характер и&nbsp;не&nbsp;является публичной офертой,&nbsp;определяемой положениями пункта&nbsp;2 статьи&nbsp;437 ГК&nbsp;РФ.</p>
            <p>Для&nbsp;получения точной информации о&nbsp;характеристиках,&nbsp;а&nbsp;также актуальной стоимости товаров и&nbsp;услуг обращайтесь к&nbsp;менеджерам компании.</p>
          </div>
        </div>
      </section>
      <div class="page-media"><button class="photo-zoom" data-lightbox="${p.id}" aria-label="Увеличить фото ${escape(p.name)}">${photo(p,'detail-main-photo')}<span>${ico('search')}</span></button>${productGallery(p)}</div>
    </div>
    ${productPanels(p)}
    <div class="product-bottom-actions"><a class="primary" href="${escape(catalogHash())}">Вернуться в каталог</a><button class="secondary" data-description-top>К началу товара</button></div>
  </main>`;
}
function openDialog(content,{title='Информация',className='',footer=''}={}){
  closeSelects();modal.className=className;modal.setAttribute('aria-label',title);modal.innerHTML=`<div class="modal-shell"><div class="modal-header"><h2>${escape(title)}</h2><button class="modal-close" data-close aria-label="Закрыть окно" autofocus>${ico('close')}</button></div><div class="modal-body">${content}</div>${footer?`<div class="modal-footer">${footer}</div>`:''}</div>`;
  if(!modal.open){document.documentElement.classList.add('modal-open');modal.showModal();}modal.scrollTop=0;modal.querySelector('.modal-body').scrollTop=0;modal.querySelector('.modal-close')?.focus({preventScroll:true});
}
function inquiryDialog(subject){
 const business=!['Обратный звонок','Написать'].includes(subject);
 openDialog(`<form id="contact-request" class="inquiry" data-subject="${escape(subject)}">
   ${business?'<label>Организация<input name="company" autocomplete="organization" maxlength="160" placeholder="Необязательно"></label>':''}
   <label>Имя<input name="name" autocomplete="name" maxlength="100" required pattern=".*\\S.*"></label>
   <label>Телефон<input type="tel" name="contact" autocomplete="tel" placeholder="+7 (___) ___-__-__" required maxlength="24"></label>
   <label>Комментарий<textarea name="comment" rows="3" maxlength="2000" placeholder="${business?'Что вас интересует?':'Ваш вопрос или удобное время для звонка'}"></textarea></label>
   <span role="alert"></span><button type="submit" class="primary">Сохранить заявку</button>
 </form>`,{title:subject,className:'contacts-dialog'});
 modal.querySelector('input').focus();
}
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(form.id!=='contact-request')return;
 e.preventDefault();
 const button=form.querySelector('button');
 if(button.disabled)return;
 button.disabled=true;
 try{
   if(form.orderItems){
     const data=Object.fromEntries(new FormData(form));
     if(!data.name.trim()||!data.city.trim()||('company' in data&&!data.company.trim()))throw Error('Заполните обязательные поля.');
     if(!/^[+\d ()-]+$/.test(data.contact)||!/^\d{10,15}$/.test(data.contact.replace(/\D/g,'')))throw Error('Проверьте номер телефона.');
     const id=form.orderId ||= crypto.randomUUID();
     const send=url=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id,items:form.orderItems.map(({id,quantity})=>({id,quantity}))})}).catch(()=>null);
     let response=await send('/api/orders');
     if(location.port==='5173'&&['localhost','127.0.0.1'].includes(location.hostname)&&response?.headers.get('content-type')?.includes('text/html')){
       response=await send('http://'+location.hostname+':5174/api/orders');
     }
     const result=await response?.json().catch(()=>null);
     if(!response?.ok||!result?.accepted||result.id!==id)throw Error('Отправку не удалось подтвердить. Проверьте соединение и повторите попытку.');
     if(modal.open&&form.isConnected)openDialog(`<div class="order-confirmed">${ico('check')}<p>В ближайшее время менеджер свяжется с вами.</p></div>`,{title:'Благодарим вас за заказ!',className:'contacts-dialog',footer:'<button class="primary" data-close>Понятно</button>'});
     return;
   }
   await saveLocalRequest({...Object.fromEntries(new FormData(form)),type:'inquiry',subject:form.dataset.subject,items:form.orderItems||[]});
   requestsLoaded=false;
   if(modal.open&&form.isConnected)openDialog('<p>Заявка сохранена только на этом устройстве и не отправлена менеджеру. Скачать её можно в разделе «Мои заявки».</p>',{title:'Заявка сохранена',footer:'<button class="primary" data-view-inquiries>Мои заявки</button>'});
 }catch(err){form.querySelector('[role=alert]').textContent=err.message;button.disabled=false}
});
async function copyContact(button){
  const status=button.closest('.modal-body').querySelector('.contact-status');
  try {
    await navigator.clipboard.writeText(button.dataset.copyContact);
    status.textContent='Скопировано';
    button.innerHTML=ico('check');
    clearTimeout(status.timer);
    status.timer=setTimeout(()=>{status.textContent=''},2000);
    setTimeout(()=>{button.innerHTML=ico('copy')},2000);
  } catch {
    const range=document.createRange();
    range.selectNodeContents(button.previousElementSibling.lastElementChild.lastChild);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    status.textContent='Скопируйте выделенный текст вручную';
  }
}
function contactsDialog() {
  const rows=contactData.map(([icon,label,value,href])=>`
    <div class="contact-line">
      <a href="${href}"><span class="service-icon">${ico(icon)}</span><span><small>${label}</small>${value}</span></a>
      <button data-copy-contact="${value}" aria-label="Скопировать: ${value}" title="Скопировать">${ico('copy')}</button>
    </div>`).join('');
  openDialog(`<div class="contact-list">${rows}</div><div class="contact-status" role="status"></div>`,{
    title:'Контакты',className:'contacts-dialog contact-card',
    footer:`<button class="primary" data-inquiry="Обратный звонок">${ico('phone')} Обратный звонок</button>`
  });
}
function closeDialog(){if(modal.open)modal.close();document.documentElement.classList.remove('modal-open');}
modal.addEventListener('close',()=>{if(!modal.open)document.documentElement.classList.remove('modal-open');});
modal.addEventListener('click',e=>{if(e.target===modal)closeDialog();});
modal.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});

let cityRevision=0;
function refreshCity(){document.querySelectorAll('[data-city-name]').forEach(el=>el.textContent=currentCity?.name||'Выберите город');document.querySelectorAll('[data-delivery-city]').forEach(el=>el.textContent=currentCity?'Ваш город: '+currentCity.name:'Выберите город доставки');document.querySelectorAll('[data-city-offer]').forEach(el=>el.textContent=currentCity?.name||'Россия');const status=document.querySelector('[data-city-status]');if(status)status.textContent=cityStatus;document.querySelectorAll('[data-locate]').forEach(b=>{b.disabled=locating;b.textContent=locating?'Определяем город…':'Определить автоматически';});}
function setCity(name){const normalized=name.trim().replace(/\s+/g,' ');if(normalized.length<2||normalized.length>60)return;currentCity=cities.find(c=>c.name.toLocaleLowerCase('ru')===normalized.toLocaleLowerCase('ru'))||{name:normalized,inCity:''};cityRevision++;persistCity(currentCity);cityStatus='Город сохранён';refreshCity();closeDialog();toast('Ваш город: '+currentCity.name);}
function cityDialog(){openDialog(`<div class="city-content"><p>Город помогает показать подходящее предложение. Вы можете изменить его в любой момент.</p><button class="secondary locate-button" data-locate ${locating?'disabled':''}>${locating?'Определяем город…':'Определить автоматически'}</button><p class="city-status" data-city-status role="status">${escape(cityStatus||'Браузер запросит разрешение на определение местоположения.')}</p><div class="city-choices">${cities.slice(0,12).map(c=>`<button data-city-choice="${escape(c.name)}">${escape(c.name)}</button>`).join('')}</div><form id="city-form"><label for="city-input">Или укажите свой город</label><input id="city-input" name="city" required minlength="2" maxlength="60" autocomplete="address-level2" placeholder="Название города" value="${escape(currentCity?.name||'')}"></form><p class="city-note">Автоопределение работает для городов из встроенного списка. Если город не найден или доступ запрещён, введите его вручную.</p></div>`,{title:'Ваш город',className:'city-dialog',footer:'<button class="primary" form="city-form" type="submit">Сохранить город</button>'});}
function locateCity(){
  if(locating)return;if(!navigator.geolocation){cityStatus='Браузер не поддерживает геолокацию. Укажите город вручную.';refreshCity();return;}
  locating=true;cityStatus='Определяем город…';refreshCity();const revision=cityRevision;
  navigator.geolocation.getCurrentPosition(position=>{locating=false;if(revision!==cityRevision)return;const found=nearestCity(position.coords.latitude,position.coords.longitude,position.coords.accuracy);if(found){currentCity=found;persistCity(found);cityStatus='Город определён: '+found.name;}else cityStatus='Не удалось точно определить город по локальному списку. Введите его вручную.';refreshCity();},error=>{locating=false;if(revision!==cityRevision)return;cityStatus=error.code===1?'Доступ к местоположению закрыт. Выберите город вручную.':'Не удалось определить местоположение. Укажите город вручную.';refreshCity();},{enableHighAccuracy:false,timeout:8000,maximumAge:3600000});
}

document.addEventListener('click',e=>{
  const option=e.target.closest('[data-select-value]');if(option){chooseSelect(option.closest('.select-control'),option.dataset.selectValue);return;}
  const trigger=e.target.closest('.select-trigger');if(trigger){const control=trigger.closest('.select-control');if(trigger.getAttribute('aria-expanded')==='true')closeSelects();else openSelect(control);return;}
  if(!e.target.closest('.select-control'))closeSelects();
  if(!e.target.closest('.mega-menu')&&!e.target.closest('[data-mega]'))closeMega();
  const searchForm=e.target.closest('#search-form');
  if(!searchForm)closeSearch();
  else if(e.target===searchForm || e.target.closest('#search-form > svg')){
    searchForm.querySelector('#product-search').focus();
  }
  const b=e.target.closest('button');if(!b)return;
  if (b.dataset.move) {
    const track=b.parentElement.querySelector('.rail-track');
    const step=track.children[1].offsetLeft-track.children[0].offsetLeft;
    const end=track.scrollWidth-track.clientWidth;
    const dir=Number(b.dataset.move);
    const left=dir<0 && track.scrollLeft<2 ? end : dir>0 && track.scrollLeft>=end-2 ? 0 : track.scrollLeft+dir*step;
    track.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    return;
  }
  if (b.dataset.slide || b.dataset.homeBanner) {
    const banner = b.dataset.slide ? homeBanners[(homeBanners.indexOf(activeHomeBanner)+Number(b.dataset.slide)+homeBanners.length)%homeBanners.length] : homeBanners.find(item => item.id === b.dataset.homeBanner);
    if (banner && activeHomeBanner !== banner) {
      const frame=b.closest('.hero-window');
      const old=frame.querySelector('.featured-hero:not([inert])');
      const direction=Number(b.dataset.slide)||Math.sign(homeBanners.indexOf(banner)-homeBanners.indexOf(activeHomeBanner));
      activeHomeBanner=banner;
      const template=document.createElement('template');
      template.innerHTML=hero();
      const next=template.content.querySelector('.featured-hero');
      old.inert=true;
      old.querySelector('.hero-copy').removeAttribute('id');
      old.before(next);
      frame.querySelectorAll('[data-home-banner]').forEach(dot=>dot.setAttribute('aria-pressed',String(dot.dataset.homeBanner===banner.id)));
      const timing={duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:460,easing:'cubic-bezier(.3,.7,.25,1)',fill:'both'};
      next.animate([{translate:direction*100+'% 0'},{translate:'0 0'}],timing);
      old.animate([{translate:'0 0'},{translate:-direction*100+'% 0'}],timing).finished.then(()=>old.remove());
    }
    return;
  }
  if(b.dataset.copyContact){
    copyContact(b);
    return;
  }
  if(b.dataset.inquiry){inquiryDialog(b.dataset.inquiry);return;}
  if(b.hasAttribute('data-view-inquiries')){closeDialog();nav('requests');return;}
  if (b.hasAttribute('data-contacts')) { contactsDialog(); return; }
  if (b.dataset.storefrontCategory) {
    resetCatalog(); category = b.dataset.storefrontCategory; nav('catalog'); return;
  }
  if (b.dataset.nav) {
    if (b.dataset.nav === 'catalog') resetCatalog();
    nav(b.dataset.nav);
  }
  if (b.dataset.clearFilter) {
    switch (b.dataset.clearFilter) {
      case 'query': query = searchDraft = ''; break;
      case 'brand': brand = ''; break;
      case 'category': category = ''; break;
      case 'min': min = 0; break;
      case 'max': max = priceLimit; break;
      case 'priced': pricedOnly = false; break;
    }
    catalogPage = 1; nav('catalog', false); return;
  }
  if(b.dataset.product)nav('product/'+b.dataset.product);
  if(b.dataset.variant){productTab='description';nav('product/'+b.dataset.variant);}
  if(b.dataset.page){catalogPage=+b.dataset.page;nav('catalog',false);document.querySelector('.catalog-toolbar')?.scrollIntoView({block:'start'});}
  if(b.dataset.gallery){const scope=b.closest('.detail-media,.page-media');if(scope){scope.querySelector('.detail-main-photo').src=b.dataset.gallery;scope.querySelectorAll('[data-gallery]').forEach(button=>button.setAttribute('aria-pressed',String(button===b)));}}
  if(b.dataset.detail)detail(+b.dataset.detail);
  if(b.dataset.info)showInfo(b.dataset.info);
  if(b.hasAttribute('data-close'))closeDialog();
  if(b.dataset.step){
    const input=b.parentElement.querySelector('input');
    setPurchaseCount(input,clampCount(input.value)+Number(b.dataset.step));
    return;
  }
  if(b.dataset.add){
    const input=b.closest('.purchase-row')?.querySelector('input');
    const count=clampCount(input?.value);
    const previous=state.cart[b.dataset.add]||0;
    if(previous<99 && addCart(+b.dataset.add,count)){
      if(input)setPurchaseCount(input,1);
      render();toast('Добавлено в корзину: '+(state.cart[b.dataset.add]-previous)+' шт.');
    }else toast('В корзине может быть не более 99 шт. одного товара');
  }
  if(b.dataset.toggle){if(!toggle(b.dataset.toggle,+b.dataset.id))toast('Можно сравнить до 4 моделей');else{render();syncDialog();toast(b.dataset.toggle==='favorites'?'Избранное обновлено':'Сравнение обновлено');}}
  if(b.dataset.category){category=b.dataset.category;catalogPage=1;nav('catalog');}
  if(b.hasAttribute('data-sale')){pricedOnly=true;sort='popular';catalogPage=1;nav('catalog');}
  if(b.hasAttribute('data-reset')){resetCatalog();nav('catalog',false);}
  if(b.dataset.qty){const id=b.dataset.qty;state.cart[id]=Math.min(99,state.cart[id]+ +b.dataset.delta);if(state.cart[id]<=0)delete state.cart[id];save();render();}
  if(b.dataset.delete){delete state.cart[b.dataset.delete];save();render();}
  if(b.hasAttribute('data-clear-cart')){state.cart={};save();render();}
  if(b.hasAttribute('data-checkout'))checkout();
  if(b.hasAttribute('data-filter'))openDialog(filterFields(),{title:'Фильтры каталога',className:'catalog-filter-dialog'});
  if(b.hasAttribute('data-description'))document.querySelector('#product-description')?.scrollIntoView({block:'start',behavior:'smooth'});
  if(b.hasAttribute('data-description-top'))window.scrollTo({top:0,behavior:'smooth'});
  if(b.hasAttribute('data-city'))cityDialog();
  if(b.dataset.cityChoice)setCity(b.dataset.cityChoice);
  if(b.hasAttribute('data-locate'))locateCity();
});
document.addEventListener('keydown',e=>{
  if(e.target.id==='product-search'){if(searchKeydown(e))return;}
  const control=e.target.closest('.select-control');if(!control)return;
  const trigger=control.querySelector('.select-trigger'),options=[...control.querySelectorAll('[role="option"]')];const index=options.indexOf(document.activeElement),expanded=trigger.getAttribute('aria-expanded')==='true';
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSelects();trigger.focus({preventScroll:true});return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();if(!expanded){openSelect(control,true);return;}let next=e.key==='Home'?0:e.key==='End'?options.length-1:e.key==='ArrowDown'?(index+1)%options.length:(index-1+options.length)%options.length;options[next]?.focus();}
  else if((e.key==='Enter'||e.key===' ')&&index>=0){e.preventDefault();chooseSelect(control,options[index].dataset.selectValue);}
  else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey){const match=options.find(o=>o.textContent.trim().toLocaleLowerCase('ru').startsWith(e.key.toLocaleLowerCase('ru')));if(match){e.preventDefault();openSelect(control);match.focus();}}
  else if(e.key==='Tab')closeSelects();
});
document.addEventListener('change', e => { if (e.target.id === 'differences') { differences = e.target.checked; render(); } });
document.addEventListener('submit', e => {
  const form = e.target;
  if (form.id === 'search-form') {
    e.preventDefault(); const text = new FormData(form).get('search').trim().slice(0, 150);
    resetCatalog(); query = searchDraft = text; nav('catalog');
  }
  if (form.id === 'city-form') { e.preventDefault(); setCity(new FormData(form).get('city')); }
  if (!form.hasAttribute('data-catalog-filters')) return;
  e.preventDefault();
  const fields = new FormData(form);
  const from = Number(fields.get('min') || 0), to = Number(fields.get('max') || priceLimit);
  if (from > to) {
    form.querySelector('.filter-form-error').textContent = 'Цена «До» должна быть не меньше цены «От».';
    return;
  }
  min = from; max = to; brand = fields.get('brand'); category = fields.get('category'); pricedOnly = fields.has('priced');
  catalogPage = 1; nav('catalog', false);
});
function closeSearch(){const input=document.querySelector('#product-search'),panel=document.querySelector('#search-panel');if(panel)panel.hidden=true;if(input){input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}searchActive=-1;}
function showSearch(){
  const input=document.querySelector('#product-search'),panel=document.querySelector('#search-panel'),list=document.querySelector('#search-results'),all=document.querySelector('.search-all'),status=document.querySelector('#search-status');if(!input||!panel)return;
  searchDraft=input.value;searchActive=-1;input.removeAttribute('aria-activedescendant');
  if(!normalizeSearch(searchDraft)){closeSearch();status.textContent='';return;}
  closeSelects();const results=searchProducts(products,searchDraft);searchMatches=results.slice(0,6);
  list.innerHTML=searchMatches.length?searchMatches.map((p,i)=>`<a href="${productHash(p.id)}" class="search-result-card" id="search-option-${i}" role="option" aria-selected="false"><img src="${escape(p.image)}" alt="" loading="lazy"><span class="search-result-copy"><strong>${escape(p.name)}</strong><small>${escape(p.category)}</small><b>${money(p.price)}</b></span>${ico('chevron')}</a>`).join(''):'<p class="search-empty">Ничего не найдено. Попробуйте другое название или артикул.</p>';
  all.hidden=!results.length;all.textContent=`Показать все результаты (${results.length})`;panel.hidden=false;input.setAttribute('aria-expanded','true');status.textContent=results.length?`Найдено товаров: ${results.length}`:'Товары не найдены';
}
function searchKeydown(event){
  const panel=document.querySelector('#search-panel');if(event.isComposing)return false;
  if(event.key==='Escape'){event.preventDefault();closeSearch();return true;}
  if(event.key==='Tab'){closeSearch();return false;}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();if(panel.hidden)showSearch();if(!searchMatches.length||panel.hidden)return true;
    searchActive=event.key==='ArrowDown'?(searchActive+1)%searchMatches.length:(searchActive<0?searchMatches.length-1:(searchActive-1+searchMatches.length)%searchMatches.length);
    document.querySelectorAll('.search-result-card').forEach((el,i)=>el.setAttribute('aria-selected',String(i===searchActive)));
    const option=document.querySelector('#search-option-'+searchActive);event.target.setAttribute('aria-activedescendant',option.id);option.scrollIntoView({block:'nearest'});return true;
  }
  if(event.key==='Enter'&&!panel.hidden&&searchActive>=0){event.preventDefault();nav('product/'+searchMatches[searchActive].id);return true;}
  return false;
}
document.addEventListener('input',event=>{if(event.target.id==='product-search'&&!event.isComposing)showSearch();});
document.addEventListener('compositionend',event=>{if(event.target.id==='product-search')showSearch();});
document.addEventListener('focusin',event=>{if(event.target.id==='product-search')showSearch();});
document.addEventListener('focusout',event=>{if(event.target.closest('#search-form')&&!event.relatedTarget?.closest('#search-form'))closeSearch();});

function productCategory(p){
  return p.source==='detsys' && !p.securityGroup ? p.category : groupLabel(productGroup(p));
}
function catalogCategoryOptions(){
  const groups = catalogGroups.flatMap(group=>[[group.id,group.name],
    ...group.children.filter(([id])=>products.some(p=>productGroup(p)===id))]);
  const labels = new Set(groups.map(([,label])=>label));
  return [['','Все категории'],
    ...[...storefrontCategories].filter(([id])=>id!=='chop').map(([id,entry])=>[id,entry.title]),
    ...groups, ...categoryNames.filter(name=>!labels.has(name)).map(name=>[name,name])];
}
function megaMenu(){return `<div class="mega-menu" id="mega-menu" hidden><div class="mega-heading"><strong>Каталог товаров</strong><button data-nav="catalog" class="text-link">Все ${products.length} товаров ${ico('arrow')}</button><button class="mega-close" data-close-mega aria-label="Закрыть каталог">${ico('close')}</button></div><div class="mega-columns">${catalogGroups.map(group=>`<div><button class="mega-group" data-category="${group.id}">${escape(group.name)}</button>${group.children.filter(([id])=>products.some(p=>productGroup(p)===id)).map(([id,name])=>`<button class="mega-category" data-category="${id}"><span>${escape(name)}</span><small>${products.filter(p=>productGroup(p)===id).length}</small></button>`).join('')}</div>`).join('')}</div><div class="mega-bottom"><button data-nav="business">Покупка для организации</button><button data-nav="requests">Мои локальные заявки</button></div></div>`;}
function closeMega(){const menu=document.querySelector('#mega-menu');if(menu)menu.hidden=true;document.querySelector('[data-mega]')?.setAttribute('aria-expanded','false');}
function toggleMega(){const menu=document.querySelector('#mega-menu');if(!menu)return;if(!menu.hidden){closeMega();return;}closeSearch();closeSelects();menu.hidden=false;document.querySelector('[data-mega]').setAttribute('aria-expanded','true');menu.querySelector('button')?.focus({preventScroll:true});}
function securityShowcase(){
  const featured = [2001701,2033302,2000751,2028598,4000330].map(id=>products.find(p=>p.id===id)).filter(Boolean);
  const total=storefrontCategories.get('chop').ids.length;
  return `<section class="security-banner" aria-labelledby="security-title">
    <div class="security-copy"><span>Для охранных предприятий</span>
      <h2 id="security-title">Спецсредства для ЧОП</h2>
      <span class="security-count">Товаров в разделе — ${total}</span>
    </div>
    <div class="security-products">${rail(featured.map(card).join(''),'security-featured','спецсредства для ЧОП')}</div>
    <a class="security-link" aria-label="Перейти в каталог спецсредств для ЧОП" href="#catalog?category=chop">Перейти в каталог ${ico('arrow')}</a>
  </section>`;
}
function homeShopSections(){return `<section class="shop-categories"><div class="section-heading"><h2>Найдите нужное быстрее</h2></div><div class="category-chips">${catalogGroups.flatMap(g=>g.children).filter(([id])=>id!=='industrial-drones'&&products.some(p=>productGroup(p)===id)).map(([id,name])=>`<button data-category="${id}">${escape(name)}<span>${products.filter(p=>productGroup(p)===id).length}</span></button>`).join('')}</div></section>${securityShowcase()}<section class="business-callout"><div><h2>Закупка для организации</h2><p>Для компаний и государственных учреждений. Укажите нужные товары и количество. Менеджер уточнит стоимость, сроки поставки и условия оплаты.</p></div><button class="primary" data-inquiry="Заявка организации">Подать заявку</button></section>`;}
function bundlesSection(){return `<section class="bundles-section"><div class="section-heading"><div><h2>Готовые комплекты</h2><p>Актуальную стоимость и наличие комплектов уточняйте у менеджера.</p></div></div><div class="bundle-grid">${availableBundles(products).map(bundle=>`<article class="bundle-card"><h3>${escape(bundle.name)}</h3><p>${escape(bundle.description)}</p><ul>${bundle.products.map(p=>`<li class="${p.id===2658?'combo-photo':''}"><a class="bundle-image" href="${productHash(p.id)}">${photo(p)}</a><a href="${productHash(p.id)}">${escape(p.name)}</a><strong>${money(p.price)}</strong></li>`).join('')}</ul><div class="bundle-total"><span>Стоимость комплекта</span><strong>${money(bundle.total)}</strong></div><div class="bundle-actions"><button class="primary" data-add-bundle="${bundle.id}">Добавить комплект</button></div></article>`).join('')}</div></section>`;}

function faqSection(){const questions=[['Как оформить покупку?','Добавьте товары в корзину. Онлайн-оплата и отправка заказов ещё не подключены. Можно сохранить запрос цены или предложение для организации и скачать его.'],['Как узнать стоимость доставки?','Укажите город и адрес в запросе. Доступные способы, стоимость и сроки нужно подтвердить перед покупкой; автоматический расчёт доставки пока не подключён.'],['Какие условия гарантии и возврата?','Гарантия и возврат зависят от товара, продавца и условий поставки. Подтверждённые условия будут добавлены перед запуском. Их можно отдельно уточнить в комментарии к заявке.'],['Можно ли купить для организации?','Да, подготовьте запрос предложения: добавьте позиции и количество, укажите компанию и контакт. Можно приложить до трёх файлов спецификации. Сейчас запрос сохраняется на вашем устройстве.'],['Что означает «Цена по запросу»?','В исходных данных нет положительной цены. Такой товар можно добавить в заявку, избранное и сравнение. Для покупки сначала потребуется подтвердить стоимость.']];return `<section class="shop-faq"><h2>Вопросы о покупке</h2>${questions.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>`;}
function renderDescription(p,preview=false){
 const {intro,fields}=descriptionParts(p);
 if(preview)return escape(intro[0]||fields.slice(0,2).map(f=>[f.label,f.value].filter(Boolean).join(' — ')).join(' · '));
 const paragraphs=intro.map(line=>`<p>${escape(line)}</p>`).join('');
 const list=items=>items.length?`<ul class="description-fields">${items.map(({label,value})=>`<li>${label?`<strong>${escape(label)}</strong> — `:''}${escape(value)}</li>`).join('')}</ul>`:'';
 const more=fields.length>12?`<details class="description-more"><summary>Подробнее <span>ещё ${fields.length-10}</span></summary>${list(fields.slice(10))}</details>`:'';
 return paragraphs+list(more?fields.slice(0,10):fields)+more||'<p>Описание не указано.</p>';
}
function productPanels(p){const details=productDetails(p),tabs=[['description','Описание'],['specs','Параметры'],['delivery','Доставка и оплата'],...(p.kitComparison?.length?[['variants','Сравнение комплектаций']]:[])];let content='';
 if(productTab==='variants')content=kitComparisonTable(p);

 if(productTab==='description'){
   content=renderDescription(p);
   if(p.source==='detsys' && p.box.length)content+='<h3>Комплектация</h3>'+boxContents(p);
 }
 if(productTab==='specs'){
   const facts=details.facts.filter(f=>!sellerText.test(f.label+' '+f.value));
   content=facts.length?`<table class="spec-table"><tbody>${facts.map(f=>`<tr><th scope="row">${escape(f.label)}</th><td>${escape(f.value)}</td></tr>`).join('')}</tbody></table>`:'<p>Характеристики не указаны.</p>';
 }
 if(productTab==='delivery')content=deliveryInfo();
 return `<section class="product-info" id="product-description"><div class="product-tabs" role="tablist" aria-label="Информация о товаре">${tabs.map(([id,label])=>`<button role="tab" id="tab-${id}" aria-selected="${productTab===id}" aria-controls="product-panel" tabindex="${productTab===id?'0':'-1'}" data-product-tab="${id}">${label}</button>`).join('')}</div><div class="product-panel" id="product-panel" role="tabpanel" aria-labelledby="tab-${productTab}" tabindex="0">${content}</div></section>`;
}
function activateProductTab(tab,scroll=false){if(!['description','specs','delivery','variants'].includes(tab))return;const p=products.find(p=>p.id===Number(view.split('/')[1]));if(!p)return;productTab=tab;document.querySelector('.product-info').outerHTML=productPanels(p);document.querySelector(`[data-product-tab="${tab}"]`)?.focus({preventScroll:true});if(scroll)document.querySelector('.product-info')?.scrollIntoView({block:'start',behavior:'smooth'});}


function openLightbox(id,index=0){const p=products.find(p=>p.id===id);if(!p)return;lightboxProduct=p;lightboxIndex=Math.max(0,Math.min(index,p.images.length-1));openDialog(`<div class="lightbox-stage"><button class="lightbox-photo" data-zoom-toggle aria-label="Увеличить фотографию"><img src="${escape(p.zoomImages?.[lightboxIndex]||p.images[lightboxIndex]||p.image)}" alt="${escape(p.name)}" draggable="false"></button></div>`,{title:p.name,className:'lightbox-dialog',footer:`<button class="secondary" data-lightbox-step="-1" aria-label="Предыдущее фото">${ico('chevron')}</button><span class="lightbox-counter" aria-live="polite">${lightboxIndex+1} / ${p.images.length||1}</span><button class="secondary" data-zoom-toggle aria-label="Изменить масштаб">${ico("search")}</button><button class="secondary" data-lightbox-step="1" aria-label="Следующее фото">${ico('chevron')}</button>`});}
function stepLightbox(step){if(!lightboxProduct)return;const p=lightboxProduct;lightboxIndex=(lightboxIndex+step+p.images.length)%p.images.length;const button=modal.querySelector('.lightbox-photo');button.classList.remove('is-zoomed');button.querySelector('img').src=p.zoomImages?.[lightboxIndex]||p.images[lightboxIndex];modal.querySelector('.lightbox-counter').textContent=`${lightboxIndex+1} / ${p.images.length}`;}

function businessPage(){return `<main class="container inner business-page"><div class="breadcrumbs"><a href="#home">Главная</a> / Для организаций</div><div class="business-intro"><div><h1>Покупка для организации</h1><p>Запросите коммерческое предложение для компании или государственного учреждения. Список товаров и спецификацию можно уточнить позже.</p><button class="primary" data-inquiry="Заявка организации">Подать заявку</button><button class="text-link" data-nav="requests">Мои заявки</button></div><div class="business-steps"><div><strong>Выберите позиции</strong><p>Добавьте товары из каталога или перенесите корзину в заявку.</p></div><div><strong>При желании приложите файлы</strong><p>PDF, Excel, CSV, TXT, DOCX или изображения — до 3 файлов.</p></div><div><strong>Сохраните запрос</strong><p>Заявка останется на устройстве. Её можно скачать для дальнейшей отправки.</p></div></div></div>${bundlesSection()}${faqSection()}</main>`;}
function draftFromProducts(ids){return [...new Set(ids)].map(id=>products.find(p=>p.id===Number(id))).filter(Boolean).map(p=>({id:p.id,quantity:state.cart[p.id]||1}));}
function requestLines(){return requestDraft.items.length?requestDraft.items.map(item=>{const p=products.find(p=>p.id===item.id);return `<div class="request-line">${photo(p)}<div><strong>${escape(p.name)}</strong><small>${money(p.price)}</small></div><label class="request-quantity"><span class="visually-hidden">Количество ${escape(p.name)}</span><input type="number" name="qty-${p.id}" data-request-quantity="${p.id}" min="1" max="99" value="${item.quantity}" required></label><button type="button" data-request-remove="${p.id}" aria-label="Убрать ${escape(p.name)}">${ico('close')}</button></div>`;}).join(''):'<p class="request-empty">Выберите хотя бы один товар ниже.</p>';}
function requestDraftTotals(){const total=requestTotals(requestDraft.items.map(item=>({...products.find(p=>p.id===item.id),quantity:item.quantity})));return total.unknown&&total.known===0?'Стоимость уточняется':`${money(total.known)}${total.unknown?' + '+total.unknown+' поз. по запросу':''}`;}
function openRequest(type,ids=[],comment=''){
 requestDraft={type,items:draftFromProducts(ids)};requestSaving=false;
 openDialog(`<form id="request-form" class="request-form"><p class="local-request-note">Сохраняется только на этом устройстве. Заявка не отправляется продавцу.</p><h3>Товары и количество</h3><div class="request-item-list">${requestLines()}</div><p class="request-sum">По известным ценам: <strong data-request-total>${requestDraftTotals()}</strong></p><label for="request-item-search">Добавить товар</label><input id="request-item-search" type="search" placeholder="Название или артикул" autocomplete="off"><div class="request-item-results"></div><div class="request-fields">${type==='quote'?'<label>Компания или ИП<input name="company" required maxlength="160" autocomplete="organization" placeholder="Название организации"></label>':''}<label>Ваше имя<input name="name" required maxlength="100" autocomplete="name"></label><label>Телефон или email<input name="contact" required maxlength="160" placeholder="+7 999 123-45-67 или name@example.com"></label><label>Город<input name="city" maxlength="100" value="${escape(currentCity?.name||'')}" autocomplete="address-level2"></label>${type==='quote'?'<label>Бюджет, ₽ <span class="muted">необязательно</span><input name="budget" type="number" min="0" step="1" placeholder="Укажите ориентир"></label>':''}</div><label>Комментарий<textarea name="comment" rows="3" maxlength="4000" placeholder="Комплектация, доставка, гарантия или совместимость">${escape(comment)}</textarea></label><label>Спецификация или список закупки<input name="specFiles" type="file" multiple accept=".pdf,.xlsx,.xls,.csv,.txt,.docx,.png,.jpg,.jpeg"></label><p class="file-note">До 3 файлов, каждый до 5 МБ, всего до 10 МБ.</p><p data-file-status class="file-note" aria-live="polite"></p><p class="request-error" role="alert"></p></form>`,{title:type==='quote'?'Черновик заявки для организации':'Черновик запроса цены или комплектации',className:'request-dialog',footer:'<button type="submit" form="request-form" class="primary" id="save-request">Сохранить черновик</button><button class="secondary" data-nav="requests">Мои заявки</button>'});
}
async function submitRequest(form){if(requestSaving)return;requestSaving=true;const button=modal.querySelector('#save-request'),error=form.querySelector('.request-error');button.disabled=true;error.textContent='';
 try{const fields=new FormData(form),files=[...form.querySelector('[name="specFiles"]').files];if(files.length>3||files.reduce((sum,f)=>sum+f.size,0)>10*1024*1024)throw new Error('Можно приложить до 3 файлов общим размером не более 10 МБ.');const attachments=await Promise.all(files.map(encodeAttachment));const input={type:requestDraft.type,company:String(fields.get('company')||'').trim(),name:String(fields.get('name')||'').trim(),contact:String(fields.get('contact')||'').trim(),city:String(fields.get('city')||'').trim(),budget:String(fields.get('budget')||''),comment:String(fields.get('comment')||'').trim(),items:requestDraft.items.map(item=>{const p=products.find(p=>p.id===item.id);return {id:p.id,name:p.name,sku:p.sku,price:p.price,quantity:Number(fields.get('qty-'+p.id))};}),attachments};const record=await saveLocalRequest(input);requestsCache=[record,...requestsCache];requestsLoaded=false;openDialog(`<div class="request-success"><h3>Заявка сохранена на устройстве</h3><p>Она не отправлена продавцу. Скачайте заявку или откройте её в разделе «Мои заявки».</p><p><strong>Товарных позиций:</strong> ${record.items.length}</p><p><strong>Приложений:</strong> ${record.attachments.length}</p></div>`,{title:'Заявка готова',footer:`<button class="primary" data-download-request="${record.id}">Скачать черновик</button><button class="secondary" data-nav="requests">Мои заявки</button>`});}
 catch(reason){error.textContent=reason.message||'Не удалось сохранить заявку. Проверьте свободное место в браузере.';error.scrollIntoView({block:'nearest'});}finally{requestSaving=false;if(button.isConnected)button.disabled=false;}}
async function loadRequests(){if(requestsLoading)return;requestsLoading=true;try{requestsCache=await listLocalRequests();requestsError='';requestsLoaded=true;}catch(error){requestsError=error.message||'Не удалось прочитать заявки.';requestsLoaded=true;}finally{requestsLoading=false;if(view==='requests')render();}}
function requestsPage(){if(!requestsLoaded&&!requestsLoading)queueMicrotask(loadRequests);return `<main class="container inner requests-page"><div class="section-heading"><div><h1>Мои заявки</h1><p>Хранятся на этом устройстве и не отправлены продавцу</p></div><button class="secondary" data-new-quote>Новая заявка</button></div>${requestsError?`<p role="alert">${escape(requestsError)}</p>`:!requestsLoaded?'<p role="status">Загружаем локальные заявки…</p>':requestsCache.length?`<div class="requests-list">${requestsCache.map(record=>`<article class="request-card"><div class="request-card-title"><h2>${record.type==='inquiry'?escape(record.subject):record.type==='quote'?'Запрос предложения':'Запрос цены'}</h2><span>Сохранено локально</span></div><p class="muted">${new Date(record.createdAt).toLocaleString('ru-RU')} · ${escape(record.company||record.name)}</p><ul>${record.items.map(item=>`<li><a href="${productHash(item.id)}">${escape(item.name)}</a><span>${item.quantity} шт.</span></li>`).join('')}</ul><p>${record.type==='inquiry'?escape(record.contact):requestTotals(record.items).known===0&&requestTotals(record.items).unknown?'Общая стоимость уточняется':'Сумма позиций с ценой: <strong>'+money(requestTotals(record.items).known)+'</strong>'+(requestTotals(record.items).unknown?' · Остальные цены уточняются':'')}</p>${record.comment?`<p class="request-comment">${escape(record.comment)}</p>`:''}${record.attachments.length?`<div class="saved-attachments">${record.attachments.map((file,i)=>`<button class="text-link" data-download-attachment="${record.id}" data-attachment-index="${i}">${escape(file.name)} · ${Math.ceil(file.size/1024)} КБ</button>`).join('')}</div>`:''}<div class="request-card-actions"><button class="secondary" data-download-request="${record.id}">Скачать черновик</button><button class="text-link" data-export-request="${record.id}">JSON с приложениями</button><button class="text-link delete-request" data-delete-request="${record.id}">Удалить</button></div></article>`).join('')}</div>`:empty('Заявок пока нет','Сохраните запрос цены в карточке товара или подготовьте предложение для организации.','Перейти в каталог')}</main>`;}
function downloadFile(content,name,type='text/plain;charset=utf-8'){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function findRequest(id){return requestsCache.find(r=>r.id===id)||(await listLocalRequests()).find(r=>r.id===id);}

let lightboxTouch=null,suppressLightboxClick=false;
document.addEventListener('click',async event=>{
 const b=event.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-mega'))toggleMega();
 if(b.hasAttribute('data-close-mega'))closeMega();
 if(b.dataset.productTab)activateProductTab(b.dataset.productTab);
 if(b.dataset.openProductTab)activateProductTab(b.dataset.openProductTab,true);
 if(b.dataset.lightbox){const id=+b.dataset.lightbox,p=products.find(p=>p.id===id),image=b.querySelector('img')?.getAttribute('src');openLightbox(id,Math.max(0,p.images.indexOf(image)));}
 if(b.dataset.lightboxStep)stepLightbox(+b.dataset.lightboxStep);
 if(b.hasAttribute('data-zoom-toggle')){if(suppressLightboxClick){suppressLightboxClick=false;return;}const photo=modal.querySelector('.lightbox-photo');if(photo){const zoomed=photo.classList.toggle('is-zoomed');photo.setAttribute('aria-label',zoomed?'Уменьшить фотографию':'Увеличить фотографию');requestAnimationFrame(()=>{photo.scrollLeft=zoomed?(photo.scrollWidth-photo.clientWidth)/2:0;photo.scrollTop=zoomed?(photo.scrollHeight-photo.clientHeight)/2:0;});}}
 if(b.dataset.addBundle){const bundle=availableBundles(products).find(item=>item.id===b.dataset.addBundle);if(bundle&&addBundle(bundle.ids)){render();toast('Комплект добавлен в корзину');}else toast('Не удалось добавить комплект: проверьте цены и количество в корзине.');}
 if(b.dataset.quoteBundle){const bundle=availableBundles(products).find(item=>item.id===b.dataset.quoteBundle);if(bundle)openRequest('quote',bundle.ids,'Интересует комплект «'+bundle.name+'».');}
 if(b.dataset.requestPrice)openRequest('price',[+b.dataset.requestPrice],b.dataset.requestComment||'');
 if(b.dataset.quoteProduct)openRequest('quote',[+b.dataset.quoteProduct]);
 if(b.hasAttribute('data-quote-cart'))checkout(true);
 if(b.hasAttribute('data-new-quote'))openRequest('quote',Object.keys(state.cart).map(Number));
 if(b.dataset.requestAdd){const id=+b.dataset.requestAdd,item=requestDraft.items.find(p=>p.id===id);if(item)item.quantity=Math.min(99,item.quantity+1);else requestDraft.items.push({id,quantity:1});modal.querySelector('.request-item-list').innerHTML=requestLines();modal.querySelector('[data-request-total]').textContent=requestDraftTotals();modal.querySelector('#request-item-search').value='';modal.querySelector('.request-item-results').innerHTML='';}
 if(b.dataset.requestRemove){requestDraft.items=requestDraft.items.filter(p=>p.id!==+b.dataset.requestRemove);modal.querySelector('.request-item-list').innerHTML=requestLines();modal.querySelector('[data-request-total]').textContent=requestDraftTotals();}
 try{
  if(b.dataset.downloadRequest||b.dataset.exportRequest){const record=await findRequest(b.dataset.downloadRequest||b.dataset.exportRequest);if(record)downloadFile(b.dataset.exportRequest?JSON.stringify(record,null,2):requestText(record),`vector-snab-${record.type}-${record.id.slice(0,8)}.${b.dataset.exportRequest?'json':'txt'}`,b.dataset.exportRequest?'application/json;charset=utf-8':'text/plain;charset=utf-8');}
  if(b.dataset.downloadAttachment){const record=await findRequest(b.dataset.downloadAttachment),file=record.attachments[+b.dataset.attachmentIndex];downloadFile(Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0)),file.name,file.type);}
  if(b.dataset.deleteRequest)openDialog('<div class="info-content"><p>Заявка будет удалена только с этого устройства. Скачанные файлы останутся у вас.</p></div>',{title:'Удалить заявку?',footer:`<button class="primary" data-confirm-delete-request="${escape(b.dataset.deleteRequest)}">Удалить заявку</button><button class="secondary" data-close>Отмена</button>`});
  if(b.dataset.confirmDeleteRequest){await deleteLocalRequest(b.dataset.confirmDeleteRequest);requestsLoaded=false;closeDialog();if(view==='requests')render();}
 }catch(error){toast(error.message||'Не удалось выполнить действие с заявкой.');}
});
document.addEventListener('input',event=>{
 if(event.target.id==='request-item-search'){const value=event.target.value.trim();modal.querySelector('.request-item-results').innerHTML=value?searchProducts(products,value).slice(0,6).map(p=>`<button type="button" data-request-add="${p.id}"><span>${escape(p.name)}</span><strong>${money(p.price)}</strong><span>+</span></button>`).join('')||'<p class="muted">Товары не найдены</p>':'';}
 if(event.target.dataset.requestQuantity){const item=requestDraft.items.find(p=>p.id===+event.target.dataset.requestQuantity);if(item){item.quantity=Number(event.target.value);modal.querySelector('[data-request-total]').textContent=requestDraftTotals();}}
});
document.addEventListener('change',event=>{if(event.target.name==='specFiles'){modal.querySelector('[data-file-status]').textContent=[...event.target.files].map(f=>`${f.name} (${Math.ceil(f.size/1024)} КБ)`).join(', ');}});
document.addEventListener('submit',event=>{if(event.target.id==='request-form'){event.preventDefault();submitRequest(event.target);}});
document.addEventListener('keydown',event=>{
 if(modal.open&&modal.classList.contains('lightbox-dialog')&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();stepLightbox(event.key==='ArrowRight'?1:-1);return;}
 if(event.target.matches('[data-product-tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const ids=[...document.querySelectorAll('[data-product-tab]')].map(b=>b.dataset.productTab),index=ids.indexOf(productTab),next=event.key==='Home'?0:event.key==='End'?ids.length-1:(index+(event.key==='ArrowRight'?1:-1)+ids.length)%ids.length;activateProductTab(ids[next]);}
 const menu=document.querySelector('#mega-menu');if(menu&&!menu.hidden&&event.key==='Escape'){event.preventDefault();closeMega();document.querySelector('[data-mega]')?.focus();}
 if(event.target.matches('[data-mega]')&&event.key==='ArrowDown'){event.preventDefault();toggleMega();}
});
document.addEventListener('focusin',event=>{if(!event.target.closest('#mega-menu')&&!event.target.closest('[data-mega]'))closeMega();});
modal.addEventListener('pointerdown',event=>{if(event.pointerType==='touch'&&event.target.closest('.lightbox-stage')&&!event.target.closest('.is-zoomed'))lightboxTouch={x:event.clientX,y:event.clientY};});
modal.addEventListener('pointerup',event=>{if(!lightboxTouch)return;const x=event.clientX-lightboxTouch.x,y=event.clientY-lightboxTouch.y;lightboxTouch=null;if(Math.abs(x)>50&&Math.abs(x)>Math.abs(y)*1.3){suppressLightboxClick=true;setTimeout(()=>suppressLightboxClick=false,250);stepLightbox(x<0?1:-1);}});
modal.addEventListener('pointercancel',()=>lightboxTouch=null);

const hasKnownQuantity = row => Number.isInteger(row.quantity) && row.quantity > 0;
function variantHighlights(rows, variantId) {
  const included = rows.filter(row => row.variantId === variantId && hasKnownQuantity(row));
  const controllers = [...new Set(included.filter(row => /^пульт дистанционного управления /i.test(row.component)).map(row => row.component.replace(/^пульт дистанционного управления /i, '')))];
  const batteries = [...new Set(included.filter(row => /^(?:интеллектуальная )?аккумуляторная батарея$/i.test(row.component)).map(row => row.quantity))];
  return [controllers.length === 1 && controllers[0], batteries.length === 1 && `Аккумуляторы: ${batteries[0]}`].filter(Boolean).join(' · ');
}
function variantSelector(p) {
  if (!p.variants || p.variants.length < 2) return '';
  const rows = p.kitComparison || [];
  const options = p.variants.map(v => {
    const selected = v.id === p.id;
    const highlights = variantHighlights(rows, v.id);
    return `<button data-variant="${v.id}" class="variant-option ${selected ? 'selected' : ''}" aria-pressed="${selected}">
      <span>${escape(v.name)}${highlights ? `<small>${escape(highlights)}</small>` : ''}</span>
      <strong>${money(v.price)}</strong>${selected ? ico('check') : ''}
    </button>`;
  }).join('');
  return `<section class="variant-selector" aria-label="Выбор комплектации"><div class="variant-heading">
    <h2>Комплектация</h2>${rows.length ? '<button class="text-link" data-open-product-tab="variants">Сравнить состав</button>' : ''}</div>
    <div class="variant-options">${options}</div></section>`;
}
function boxContents(p){return `<div class="box-grid">${p.box.map(item=>`<div class="box-item">${item.image?`<img src="${escape(item.image)}" alt="${escape(item.name)}" loading="lazy">`:ico('box')}<div><strong>${escape(item.name)}</strong><span>${escape(item.quantity||'Количество не указано')}</span></div></div>`).join('')}</div><p class="muted">Состав из раздела «В коробке» исходной карточки. Выбрана комплектация: ${escape(p.name)}.</p>`;}
function kitComparisonTable(p) {
  const rows = p.kitComparison || [];
  const variants = new Map();
  const components = new Map();
  for (const row of rows) {
    const name = row.component.trim().replace(/\s+/g, ' ');
    const key = name.toLocaleLowerCase('ru');
    variants.set(row.variantId, row.variantName);
    if (!components.has(key)) components.set(key, { name, image: row.image, values: new Map() });
    const component = components.get(key);
    if (!component.values.has(row.variantId)) component.values.set(row.variantId, new Set());
    const value = String(row.value || row.inclusion || '').trim().replace(/^[–—-]$/, 'Нет');
    if (value) component.values.get(row.variantId).add(value);
  }
  const ids = [...variants.keys()];
  const ordered = [...components.values()].map(item => {
    const cells = ids.map(id => [...(item.values.get(id) || [])].join(' / ') || 'Не указано');
    return { ...item, cells, differs: new Set(cells).size > 1 };
  }).sort((a, b) => Number(b.differs) - Number(a.differs));
  return `<p class="kit-note">Сначала показаны позиции, которые отличаются между комплектациями.</p><div class="kit-comparison"><table>
    <thead><tr><th scope="col">В коробке</th>${ids.map(id => {
      const target = products.find(item => item.id === id);
      return `<th scope="col"><a href="${productHash(id)}">${escape(variants.get(id))}</a><strong>${money(target?.price ?? null)}</strong>
        ${id === p.id ? '<span>Выбрано</span>' : `<button class="text-link" data-variant="${id}">Выбрать</button>`}</th>`;
    }).join('')}</tr></thead>
    <tbody>${ordered.map(({ name, image, cells }) => `<tr><th scope="row">${image ? `<img src="${escape(image)}" alt="" loading="lazy">` : ''}<span>${escape(name)}</span></th>
      ${cells.map(value => `<td>${escape(value)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}
function pageButtons(pages){const values=[...new Set([1,pages,catalogPage-2,catalogPage-1,catalogPage,catalogPage+1,catalogPage+2].filter(n=>n>=1&&n<=pages))].sort((a,b)=>a-b);return values.map((n,i)=>`${i&&n-values[i-1]>1?'<span class="pagination-gap">…</span>':''}<button data-page="${n}" class="${catalogPage===n?'current':''}" ${catalogPage===n?'aria-current="page"':''}>${n}</button>`).join('');}

function rail(cards,id,label) {
  return `<div class="item-rail">
    <button data-move="-1" aria-label="Назад, ${label}">${ico('chevron')}</button>
    <div class="rail-track" id="${id}">${cards}</div>
    <button data-move="1" aria-label="Вперёд, ${label}">${ico('chevron')}</button>
  </div>`;
}

function reviewsSection() {
  if (!['localhost','127.0.0.1'].includes(location.hostname)) return '';
  const rows=[
    ["Анна К.","12 декабря 2026","Покупала мужу в подарок сумку для Mavic. Попросила проверить, поместится ли туда пульт с экраном. Прислали фото с уложенным комплектом, сразу стало понятно."],
    ["Илья С.","3 декабря 2026","Искал зарядку взамен потерянной. Хватило фотографии старой коробки, чтобы подобрать нужную. Всё подошло."],
    ["Олег В.","21 ноября 2026","Брали электростанцию для выездной съёмки. Спасибо за подробный ответ по комплектации. Кабели, которые собирались докупить, уже были в коробке."],
    ["Мария П.","7 ноября 2026","Успела забрать заказ за день до поездки. Отдельное спасибо за то, что предупредили о переносе времени выдачи."],
    ["Виктор Н.","28 октября 2026","Второй раз заказываю здесь аксессуары. В этот раз взял небольшой кейс. Застёжки плотные, внутри ничего не болтается."],
    ["Софья Л.","16 октября 2026","Выбирала первый квадрокоптер. Объяснили простыми словами, за что именно доплачиваю в расширенном наборе. Остановилась на обычном и очень довольна."],
    ["Артём Г.","5 октября 2026","Нужен был счёт на организацию. Утром отправил реквизиты, к обеду уже согласовали документы с бухгалтерией."],
    ["Елена Р.","23 сентября 2026","Перепутала две модели при оформлении. Написала в чат, заказ успели исправить до отправки. Спасибо за терпение!"],
    ["Роман Ш.","10 сентября 2026","Заказал фильтры для камеры. Приехали в маленьком футляре, каждый на своём месте. Уже взял их в отпуск."],
    ["Денис А.","29 августа 2026","Больше всего понравилось, что честно назвали срок ожидания. Мой цвет был только под заказ, я решил подождать. Получил в обещанный день."],
    ["Алёна Б.","18 августа 2026","Для похода нужен был лёгкий рюкзак. Мне прислали размеры и вес двух вариантов. Выбрала меньший, с ним удобно ходить весь день."],
    ["Павел Ф.","6 августа 2026","Попросил разделить большой заказ на две отправки. То, что было в наличии, получил сразу. За остальным приехал сам через неделю."],
    ["Кирилл Д.","26 июля 2026","Брал запасной аккумулятор. Коробка запечатана, маркировка совпадает с моим старым. Больше всего переживал именно за совместимость."],
    ["Дарья Е.","14 июля 2026","Зашла за подарком, а в моделях совсем не разбираюсь. Показала список пожеланий сына. Вместе выбрали комплект и уложились в бюджет."],
    ["Никита М.","3 июля 2026","Сравнивал две станции EcoFlow. Удобно, что габариты можно посмотреть рядом. Для моей машины разница в несколько сантиметров оказалась важной."],
    ['Максим Ю.','1 июня 2026','При похожих названиях легко перепутать модели. Мне показали отличия в комплектациях и выделили нужную версию в предложении.'],
    ['Дмитрий З.','14 июня 2026','Заказ состоял из нескольких позиций. Удобно было получить единый список с ценами и количеством, чтобы спокойно всё перепроверить.'],
    ['Евгений Х.','27 июня 2026','Подбирал комплект под несколько дней съёмки. Посоветовали, что взять с собой из зарядных аксессуаров, чтобы не возить лишнего.'],
    ["Ирина Я.","25 мая 2026","Заказывала для студии сразу несколько одинаковых сумок. Уточнили остатки и собрали всё в одну посылку. Сэкономили на доставке."],
    ["Сергей Т.","12 мая 2026","Сначала сомневался, подойдёт ли держатель к моему планшету в чехле. Менеджер измерил крепление и прислал фото с линейкой. Вот это подход!"],
    ["Лев О.","28 апреля 2026","Ехал через весь город за пультом. Заранее отложили до вечера, на месте всё проверили. Покупка заняла минут десять."],
    ["Вера И.","15 апреля 2026","В посылке было много мелких аксессуаров. Каждый пакет подписан, сверить со списком получилось за пару минут."],
    ["Андрей Ц.","2 апреля 2026","В заказе ошибся с адресом пункта выдачи. Спасибо, что перезвонили и уточнили город. Иначе пришлось бы далеко ехать."],
    ["Полина Ж.","20 марта 2026","Понравилось, что после покупки тоже отвечают. Не могла найти инструкцию на русском, мне прислали ссылку на нужный раздел."],
    ["Вадим У.","8 марта 2026","Взял жёсткий кейс для поездок. Влезли и зарядка, и запасные батареи. Раньше возил всё в двух разных сумках."],
    ["Ксения З.","21 февраля 2026","Попросила прислать предложение с разбивкой по позициям для согласования сметы. Всё расписали, руководитель утвердил с первого раза."],
    ["Михаил К.","9 февраля 2026","На складе оставался один экземпляр с помятой коробкой. Сразу показали фотографии и предложили дождаться следующей поставки. Ценю такую честность."],
    ["Галина В.","24 января 2026","Долго выбирала между двумя подарочными наборами. В чате подробно ответили даже на самые простые вопросы. Спасибо за внимание."],
    ["Тимур С.","11 января 2026","Забрал заказ после праздников. Перед поездкой уточнил график, прислали точку на карте и подсказали, где вход. Нашёл сразу."],
    ["Оксана Н.","22 декабря 2025","Боялась, что перед Новым годом доставка затянется. В итоге коробку привезли на два дня раньше. Подарок уже под ёлкой!"],
    ["Борис П.","5 декабря 2025","Покупал зарядный хаб. Уточнили точную серию аккумуляторов, и оказалось, что я выбрал другой разъём. Хорошо, что проверили."],
    ["Юлия Г.","19 ноября 2025","Для съёмочной группы собирали комплект в дорогу. Удобно было получить один список с фотографиями, его сразу отправила коллегам на согласование."],
    ["Антон Б.","4 ноября 2025","Заказывал впервые. Номер для отслеживания прислали вечером, через три дня получил посылку. Упаковано аккуратно, всё на месте."],
  ];
  const cards=rows.map(([name,date,body])=>`<article class="review-box"><div><b>${name[0]}</b><span><strong>${name}</strong><small>${date} г.</small></span><span class="stars">★★★★★</span></div><p>${body}</p></article>`).join('');
  return `<section class="customer-reviews"><h2>Нам доверяют</h2><h3>5,0 <span class="stars">★★★★★</span></h3>${rail(cards,'reviews','отзывы')}</section>`;
}

let heroTouch;
document.addEventListener('touchstart', event=>{
  heroTouch=event.target.closest('.hero-window') && event.touches.length===1 ? event.touches[0] : null;
},{passive:true});
document.addEventListener('touchend', event=>{
  const frame=event.target.closest('.hero-window');
  if(!heroTouch || !frame) return;
  const dx=event.changedTouches[0].clientX-heroTouch.clientX;
  const dy=event.changedTouches[0].clientY-heroTouch.clientY;
  heroTouch=null;
  if(Math.abs(dx)>Math.max(45,Math.abs(dy)*1.5)) frame.querySelector(dx<0?'[data-slide="1"]':'[data-slide="-1"]').click();
},{passive:true});
setInterval(()=>{
  const frame=document.querySelector('.hero-window');
  if(!frame || document.hidden || document.querySelector('dialog[open]') || frame.matches(':hover,:focus-within') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect=frame.getBoundingClientRect();
  if(rect.bottom>0 && rect.top<innerHeight) frame.querySelector('[data-slide="1"]').click();
},7000);

restoreRoute();
render();

// Keep a readable card when the supplier image host is unavailable.
document.addEventListener('error', event => {
  const img=event.target;
  if(img instanceof HTMLImageElement && img.src.startsWith('https://holse-group.ru/')){
    img.src='./assets/product-placeholder.svg';
  }
},true);
