# tueely

The package behind Tueely sites: config, modules, pages and admin for small-business websites on Cloudflare Workers, React Router and D1.

```bash
pnpm add tueely
```

| Import | What it is |
| --- | --- |
| `tueely` | `defineConfig`, `defineModule`, `definePreset`, `resolveSite`, and plain functions for opening hours, contact details, prices and search engines |
| `tueely/server` | `createTueelyHandler` (also serves `/robots.txt` and `/sitemap.xml`), `getTueely`, `getSiteData`, `getPageMeta` |
| `tueely/ui` | `SiteHeader`, `SiteFooter`, `Price`, `OpenStatus`, `HoursTable`, `ContactDetails`, `JsonLd` |
| `tueely/routes` | `tueelyRoutes(config)` for `app/routes.ts` |
| `tueely/vite` | `tueely()` Vite plugin |
| `tueely/catalog` | The catalog module |
| `tueely/catalog/server` | `listCatalog`, `listFeaturedItems`, `filterCatalog`, `catalogTags`, `tagLabel`, `catalogStructuredData` |
| `tueely/presets` | `restaurant()`, `retail()` presets |
| `tueely/theme.css` | Design tokens |
| `npx tueely migrations` | Copy module migrations into a site |

A site's details go in its config, and the header, footer, pages and search engines all read them from there:

```ts
site: {
  name: "Example Café",
  url: "https://example.com",
  description: "Coffee and pastries by the park.",
  image: "/og.jpg", // the picture in link previews, 1200 × 630
  contact: {
    phone: "+1 416 555 0123",
    email: "hello@example.com",
    address: { street: "12 Example Street", city: "Toronto", region: "ON", postalCode: "M5V 2T6", country: "CA" },
  },
  hours: { mon: "closed", tue: "08:00-16:00", fri: "08:00-16:00, 18:00-01:00" }, // a day left out is closed
},
```

Needs React 19.2.7+, React Router 8.5+ and Vite 8. Runs on Cloudflare Workers with D1.

Pre-release: anything may change in any 0.x minor version. Source, docs and issues: https://github.com/tueely/tueely

Licence: [MPL-2.0](./LICENSE).
