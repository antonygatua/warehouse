/* Page behaviour for Home, Products, Product detail and Contact. Core lives in app.js. */
(function () {
  'use strict';
  const WP = window.WP;
  const esc = WP.esc;
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- Home: featured products ---------- */
  WP.pages.home = async function () {
    const { list } = await WP.products();
    let featured = list.filter((p) => p.featured);
    if (!featured.length) featured = list;
    $('#featured-grid').innerHTML = featured.slice(0, 4).map((p) => WP.productCard(p)).join('');
  };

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
      (p.category ? `<a href="products.html?category=${encodeURIComponent(p.category)}" class="chip px-3.5 py-1.5">${esc(p.category)}</a>` : '') +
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
