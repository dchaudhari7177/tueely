---
"tueely": minor
---

Opening hours, contact details, a better menu page, and what search engines and link previews read.

- **Site details in the config:** `site.description`, `site.url`, `site.image` (the link-preview picture), `site.contact` (address, phone, email) and `site.hours` (for example `{ mon: "closed", tue: "11:30-14:30, 17:00-22:00", fri: "17:00-01:00" }`). Mistakes in hours, `timezone` or `url` stop the build with a message saying what's wrong.
- **`getSiteData(context, request)`** also returns `hours` (open now or not, and the week), `contact`, and `structuredData` for search engines. Passing `request` is optional, and `getSiteData(context)` still works.
- **New in `tueely/ui`:** `OpenStatus`, `HoursTable`, `ContactDetails` and `JsonLd`.
- **New in `tueely/server`:** `getPageMeta(context, request, { title })` gives a page its title, description, canonical address and link preview.
- **`createTueelyHandler`** serves `/robots.txt` and `/sitemap.xml`, built from the config. These addresses used to show the not-found page, which search engines read as "everything allowed". The new robots.txt allows everything too. A site's own `public/robots.txt` still wins, and `seoFiles: false` turns both off. The config's new `sitemap` option adds a site's own pages.
- **Catalog:** items can have tags (vegetarian, spicy, gluten-free), shown on the item and offered as filters (`?tag=vegetarian`) once any item has one. The page tells search engines about the whole menu, with prices and sold-out items. A bar of section links that stays at the top while scrolling is available behind the `catalog.sectionNav` setting, off by default. `tueely/catalog/server` adds `filterCatalog`, `catalogTags`, `tagLabel` and `catalogStructuredData`.
- **Presets** set the business type search engines are told: `Restaurant` or `Store`. A site can set its own with `site.businessType`.
- **`SiteHeader`:** on narrow screens, anything passed as children (such as `<OpenStatus>`) wraps below the navigation instead of squeezing it.

**Upgrading a site:** this release adds catalog migration `0002_tags.sql`. Run `tueely migrations` in the site, then apply the migrations to its database before deploying, because the catalog page reads the new column.
