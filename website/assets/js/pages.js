/* Page behaviour for Home, Products, Product detail and Contact. Core lives in app.js. */
(function () {
  'use strict';
  const WP = window.WP;
  const esc = WP.esc;
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- Home: featured products ---------- */
  WP.pages.home = async function (content) {
    initCoverageMaps(content.coverage || {});
    const { list } = await WP.products();
    let featured = list.filter((p) => p.featured);
    if (!featured.length) featured = list;
    $('#featured-grid').innerHTML = featured.slice(0, 4).map((p) => WP.productCard(p)).join('');
  };

  /* ---------- Home: regional coverage — drawn map and live map take turns ---------- */
  const NAIROBI = [-1.2921, 36.7856];
  const COUNTRY_ALIASES = { 'dr congo': 'COD', drc: 'COD', 'congo-kinshasa': 'COD', 'congo (drc)': 'COD', 'congo-brazzaville': 'COG' };

  function initCoverageMaps(coverage) {
    const root = $('#coverage-maps');
    if (!root) return;
    const tabs = [...root.querySelectorAll('[data-view]')];
    const panels = Object.fromEntries([...root.querySelectorAll('[data-panel]')].map((p) => [p.dataset.panel, p]));
    const timerBar = $('#map-timer');
    const seconds = Number(coverage.map_switch_seconds);
    const interval = seconds > 0 ? Math.max(3, seconds) * 1000 : 0;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const auto = interval && !reduceMotion;
    let view = 'drawn';
    let timer = null;
    let paused = false;
    let visible = false;
    let map = null;

    function show(next) {
      view = next;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === view)));
      Object.entries(panels).forEach(([name, panel]) => {
        const on = name === view;
        panel.classList.toggle('opacity-0', !on);
        panel.classList.toggle('pointer-events-none', !on);
        panel.setAttribute('aria-hidden', String(!on));
      });
      if (view === 'real') ensureMap();
      restartTimer();
    }

    function restartTimer() {
      clearTimeout(timer);
      timerBar.style.transition = 'none';
      timerBar.style.width = '0';
      if (!auto || paused || !visible) return;
      void timerBar.offsetWidth; // restart the progress animation
      timerBar.style.transition = `width ${interval}ms linear`;
      timerBar.style.width = '100%';
      timer = setTimeout(() => show(view === 'drawn' ? 'real' : 'drawn'), interval);
    }

    tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.view)));
    root.addEventListener('keydown', (e) => {
      if (!e.target.matches('[role="tab"]') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const next = tabs[(tabs.indexOf(e.target) + 1) % tabs.length];
      next.focus();
      show(next.dataset.view);
    });
    // Hold still while someone is looking at / using the map
    root.addEventListener('pointerenter', () => ((paused = true), restartTimer()));
    root.addEventListener('pointerleave', () => ((paused = false), restartTimer()));
    root.addEventListener('focusin', () => ((paused = true), restartTimer()));
    root.addEventListener('focusout', () => ((paused = false), restartTimer()));
    if (!auto) timerBar.parentElement.hidden = true;

    // Only run (and only load map tiles) once the section is on screen
    new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        if (visible) ensureMap();
        restartTimer();
      },
      { rootMargin: '200px' }
    ).observe(root);

    async function ensureMap() {
      if (map || !window.L) return;
      const el = $('#real-map');
      map = L.map(el, { scrollWheelZoom: false, zoomSnap: 1, attributionControl: true, worldCopyJump: false });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 10,
        minZoom: 3,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.setView([-2, 30], 4);

      const wanted = (coverage.countries || []).map((c) => String(c).trim().toLowerCase());
      const isServed = (f) =>
        wanted.some((w) => COUNTRY_ALIASES[w] === f.properties.iso || f.properties.names.some((n) => n.toLowerCase() === w));
      try {
        const geo = await fetch('assets/data/region.geojson').then((r) => r.json());
        const served = L.geoJSON(geo, {
          filter: isServed,
          style: (f) => ({
            color: '#1A203F',
            weight: 1.25,
            fillColor: '#52C2B6',
            fillOpacity: f.properties.iso === 'KEN' ? 0.75 : 0.5,
          }),
          onEachFeature: (f, layer) => {
            const label = wanted.find((w) => f.properties.names.some((n) => n.toLowerCase() === w)) || f.properties.names.find((n) => n.length > 4);
            const name = (coverage.countries || []).find((c) => c.toLowerCase() === label) || label;
            layer.bindTooltip(esc(name), { className: 'wp-tip', sticky: true, direction: 'top' });
            layer.on('mouseover', () => layer.setStyle({ fillOpacity: 0.85 }));
            layer.on('mouseout', () => served.resetStyle(layer));
          },
        }).addTo(map);
        if (served.getLayers().length) map.fitBounds(served.getBounds(), { padding: [16, 16] });
      } catch (err) {
        console.warn('Coverage outlines unavailable', err);
      }

      L.circleMarker(NAIROBI, { radius: 9, color: '#1A203F', weight: 3, fillColor: '#7DC829', fillOpacity: 1 })
        .addTo(map)
        .bindTooltip('Nairobi Hub', { permanent: true, direction: 'top', offset: [0, -10], className: 'wp-tip wp-hub' });
      setTimeout(() => map.invalidateSize(), 50);
    }

    show('drawn');
  }

  /* ---------- Products: search, category chips, sort ---------- */
  WP.pages.products = async function () {
    const { list } = await WP.products();
    const grid = $('#product-grid');
    const search = $('#product-search');
    const sort = $('#sort-select');
    const chips = $('#filter-chips');
    const params = new URLSearchParams(location.search);
    let category = params.get('category') || 'all';
    search.value = params.get('q') || '';

    const categories = [...new Set(list.map((p) => p.category).filter(Boolean))];
    const chipCls = (on) =>
      `h-10 px-5 rounded-full font-button text-button whitespace-nowrap transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary ${
        on ? 'bg-primary text-on-primary' : 'bg-surface border border-outline text-on-surface hover:border-secondary'
      }`;
    function renderChips() {
      chips.innerHTML = ['all', ...categories]
        .map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === category}" class="${chipCls(c === category)}">${c === 'all' ? 'All' : esc(c)}</button>`)
        .join('');
    }

    function render() {
      const q = search.value.trim().toLowerCase();
      let items = list.filter(
        (p) =>
          (category === 'all' || p.category === category) &&
          (!q || [p.name, p.category, p.short, p.description].join(' ').toLowerCase().includes(q))
      );
      const by = sort.value;
      items = items.slice().sort((a, b) => {
        if (by === 'az') return a.name.localeCompare(b.name);
        if (by === 'za') return b.name.localeCompare(a.name);
        if (by === 'rx') return (b.rx ? 1 : 0) - (a.rx ? 1 : 0) || a._order - b._order;
        return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a._order - b._order;
      });
      grid.innerHTML = items.map((p) => WP.productCard(p, 'h2')).join('');
      $('#result-count').textContent = `${items.length} product${items.length === 1 ? '' : 's'}`;
      $('#no-results').hidden = items.length > 0;
      const url = new URL(location.href);
      category === 'all' ? url.searchParams.delete('category') : url.searchParams.set('category', category);
      q ? url.searchParams.set('q', search.value.trim()) : url.searchParams.delete('q');
      history.replaceState(null, '', url);
    }

    chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      category = b.dataset.cat;
      renderChips();
      render();
    });
    search.addEventListener('input', render);
    sort.addEventListener('change', render);
    if (category !== 'all' && !categories.includes(category)) category = 'all';
    renderChips();
    render();
  };

  /* ---------- Product detail ---------- */
  WP.pages.product = async function () {
    const { list } = await WP.products();
    const slug = new URLSearchParams(location.search).get('p');
    const p = list.find((x) => x.slug === slug);
    if (!p) {
      $('#product-detail').hidden = true;
      $('#not-found').hidden = false;
      document.title = 'Product not found — Warehouse Pharmaceuticals';
      return;
    }
    document.title = `${p.name} — ${WP.site.company_name || 'Warehouse Pharmaceuticals'}`;

    // Gallery
    const images = [p.image, ...(p.gallery || [])].filter(Boolean).map(WP.asset);
    const main = $('#main-image');
    const show = (src) => (main.innerHTML = src ? `<img src="${esc(src)}" alt="${esc(p.name)}" class="w-full h-full object-cover">` : WP.packArt(p.name, p.rx));
    show(images[0]);
    if (images.length > 1) {
      const thumbs = $('#thumbs');
      thumbs.hidden = false;
      thumbs.innerHTML = images
        .map(
          (src, i) =>
            `<button type="button" data-src="${esc(src)}" aria-label="Show image ${i + 1}" class="aspect-[4/3] bg-surface-variant rounded-md overflow-hidden border-2 ${i === 0 ? 'border-primary' : 'border-outline'} hover:border-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"><img src="${esc(src)}" alt="" class="w-full h-full object-cover" loading="lazy"></button>`
        )
        .join('');
      thumbs.addEventListener('click', (e) => {
        const b = e.target.closest('[data-src]');
        if (!b) return;
        show(b.dataset.src);
        thumbs.querySelectorAll('button').forEach((x) => x.classList.replace('border-primary', 'border-outline'));
        b.classList.replace('border-outline', 'border-primary');
      });
    }

    // Text
    $('#crumb-category').textContent = p.category || 'All products';
    $('#badges').innerHTML =
      (p.category ? `<a href="products.html?category=${encodeURIComponent(p.category)}" class="${WP.chipClass(p.category)} px-3.5 py-1.5">${esc(p.category)}</a>` : '') +
      (p.rx ? '<span class="chip-rx px-3.5 py-1.5">Rx – Prescription only</span>' : '') +
      (p.in_stock === false ? '<span class="chip-rx px-3.5 py-1.5 text-error">Out of stock</span>' : '');
    $('#product-name').textContent = p.name;
    $('#product-text').textContent = p.description || p.short || '';
    $('#rx-note').hidden = !p.rx;

    const specs = [
      ['Pack size', p.pack_size],
      ['Dosage form', p.dosage_form],
      ['Strength', p.strength],
      ['Category', p.category],
      ['Storage', p.storage],
    ].filter(([, v]) => v);
    $('#spec-table dl').innerHTML = specs
      .map(
        ([k, v]) =>
          `<div class="px-6 py-4 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-2 items-center"><dt class="sm:col-span-4 font-body text-body-sm text-on-surface-variant">${k}</dt><dd class="sm:col-span-8 font-body text-body-sm text-on-surface">${esc(v)}</dd></div>`
      )
      .join('');
    $('#spec-table').hidden = !specs.length;

    // Actions
    const add = $('#add-btn');
    add.dataset.add = p.slug;
    add.dataset.name = p.name;
    $('#wa-btn').href = WP.waProduct(p.name);
    const subject = `Wholesale quote request - ${p.name}`;
    $('#quote-btn').href = `mailto:${WP.site.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
      `Hello ${WP.site.company_name || ''},\n\nPlease send a quotation for ${p.name}.\n\nQuantity:\nFacility name:\nDelivery location:\n\nThank you.`
    )}`;
    const qty = $('#qty');
    document.querySelectorAll('[data-step]').forEach((b) =>
      b.addEventListener('click', () => {
        qty.value = Math.max(1, Math.min(999, (parseInt(qty.value, 10) || 1) + Number(b.dataset.step)));
      })
    );

    // Related: same category first, then featured
    const related = list
      .filter((x) => x.slug !== p.slug)
      .sort((a, b) => (b.category === p.category) - (a.category === p.category) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a._order - b._order)
      .slice(0, 4);
    if (related.length) {
      $('#related').hidden = false;
      $('#related-grid').innerHTML = related.map((x) => WP.productCard(x)).join('');
    }
  };

  /* ---------- Contact ---------- */
  WP.pages.contact = function (content) {
    const s = WP.site;
    $('#hours').innerHTML = (s.business_hours || [])
      .map(
        (h) =>
          `<div class="flex justify-between gap-4 py-2.5 first:pt-0 last:pb-0"><dt class="text-on-surface-variant">${esc(h.days)}</dt><dd class="text-on-surface font-semibold text-right">${esc(h.hours)}</dd></div>`
      )
      .join('');
    const q = encodeURIComponent(s.map_query || s.address || '');
    $('#map-frame').src = `https://www.google.com/maps?q=${q}&output=embed`;
    $('#map-link').href = `https://www.google.com/maps/search/?api=1&query=${q}`;

    const types = (content.form && content.form.enquiry_types) || [];
    $('#enquiry-type').innerHTML = types.map((t) => `<option>${esc(t)}</option>`).join('');

    const form = $('#enquiry-form');
    const err = $('#form-error');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const invalid = [...form.querySelectorAll('[required]')].find((el) => !el.checkValidity());
      form.querySelectorAll('.field, .field-area').forEach((el) => el.classList.remove('border-error'));
      if (invalid) {
        invalid.classList.add('border-error');
        invalid.focus();
        err.textContent = invalid.type === 'email' && invalid.value ? 'Please enter a valid email address.' : 'Please fill in all required fields.';
        err.hidden = false;
        return;
      }
      err.hidden = true;
      const d = Object.fromEntries(new FormData(form));
      const text = [
        `Hello ${s.company_name || ''}, I have an enquiry.`,
        '',
        `Enquiry type: ${d.enquiry_type}`,
        `Name: ${d.full_name}`,
        d.facility_name ? `Business / facility: ${d.facility_name}` : '',
        `Email: ${d.email}`,
        `Phone: ${d.phone}`,
        '',
        d.message,
      ]
        .filter((l, i, a) => l !== '' || a[i - 1] !== '')
        .join('\n');
      const via = e.submitter && e.submitter.value;
      if (via === 'email') {
        location.href = `mailto:${s.email}?subject=${encodeURIComponent(`Website enquiry: ${d.enquiry_type}`)}&body=${encodeURIComponent(text)}`;
      } else {
        window.open(WP.wa(text), '_blank', 'noopener');
      }
      $('#form-success').hidden = false;
    });
  };
})();
