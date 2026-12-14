/*
 * Order page: build an order from the catalogue, collect customer details and a
 * prescription, then hand the order to WhatsApp.
 *
 * Step 1 (this version): nothing is sent to a server. The prescription file stays
 * in the browser; the customer attaches it in the WhatsApp chat (on phones we offer
 * the native share sheet so it can go straight to WhatsApp).
 * Step 2: submit() will POST the order + file to the internal system instead.
 */
(function () {
  'use strict';
  const WP = window.WP;
  const esc = WP.esc;
  const $ = (s, r = document) => r.querySelector(s);
  const MAX_FILE = 10 * 1024 * 1024;
  const MAX_FILES = 3;

  WP.pages.order = async function (content) {
    const { list } = await WP.products();
    const bySlug = Object.fromEntries(list.map((p) => [p.slug, p]));
    const form = $('#order-form');
    let files = [];

    // Drop items that no longer exist in the catalogue
    WP.cart.save(WP.cart.items().filter((i) => bySlug[i.slug]));

    /* ----- products ----- */
    const addSelect = $('#add-select');
    addSelect.insertAdjacentHTML(
      'beforeend',
      list.map((p) => `<option value="${esc(p.slug)}">${esc(p.name)}${p.rx ? ' (Rx)' : ''}</option>`).join('')
    );
    $('#add-select-btn').addEventListener('click', () => {
      if (!addSelect.value) return addSelect.focus();
      WP.cart.add(addSelect.value, 1);
      addSelect.value = '';
    });

    function renderItems() {
      const items = WP.cart.items();
      $('#order-items').innerHTML = items
        .map((i) => {
          const p = bySlug[i.slug];
          return `<li class="py-4 flex items-center gap-4" data-slug="${esc(p.slug)}">
            <a href="${WP.productUrl(p)}" class="w-20 h-16 shrink-0 rounded-sm overflow-hidden bg-surface-variant border border-outline" tabindex="-1" aria-hidden="true">${WP.productImage(p)}</a>
            <div class="flex-1 min-w-0 flex flex-col gap-1">
              <a href="${WP.productUrl(p)}" class="font-body text-body-md font-semibold text-on-surface hover:text-secondary truncate">${esc(p.name)}</a>
              <div class="flex flex-wrap items-center gap-2">${p.category ? `<span class="font-body text-body-sm text-on-surface-variant">${esc(p.category)}</span>` : ''}${p.rx ? '<span class="chip-rx">Rx</span>' : ''}</div>
            </div>
            <div class="flex items-center border border-outline rounded-full bg-surface shrink-0">
              <button type="button" data-qty="-1" class="w-9 h-9 flex items-center justify-center text-primary" aria-label="Decrease quantity of ${esc(p.name)}">${WP.icon('remove', 'text-[18px]')}</button>
              <input type="number" min="1" max="999" value="${i.qty}" inputmode="numeric" aria-label="Quantity of ${esc(p.name)}" class="form-input w-12 h-9 border-0 bg-transparent text-center font-body text-body-sm tabular-nums focus:ring-0 p-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none">
              <button type="button" data-qty="1" class="w-9 h-9 flex items-center justify-center text-primary" aria-label="Increase quantity of ${esc(p.name)}">${WP.icon('add', 'text-[18px]')}</button>
            </div>
            <button type="button" data-remove class="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-surface-variant" aria-label="Remove ${esc(p.name)}">${WP.icon('delete', 'text-[20px]')}</button>
          </li>`;
        })
        .join('');
      $('#order-items').hidden = !items.length;
      $('#order-empty').hidden = !!items.length;
      if (items.length) $('#items-error').hidden = true;
      updateSummary();
    }

    $('#order-items').addEventListener('click', (e) => {
      const li = e.target.closest('[data-slug]');
      if (!li) return;
      const slug = li.dataset.slug;
      if (e.target.closest('[data-remove]')) return WP.cart.remove(slug);
      const step = e.target.closest('[data-qty]');
      if (step) {
        const cur = WP.cart.items().find((i) => i.slug === slug)?.qty || 1;
        WP.cart.set(slug, Math.max(1, cur + Number(step.dataset.qty)));
      }
    });
    $('#order-items').addEventListener('change', (e) => {
      const li = e.target.closest('[data-slug]');
      if (li && e.target.matches('input')) WP.cart.set(li.dataset.slug, Math.max(1, parseInt(e.target.value, 10) || 1));
    });
    document.addEventListener('cart:change', renderItems);

    /* ----- buyer type ----- */
    const buyer = () => form.querySelector('[name="buyer"]:checked').value;
    function updateBuyer() {
      const biz = buyer() === 'business';
      form.querySelectorAll('[data-business]').forEach((el) => {
        el.hidden = !biz;
        el.querySelectorAll('input').forEach((i) => (i.required = biz));
      });
      // Business / facility orders don't upload a prescription
      $('#rx-step').hidden = biz;
      $('#sum-file-row').hidden = biz;
      updateSummary();
    }
    form.querySelectorAll('[name="buyer"]').forEach((r) => r.addEventListener('change', updateBuyer));

    /* ----- prescription upload ----- */
    const input = $('#o-rx');
    const rxErr = $('#rx-error');
    const fmtSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

    function addFiles(newFiles) {
      rxErr.hidden = true;
      for (const f of newFiles) {
        if (!/^image\//.test(f.type) && f.type !== 'application/pdf') {
          showRxError(`“${f.name}” is not an image or PDF.`);
          continue;
        }
        if (f.size > MAX_FILE) {
          showRxError(`“${f.name}” is larger than 10 MB.`);
          continue;
        }
        if (files.length >= MAX_FILES) {
          showRxError(`You can attach up to ${MAX_FILES} files.`);
          break;
        }
        files.push(f);
      }
      renderFiles();
    }
    function showRxError(msg) {
      rxErr.textContent = msg;
      rxErr.hidden = false;
    }
    function renderFiles() {
      document.querySelectorAll('#rx-files img[data-url]').forEach((img) => URL.revokeObjectURL(img.dataset.url));
      $('#rx-files').innerHTML = files
        .map((f, i) => {
          const isImg = f.type.startsWith('image/');
          const url = isImg ? URL.createObjectURL(f) : '';
          return `<li class="flex items-center gap-3 border border-outline rounded-md p-3 bg-surface">
            <span class="w-14 h-14 shrink-0 rounded-sm overflow-hidden bg-surface-variant flex items-center justify-center text-secondary">${
              isImg ? `<img src="${url}" data-url="${url}" alt="" class="w-full h-full object-cover">` : WP.icon('picture_as_pdf', 'text-[28px]')
            }</span>
            <span class="flex-1 min-w-0"><span class="block font-body text-body-sm font-semibold text-on-surface truncate">${esc(f.name)}</span><span class="block font-body text-body-sm text-on-surface-variant">${fmtSize(f.size)}</span></span>
            <button type="button" data-rm-file="${i}" class="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-surface-variant" aria-label="Remove ${esc(f.name)}">${WP.icon('close', 'text-[20px]')}</button>
          </li>`;
        })
        .join('');
      updateSummary();
    }
    input.addEventListener('change', () => {
      addFiles([...input.files]);
      input.value = '';
    });
    $('#rx-files').addEventListener('click', (e) => {
      const b = e.target.closest('[data-rm-file]');
      if (!b) return;
      files.splice(Number(b.dataset.rmFile), 1);
      renderFiles();
    });
    const dz = $('#dropzone');
    ['dragenter', 'dragover'].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.add('border-secondary', 'bg-accent-soft/40');
      })
    );
    ['dragleave', 'drop'].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.remove('border-secondary', 'bg-accent-soft/40');
      })
    );
    dz.addEventListener('drop', (e) => addFiles([...(e.dataTransfer?.files || [])]));

    /* ----- summary ----- */
    const rxItems = () => WP.cart.items().filter((i) => bySlug[i.slug]?.rx);
    const rxRequired = () => buyer() === 'individual' && rxItems().length > 0;
    function updateSummary() {
      const items = WP.cart.items();
      $('#sum-lines').textContent = items.length;
      $('#sum-qty').textContent = items.reduce((n, i) => n + i.qty, 0);
      $('#sum-rx').textContent = rxItems().length;
      $('#sum-file').textContent = files.length ? `Yes (${files.length})` : 'No';
      const req = rxRequired();
      $('#rx-required').hidden = !req;
      $('#rx-badge').textContent = req ? 'Required' : 'Optional';
      $('#rx-badge').className = req ? 'chip-rx bg-primary text-on-primary border-primary' : 'chip-rx';
    }

    /* ----- submit ----- */
    function makeRef() {
      const d = new Date();
      const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
      return `WP-${ymd}-${rnd}`;
    }

    function buildMessage(ref, d) {
      const items = WP.cart.items().map((i) => {
        const p = bySlug[i.slug];
        return `• ${p.name} × ${i.qty}${p.rx ? ' (Rx)' : ''}`;
      });
      const lines = [
        `Hello ${WP.site.company_name || 'Warehouse Pharmaceuticals'}, I would like to place an order.`,
        '',
        `Order ref: ${ref}`,
        `Customer: ${d.buyer === 'business' ? `Business (${d.business_type})` : 'Individual'}`,
        d.buyer === 'business' ? `Business: ${d.business}` : null,
        `Name: ${d.name}`,
        `Phone: ${d.phone}`,
        d.email ? `Email: ${d.email}` : null,
        `Deliver to: ${d.location}`,
        d.notes ? `Address / notes: ${d.notes}` : null,
        '',
        'Items:',
        ...items,
        '',
        d.buyer === 'individual' && files.length
          ? `Prescription: ${files.length} file${files.length > 1 ? 's' : ''} (${files.map((f) => f.name).join(', ')}) — I will attach ${files.length > 1 ? 'them' : 'it'} in this chat.`
          : null,
      ];
      return lines.filter((l) => l !== null).join('\n');
    }

    function fail(msg, el) {
      const err = $('#form-error');
      err.textContent = msg;
      err.hidden = false;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus?.({ preventScroll: true });
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      $('#form-error').hidden = true;
      form.querySelectorAll('.border-error').forEach((el) => el.classList.remove('border-error'));

      if (!WP.cart.items().length) {
        $('#items-error').hidden = false;
        return fail('Please add at least one product.', $('#add-select'));
      }
      const invalid = [...form.querySelectorAll('input[required]:not([type="checkbox"]), select[required]')].find(
        (el) => !el.closest('[hidden]') && !el.checkValidity()
      );
      if (invalid) {
        invalid.classList.add('border-error');
        return fail(invalid.type === 'email' ? 'Please enter a valid email address.' : 'Please fill in all required details.', invalid);
      }
      const email = $('#o-email');
      if (email.value && !email.checkValidity()) {
        email.classList.add('border-error');
        return fail('Please enter a valid email address.', email);
      }
      if (rxRequired() && !files.length) {
        showRxError('Please upload your prescription for the prescription-only items.');
        return fail('A prescription is required for prescription-only items.', $('#dropzone'));
      }
      if (!$('#o-consent').checked) return fail('Please confirm your details to continue.', $('#o-consent'));

      const d = Object.fromEntries(new FormData(form));
      d.buyer = buyer();
      const ref = makeRef();
      const msg = buildMessage(ref, d);
      const link = WP.wa(msg);

      // Step 2 will send { ref, d, items, files } to the internal system here.
      window.open(link, '_blank', 'noopener');
      showSuccess(ref, msg, link, d.buyer);
    });

    function showSuccess(ref, msg, link, buyerType) {
      const sentFiles = buyerType === 'individual' ? files.slice() : [];
      form.hidden = true;
      const box = $('#order-success');
      box.hidden = false;
      $('#success-ref').textContent = ref;
      $('#success-summary').textContent = msg;
      $('#reopen-wa').href = link;
      $('#success-rx').hidden = !sentFiles.length;

      // On phones, the share sheet can send the prescription file straight into WhatsApp
      const share = $('#share-rx');
      if (sentFiles.length && navigator.canShare && navigator.canShare({ files: sentFiles })) {
        share.hidden = false;
        share.onclick = () =>
          navigator.share({ files: sentFiles, title: `Prescription — order ${ref}`, text: `Prescription for order ${ref}` }).catch(() => {});
      }
      WP.cart.clear();
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      box.focus({ preventScroll: true });
    }

    // Arriving from a product page with ?add=slug
    const pre = new URLSearchParams(location.search).get('add');
    if (pre && bySlug[pre] && !WP.cart.items().some((i) => i.slug === pre)) WP.cart.add(pre, 1);

    updateBuyer();
    renderItems();
  };
})();
