// Only runs after rendering a phone layout. Desktop markup is left untouched.
export function mountMobile(root, view, ico) {
  const top = root.querySelector('.header-main');
  const dock = top.querySelector('.header-actions');
  const svg = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const items = [
    ['home','Главная','M3 10 12 3l9 7v11h-6v-7H9v7H3Z'],
    ['catalog','Каталог','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z']
  ];
  dock.insertAdjacentHTML('afterbegin',items.map(([id,label,path]) =>
    '<button data-nav="'+id+'" class="nav-icon"><span>'+svg(path)+'</span><small>'+label+'</small></button>').join(''));
  dock.className='mobile-dock';
  dock.setAttribute('role','navigation');
  dock.setAttribute('aria-label','Основные разделы');
  const active=view.startsWith('product/')?'catalog':view;
  for(const item of dock.children) if(item.dataset.nav===active)item.setAttribute('aria-current','page');
  root.append(dock);
  top.insertAdjacentHTML('beforeend','<button class="mobile-contact" data-contacts>'+ico('support')+'Контакты</button>');
  top.append(root.querySelector('[data-mega]'));
  for(const heading of root.querySelectorAll('.footer-main > div > strong')){
    const section=heading.parentElement;
    const details=document.createElement('details');
    const summary=document.createElement('summary');
    summary.textContent=heading.textContent;
    heading.remove();
    details.append(summary,...section.childNodes);
    section.append(details);
  }
  root.querySelector(".product-bottom-actions [data-description-top]")?.remove();
  root.querySelector(".reference-product .photo-zoom > span")?.remove();
  mountBundleRail(root, ico);
  const order=root.querySelector('.order-summary');
  if(order){
    const jump=document.createElement('button');
    jump.className='mobile-order';
    jump.textContent='К оформлению · '+order.querySelector('.total strong').textContent;
    jump.onclick=()=>order.scrollIntoView({block:'center'});
    root.querySelector('.cart-items').append(jump);
  }
}

let mobileBundleIndex = 0;
function mountBundleRail(root, ico) {
  const track = root.querySelector('.bundle-grid');
  if (!track || track.children.length < 2) return;
  const cards = [...track.children];
  const count = cards.length;
  const controls = document.createElement('div');
  controls.className = 'bundle-controls';
  controls.innerHTML = '<button aria-label="Предыдущий комплект">'+ico('chevron')+'</button>'+
    '<button aria-label="Следующий комплект">'+ico('chevron')+'</button>';
  track.before(controls);
  const [prev, next] = controls.children;
  // A copy at either end lets native touch scrolling cross each boundary.
  function copy(card) {
    const node = card.cloneNode(true);
    node.setAttribute('aria-hidden', 'true');
    node.inert = true;
    return node;
  }
  track.prepend(copy(cards[count - 1]));
  track.append(copy(cards[0]));
  const position = i => track.children[i].offsetLeft - track.firstElementChild.offsetLeft;
  let target = (mobileBundleIndex % count) + 1;
  let timer;
  let moving = false;
  const queue = [];
  function move(direction) {
    if (moving) {
      queue.push(direction);
      return;
    }
    target += direction;
    moving = true;
    track.scrollTo({left: position(target), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }
  function settle() {
    clearTimeout(timer);
    if (!track.isConnected || !position(1)) return;
    const i = Math.round(track.scrollLeft / position(1));
    if (Math.abs(track.scrollLeft - position(i)) > 2) return;
    mobileBundleIndex = (i - 1 + count) % count;
    target = mobileBundleIndex + 1;
    if (i !== target) track.scrollLeft = position(target);
    moving = false;
    if (queue.length) requestAnimationFrame(() => move(queue.shift()));
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  track.addEventListener('scrollend', settle);
  track.onscroll = () => {
    clearTimeout(timer);
    timer = setTimeout(settle, 120);
  };
  track.scrollLeft = position(target);
}
