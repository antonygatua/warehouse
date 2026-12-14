/*
 * Warehouse Pharmaceuticals — site core.
 *
 * All wording and products live in /content/*.json (edited through Pages CMS).
 * Pages mark the places to fill:
 *   data-c="path.to.text"      text from the page's content file
 *   data-c-src="path.to.img"   image (placeholder art when empty)
 *   data-site="field"          text from content/site.json
 *   data-list="path.to.array"  repeat the inner <template> once per item;
 *                              inside it: data-i, data-i-src, data-i-href, data-i-n, data-i-self
 * Elements whose value is empty are hidden, so optional fields can be left blank.
 */
(function () {
  'use strict';

  const WP = (window.WP = window.WP || {});
  WP.pages = WP.pages || {};

  /* ---------- helpers ---------- */
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const get = (obj, path) => (path ? path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj) : obj);
  const isEmpty = (v) => v == null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && !v.length);
  const slugify = (s) =>
    String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-');
  WP.esc = esc;
  WP.slugify = slugify;

  const cache = {};
  WP.load = function (name) {
    if (!cache[name]) {
      // no-cache = always revalidate, so CMS edits show up as soon as GitHub Pages has redeployed
      cache[name] = fetch(`content/${name}.json`, { cache: 'no-cache' }).then((r) => {
        if (!r.ok) throw new Error(`Could not load content/${name}.json (${r.status})`);
        return r.json();
      });
    }
    return cache[name];
  };

  /* ---------- WhatsApp ---------- */
  WP.site = {};
  WP.wa = function (text) {
    const num = String(WP.site.whatsapp_number || '').replace(/\D/g, '');
    const msg = text || WP.site.whatsapp_greeting || '';
    return `https://wa.me/${num}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`;
  };
  WP.waProduct = (name) => WP.wa(`Hello ${WP.site.company_name || 'Warehouse Pharmaceuticals'}, I would like to order ${name}.`);

  const WA_SVG =
    '<svg class="w-5 h-5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z"/></svg>';
  WP.WA_SVG = WA_SVG;
  const icon = (name, cls = '') => `<span class="material-symbols-outlined ${cls}" aria-hidden="true">${esc(name)}</span>`;
  WP.icon = icon;

  /* ---------- placeholder art (shown until real photos are uploaded) ---------- */
  const PALETTE = ['#1A203F', '#52C2B6', '#7DC829', '#2E8F85'];
  const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

  WP.packArt = function (name, rx) {
    const color = PALETTE[hash(name) % PALETTE.length];
    const n = String(name || '');
    const size = n.length > 18 ? 17 : n.length > 12 ? 21 : 26;
    return `<svg viewBox="0 0 400 300" class="w-full h-full" role="img" aria-label="${esc(n)} pack (placeholder image)">
      <rect width="400" height="300" fill="#EFE7DB"/>
      <ellipse cx="200" cy="240" rx="128" ry="12" fill="#1A203F" opacity=".08"/>
      <rect x="86" y="66" width="228" height="166" rx="12" fill="#FFFFFF" stroke="#D9CBB7" stroke-width="1.5"/>
      <rect x="86" y="66" width="228" height="34" rx="12" fill="${color}"/>
      <rect x="86" y="88" width="228" height="12" fill="${color}"/>
      <g transform="translate(106 76)"><rect width="22" height="12" rx="6" fill="#fff" opacity=".9"/><rect x="26" width="22" height="12" rx="6" fill="#fff" opacity=".55"/></g>
      ${rx ? '<g transform="translate(262 74)"><rect width="38" height="18" rx="9" fill="#fff"/><text x="19" y="13" text-anchor="middle" font-family="Manrope, sans-serif" font-size="10" font-weight="700" fill="#1A203F">Rx</text></g>' : ''}
      <text x="200" y="164" text-anchor="middle" font-family="Fraunces, serif" font-size="${size}" font-weight="500" fill="#1A203F">${esc(n)}</text>
      <rect x="170" y="182" width="60" height="4" rx="2" fill="${color}" opacity=".5"/>
      <text x="200" y="212" text-anchor="middle" font-family="Manrope, sans-serif" font-size="9" letter-spacing="2" fill="#6D6861">WAREHOUSE PHARMACEUTICALS</text>
    </svg>`;
  };

  WP.photoArt = function (iconName, label) {
    return `<div class="ph" role="img" aria-label="${esc(label || 'Image coming soon')}">
      <svg class="absolute inset-0 w-full h-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="300" fill="#EFE7DB"/>
        <g opacity=".9" transform="rotate(-35 200 150)">
          <rect x="40" y="40" width="150" height="54" rx="27" fill="#1A203F" opacity=".08"/>
          <rect x="230" y="70" width="150" height="54" rx="27" fill="#52C2B6" opacity=".22"/>
          <rect x="10" y="190" width="150" height="54" rx="27" fill="#7DC829" opacity=".16"/>
          <rect x="220" y="210" width="150" height="54" rx="27" fill="#DCF1EC"/>
        </g>
      </svg>
      <div class="relative w-20 h-20 rounded-full bg-surface border border-outline flex items-center justify-center text-secondary shadow-sm">
        ${icon(iconName || 'medication', 'text-[40px]')}
      </div>
    </div>`;
  };

  // Pages CMS stores uploads as "/assets/uploads/x.jpg"; make that relative so the
  // site works both at antonygatua.github.io/warehouse/ and on a custom domain later.
  const asset = (src) => (typeof src === 'string' && src.startsWith('/assets/') ? src.slice(1) : src);
  WP.asset = asset;

  function setImage(img, src, opts = {}) {
    if (!img) return;
    if (!isEmpty(src)) {
      img.src = asset(src);
      img.hidden = false;
      const ph = img.parentElement.querySelector(':scope > [data-ph]');
      if (ph) ph.remove();
      return;
    }
    img.hidden = true;
    let ph = img.parentElement.querySelector(':scope > [data-ph]');
    if (!ph) {
      ph = document.createElement('div');
      ph.dataset.ph = '';
      ph.className = 'w-full h-full';
      img.after(ph);
    }
    ph.innerHTML = opts.product ? WP.packArt(opts.product, opts.rx) : WP.photoArt(img.dataset.icon, img.alt);
  }
  WP.setImage = setImage;

  /* ---------- binding ---------- */
  function setText(el, val) {
    if (isEmpty(val)) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.textContent = val;
  }

  function bindItem(node, item, index) {
    node.querySelectorAll('[data-i]').forEach((el) => setText(el, get(item, el.dataset.i)));
    node.querySelectorAll('[data-i-self]').forEach((el) => setText(el, item));
    node.querySelectorAll('[data-i-n]').forEach((el) => (el.textContent = String(index + 1).padStart(el.dataset.iN === '2' ? 2 : 1, '0')));
    node.querySelectorAll('[data-i-href]').forEach((el) => {
      const v = get(item, el.dataset.iHref);
      if (isEmpty(v)) el.removeAttribute('href');
      else el.href = v;
    });
    node.querySelectorAll('[data-i-src]').forEach((el) => {
      if (el.dataset.iIcon) el.dataset.icon = get(item, el.dataset.iIcon) || 'medication';
      if (el.dataset.iAlt) el.alt = get(item, el.dataset.iAlt) || '';
      setImage(el, get(item, el.dataset.iSrc));
    });
  }

  WP.bind = function (root, data) {
    root.querySelectorAll('[data-c]').forEach((el) => setText(el, get(data, el.dataset.c)));
    root.querySelectorAll('[data-c-src]').forEach((el) => setImage(el, get(data, el.dataset.cSrc)));
    root.querySelectorAll('[data-list]').forEach((list) => {
      const tpl = list.querySelector(':scope > template');
      if (!tpl) return;
      list.querySelectorAll(':scope > :not(template)').forEach((n) => n.remove());
      const items = get(data, list.dataset.list) || [];
      items.forEach((item, i) => {
        const frag = tpl.content.cloneNode(true);
        bindItem(frag, item, i);
        list.appendChild(frag);
      });
      list.hidden = !items.length;
    });
  };

  WP.bindSite = function (root) {
    const s = WP.site;
    root.querySelectorAll('[data-site]').forEach((el) => setText(el, get(s, el.dataset.site)));
    root.querySelectorAll('[data-wa]').forEach((el) => (el.href = WP.wa(el.dataset.wa || '')));
    root.querySelectorAll('[data-tel]').forEach((el) => (el.href = `tel:${s.phone_link || ''}`));
    root.querySelectorAll('[data-mailto]').forEach((el) => (el.href = `mailto:${s.email || ''}`));
  };

  /* ---------- cart (the "order" list, kept in this browser) ---------- */
  const CART_KEY = 'wp_order_v1';
  const Cart = (WP.cart = {
    items() {
      try {
        return JSON.parse(localStorage.getItem(CART_KEY)) || [];
      } catch {
        return [];
      }
    },
    save(items) {
      localStorage.setItem(CART_KEY, JSON.stringify(items.filter((i) => i.qty > 0)));
      document.dispatchEvent(new CustomEvent('cart:change'));
    },
    add(slug, qty = 1) {
      const items = Cart.items();
      const found = items.find((i) => i.slug === slug);
      if (found) found.qty += qty;
      else items.push({ slug, qty });
      Cart.save(items);
    },
    set(slug, qty) {
      Cart.save(Cart.items().map((i) => (i.slug === slug ? { ...i, qty: Math.max(0, Math.min(999, qty | 0)) } : i)));
    },
    remove(slug) {
      Cart.save(Cart.items().filter((i) => i.slug !== slug));
    },
    clear() {
      Cart.save([]);
    },
    count() {
      return Cart.items().reduce((n, i) => n + i.qty, 0);
    },
  });

  function refreshCartBadges() {
    const n = Cart.count();
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = n;
      el.hidden = n === 0;
    });
  }
  document.addEventListener('cart:change', refreshCartBadges);
  window.addEventListener('storage', (e) => e.key === CART_KEY && refreshCartBadges());

  let toastTimer;
  WP.toast = function (html) {
    let t = document.getElementById('wp-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'wp-toast';
      t.setAttribute('role', 'status');
      t.className =
        'fixed left-1/2 -translate-x-1/2 bottom-24 z-50 bg-primary text-on-primary rounded-full pl-5 pr-2 py-2 shadow-lg flex items-center gap-4 font-body text-body-sm transition-all duration-surface-enter opacity-0 translate-y-2';
      document.body.appendChild(t);
    }
    t.innerHTML = html;
    requestAnimationFrame(() => t.classList.remove('opacity-0', 'translate-y-2'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('opacity-0', 'translate-y-2'), 3500);
  };

  // Any element with data-add="product-slug" adds that product to the order
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    e.preventDefault();
    const qtyInput = btn.dataset.qtyFrom ? document.querySelector(btn.dataset.qtyFrom) : null;
    const qty = Math.max(1, parseInt(qtyInput?.value, 10) || 1);
    Cart.add(btn.dataset.add, qty);
    WP.toast(
      `<span>${icon('check_circle', 'text-secondary mr-1')} Added ${esc(btn.dataset.name || 'product')} to your order</span>
       <a href="order.html" class="h-9 px-4 inline-flex items-center rounded-full bg-on-primary text-primary font-button text-button">View order</a>`
    );
  });

  /* ---------- products ---------- */
  WP.products = async function () {
    const data = await WP.load('products');
    const list = (data.products || []).filter((p) => p && p.name);
    list.forEach((p, i) => {
      p.slug = p.slug || slugify(p.name);
      p._order = i;
    });
    return { page: data.page || {}, list };
  };

  // Each category gets one of four logo-colour tints (stable per category name)
  WP.chipClass = (category) => `chip chip-t${hash(category) % 4}`;

  WP.productUrl = (p) => `product.html?p=${encodeURIComponent(p.slug)}`;

  WP.productImage = (p, cls = 'w-full h-full object-cover') =>
    p.image ? `<img src="${esc(asset(p.image))}" alt="${esc(p.name)}" class="${cls}" loading="lazy">` : WP.packArt(p.name, p.rx);

  WP.productCard = function (p, headingTag = 'h3') {
    const url = WP.productUrl(p);
    return `<article class="product-card card p-5 flex flex-col justify-between gap-5 h-full transition-transform duration-surface-enter ease-surface-enter hover:-translate-y-0.5">
      <div class="flex flex-col gap-4">
        <a href="${url}" class="block aspect-[4/3] bg-surface-variant rounded-md overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary" tabindex="-1" aria-hidden="true">${WP.productImage(p)}</a>
        <div class="flex items-center justify-between gap-2 min-h-[26px]">
          ${p.category ? `<span class="${WP.chipClass(p.category)}">${esc(p.category)}</span>` : '<span></span>'}
          ${p.rx ? '<span class="chip-rx" title="Prescription-only medicine">Rx</span>' : ''}
        </div>
        <div class="flex flex-col gap-1.5">
          <${headingTag} class="font-title text-body-lg font-medium text-on-surface"><a href="${url}" class="hover:text-secondary transition-colors">${esc(p.name)}</a></${headingTag}>
          <p class="font-body text-body-sm text-on-surface-variant">${esc(p.short)}</p>
          ${p.in_stock === false ? '<p class="font-body text-body-sm text-error font-semibold">Currently out of stock</p>' : ''}
        </div>
      </div>
      <footer class="flex items-center gap-2 pt-1">
        <a href="${WP.waProduct(p.name)}" target="_blank" rel="noopener" class="btn-wa btn-sm flex-1 hover:scale-100 hover:opacity-90">${WA_SVG.replace('w-5 h-5', 'w-4 h-4')}<span>Order on WhatsApp</span></a>
        <button type="button" data-add="${esc(p.slug)}" data-name="${esc(p.name)}" class="w-10 h-10 shrink-0 rounded-full border border-outline text-primary flex items-center justify-center hover:border-secondary hover:bg-accent-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary" aria-label="Add ${esc(p.name)} to order" title="Add to order">${icon('add_shopping_cart', 'text-[20px]')}</button>
      </footer>
    </article>`;
  };

  /* ---------- site shell: announcement, header, footer, WhatsApp button ---------- */
  const NAV = [
    ['index.html', 'Home'],
    ['about.html', 'About Us'],
    ['services.html', 'Commercial Services'],
    ['products.html', 'Products'],
    ['contact.html', 'Contact Us'],
  ];

  function currentFile() {
    const f = location.pathname.split('/').pop();
    return f === '' ? 'index.html' : f;
  }

  function renderShell() {
    const s = WP.site;
    if (!document.getElementById('wa-icon')) {
      const path = WA_SVG.match(/<path d="([^"]+)"/)[1];
      document.body.insertAdjacentHTML(
        'afterbegin',
        `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="wa-icon" viewBox="0 0 24 24"><path d="${path}"/></symbol></svg>`
      );
    }
    const here = currentFile();
    const active = here === 'product.html' ? 'products.html' : here;
    const navLinks = (cls) =>
      NAV.map(([href, label]) => `<a href="${href}" class="${cls}" ${href === active ? 'aria-current="page"' : ''}>${label}</a>`).join('');

    const header = document.getElementById('site-header');
    if (header) {
      header.outerHTML = `
      ${s.announcement ? `<div class="bg-accent-soft border-b border-outline"><div class="wrap py-2.5 flex items-center justify-center gap-2 text-center font-body text-body-sm text-on-secondary">${icon('campaign', 'text-[18px] text-secondary shrink-0')}<span>${esc(s.announcement)}</span></div></div>` : ''}
      <header class="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-outline">
        <div class="brand-stripe" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <div class="wrap h-20 flex items-center justify-between gap-6">
          <a href="index.html" class="flex items-center shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
            <img src="assets/img/logo.png" alt="${esc(s.company_name || 'Warehouse Pharmaceuticals')}" class="h-10 w-auto object-contain" width="114" height="40">
          </a>
          <nav aria-label="Primary" class="hidden lg:flex items-center gap-8">${navLinks('nav-link')}</nav>
          <div class="flex items-center gap-2 sm:gap-3 shrink-0">
            <a href="order.html" class="relative inline-flex items-center gap-2 h-12 px-4 rounded-full border border-outline text-primary font-button text-button hover:bg-surface-variant transition-colors ${here === 'order.html' ? 'bg-surface-variant' : ''}" aria-label="Your order">
              ${icon('shopping_bag', 'text-[22px]')}<span class="hidden sm:inline">Order</span>
              <span data-cart-count hidden class="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1.5 rounded-full bg-tertiary text-primary text-[12px] font-bold flex items-center justify-center tabular-nums">0</span>
            </a>
            <a href="${WP.wa()}" target="_blank" rel="noopener" class="hidden md:inline-flex btn-primary px-6">${WA_SVG.replace('w-5 h-5', 'w-4 h-4')}<span>Order on WhatsApp</span></a>
            <button type="button" id="menu-toggle" class="lg:hidden w-12 h-12 rounded-full border border-outline text-primary flex items-center justify-center" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu">${icon('menu', 'text-[24px]')}</button>
          </div>
        </div>
        <nav id="mobile-menu" hidden aria-label="Mobile" class="lg:hidden border-t border-outline bg-background">
          <div class="wrap py-4 flex flex-col">${navLinks('nav-link py-3 text-body-md border-b border-outline/60 last:border-0')}
            <a href="${WP.wa()}" target="_blank" rel="noopener" class="btn-wa mt-4">${WA_SVG}<span>Order on WhatsApp</span></a>
          </div>
        </nav>
      </header>`;
      const toggle = document.getElementById('menu-toggle');
      const menu = document.getElementById('mobile-menu');
      toggle?.addEventListener('click', () => {
        const open = menu.hidden;
        menu.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.innerHTML = icon(open ? 'close' : 'menu', 'text-[24px]');
      });
    }

    const footer = document.getElementById('site-footer');
    if (footer) {
      footer.outerHTML = `
      <div class="brand-stripe" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
      <footer class="deco deco-dark deco-left bg-primary text-on-primary pt-16 pb-24">
        <div class="wrap grid grid-cols-1 md:grid-cols-12 gap-12">
          <div class="md:col-span-5 flex flex-col gap-4 items-start">
            <img src="assets/img/logo-white.png" alt="${esc(s.company_name)}" class="h-11 w-auto object-contain" width="125" height="44">
            <p class="font-body text-body-sm text-on-primary/75 max-w-sm text-pretty">${esc(s.footer_text)}</p>
          </div>
          <div class="md:col-span-3 flex flex-col gap-3">
            <span class="font-label text-label text-secondary uppercase">Quick Links</span>
            <nav aria-label="Footer" class="flex flex-col gap-2.5">
              ${[...NAV, ['order.html', 'Place an Order']].map(([h, l]) => `<a href="${h}" class="font-body text-body-sm text-on-primary/80 hover:text-secondary transition-colors">${l}</a>`).join('')}
            </nav>
          </div>
          <div class="md:col-span-4 flex flex-col gap-3">
            <span class="font-label text-label text-secondary uppercase">Contact</span>
            <div class="flex flex-col gap-2 font-body text-body-sm text-on-primary/80">
              <p>${esc(s.address)}</p>
              <p><a href="tel:${esc(s.phone_link)}" class="hover:text-secondary transition-colors">${esc(s.phone_display)}</a></p>
              <p><a href="mailto:${esc(s.email)}" class="hover:text-secondary transition-colors break-all">${esc(s.email)}</a></p>
            </div>
          </div>
        </div>
        <div class="wrap mt-12 pt-8 border-t border-on-primary/15 flex flex-wrap items-center justify-between gap-4">
          <p class="font-body text-body-sm text-on-primary/60">© ${new Date().getFullYear()} ${esc(s.company_name)}. All rights reserved.</p>
          <div class="flex items-center gap-2" aria-hidden="true">
            <span class="w-4 h-1.5 rounded-full bg-secondary"></span><span class="w-4 h-1.5 rounded-full bg-accent-soft"></span><span class="w-4 h-1.5 rounded-full bg-tertiary"></span>
          </div>
        </div>
      </footer>
      <a href="${WP.wa()}" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp" class="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-whatsapp text-primary shadow-lg flex items-center justify-center transition-transform duration-state-change hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2">${WA_SVG.replace('w-5 h-5', 'w-7 h-7')}</a>`;
    }
    refreshCartBadges();
  }

  function showLoadError(err) {
    console.error(err);
    const main = document.querySelector('main');
    if (main)
      main.insertAdjacentHTML(
        'afterbegin',
        `<div class="wrap py-6"><div class="card p-6 border-error text-error font-body text-body-sm">Sorry — the page content could not be loaded. Please refresh the page.${location.protocol === 'file:' ? ' (Open the site through a web server, e.g. <code>npm run serve</code>, not by double-clicking the file.)' : ''}</div></div>`
      );
  }

  /* ---------- boot ---------- */
  async function boot() {
    const body = document.body;
    const page = body.dataset.page;
    const contentName = body.dataset.content;
    try {
      const [site, content] = await Promise.all([WP.load('site'), contentName ? WP.load(contentName) : Promise.resolve({})]);
      WP.site = site || {};
      renderShell();
      WP.bindSite(document);
      WP.bind(document, content);
      if (WP.pages[page]) await WP.pages[page](content);
    } catch (err) {
      renderShell();
      showLoadError(err);
    } finally {
      body.classList.remove('is-loading');
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
