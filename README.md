# Warehouse Pharmaceuticals — Website

Company website for Warehouse Pharmaceuticals (Kilimani, Nairobi): Home, About, Commercial Services, Products (with product pages), Order and Contact.

- **Static site** in [`website/`](website/), hosted free on **GitHub Pages**.
- **All text, contact details and products** live in [`website/content/*.json`](website/content/) and are edited through **Pages CMS** (no code).
- **Orders** go to WhatsApp. The Order page lets a customer build an order, fill in their details and attach a prescription.

> Step 1 = website (this repo). Step 2 = internal system (stock, sales, orders, private prescription storage) — the order form is ready to post to it.

---

## Editing content (no code)

1. Go to **https://app.pagescms.org** and sign in with GitHub.
2. Open the **warehouse** repository (first time: install the Pages CMS GitHub app on it).
3. Pick a section in the sidebar — *Site settings & contacts*, *Home page*, *Products*, … — edit, and press **Save**.
4. The live site updates about **1 minute** later (refresh the page).

What the team can change:

| Section | Examples |
|---|---|
| Site settings | WhatsApp number, phone, email, address, business hours, **announcement bar** |
| Home / About / Services / Contact / Order pages | Every heading, paragraph, list item and photo |
| Home → Regional coverage | Countries (also shaded on the live map) and how often the drawn map and live map swap (`Switch maps every (seconds)`, 0 = never) |
| Products | Add / remove / reorder products, category, Rx flag, featured on home, in stock, descriptions, photos |

Photos uploaded in the CMS are stored in `website/assets/uploads/`. Until a photo is uploaded, the site shows a branded placeholder.

Each team member who edits needs a GitHub account with access to this repository.

### Demo script
1. Open the live site in one tab.
2. In Pages CMS → *Site settings* → type an **Announcement bar** message → Save.
3. After ~1 minute, refresh the site: the bar appears on every page.
4. In *Products*, add a product (name, category, tick **Featured**) → Save → it appears in the catalogue and on the home page.

---

## Hosting (GitHub Pages)

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Every push to `main` (including CMS saves) runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which checks the content files are valid and publishes `website/`.

Live URL: `https://antonygatua.github.io/warehouse/`

Moving to another host later: upload the contents of `website/` to any static host — nothing else is needed.

---

## Developing

```bash
npm install          # Tailwind (only needed when changing styles/markup)
npm run watch:css    # rebuild website/assets/css/site.css while editing
npm run serve        # http://localhost:8080
```

The compiled CSS is committed, so the site deploys without a build step. Rebuild it (`npm run build:css`) after adding new Tailwind classes to HTML or JS.

| Path | What |
|---|---|
| `website/*.html` | Page layouts. Text placeholders use `data-c="…"`, lists use `data-list` + `<template>` |
| `website/assets/js/app.js` | Loads content, header/footer, WhatsApp links, product cards, order basket |
| `website/assets/js/pages.js` | Home, Products, Product detail, Contact |
| `website/assets/js/order.js` | Order form + prescription upload |
| `website/content/*.json` | All editable content |
| `.pages.yml` | Pages CMS editor configuration |
| `src/tailwind.css`, `tailwind.config.js` | Design tokens from the brand design system |

### Order flow (step 1)
Customer adds products → chooses **Individual** or **Business** → enters contact & delivery details → uploads prescription (required for individuals ordering Rx items; image or PDF, max 3 × 10 MB) → **Send order via WhatsApp** opens WhatsApp with the full order and a reference like `WP-261214-AB12`.
The prescription file is **not uploaded anywhere** in step 1 (no server); the customer attaches it in the WhatsApp chat — on phones a *Share prescription to WhatsApp* button does this in one tap. In step 2 the form will send the order and file to the internal system.
