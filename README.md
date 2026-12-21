# Tueely

The open-source package behind Tueely sites: websites, menus and catalogues, later online ordering, delivery, bookings, a till and an admin, for small businesses. It runs on Cloudflare Workers with one D1 database per business.

Everything is one npm package, `tueely`. Its features (the catalog, later ordering and bookings) are modules inside it, not separate packages ([why](docs/ARCHITECTURE.md#one-package-many-modules)). A business's site installs it and adds its own config, theme and pages on top. It never copies or edits package code, so every site takes package fixes as a version bump.

> **Pre-alpha.** Any 0.x minor release may change the API.

## What's in the package

| Import | What it is | Runs in |
| --- | --- | --- |
| `tueely` | `defineConfig`, `defineModule`, `definePreset`, `resolveSite`; opening hours, contact details, prices and search-engine helpers | Anywhere |
| `tueely/server` | `createTueelyHandler` (the whole Worker, with `robots.txt` and `sitemap.xml`), `getTueely(context)` for loaders, `getSiteData` and `getPageMeta` for layouts and pages, settings | Worker |
| `tueely/ui` | `SiteHeader`, `SiteFooter`, `Price`, `OpenStatus`, `HoursTable`, `ContactDetails`, `JsonLd` | Browser and Worker |
| `tueely/routes` | `tueelyRoutes(config)`: the enabled modules' pages, for `app/routes.ts` | Build |
| `tueely/vite` | `tueely()` Vite plugin | Build |
| `tueely/catalog` | The catalog module: items, categories, prices, sold-out, stock, barcodes | Anywhere |
| `tueely/catalog/server` | `listCatalog`, `listFeaturedItems`, tag filters and the menu's structured data, for a site's own pages | Worker |
| `tueely/presets` | `restaurant()`, `retail()`: words, URLs and defaults for a kind of business | Anywhere |
| `tueely/theme.css` | Design tokens every package page is styled with | CSS |
| `npx tueely` | `tueely migrations` copies module migrations into a site; more commands to come | Your machine |

Modules use generic names (catalog, not menu). Presets supply each kind of business's words and URLs, so the same module is a restaurant's Menu at `/menu` and a shop's Products at `/products`.

## A site, in short

```ts
// tueely.config.ts
import { defineConfig } from "tueely";
import { catalog } from "tueely/catalog";
import { restaurant } from "tueely/presets";

export default defineConfig({
  site: {
    name: "Example Café",
    url: "https://example.com",
    currency: "CAD",
    timezone: "America/Toronto",
    contact: { phone: "+1 416 555 0123", address: { street: "12 Example Street", city: "Toronto", region: "ON" } },
    hours: { mon: "closed", tue: "08:00-16:00", sat: "09:00-14:00" },
  },
  preset: restaurant(),
  modules: [catalog()],
});
```

```ts
// app/routes.ts
export default [index("routes/home.tsx"), ...tueelyRoutes(config)] satisfies RouteConfig;

// workers/app.ts
export default createTueelyHandler({ config, build: () => import("virtual:react-router/server-build") });
```

The full reference site, with every customisation point commented, is the demo client in Tueely's fleet.

## Working on the package

You need Node 24 or newer and pnpm 12 (`npm install -g pnpm@12`).

```bash
pnpm install
pnpm check                      # boundaries, build, typecheck, tests, and the package as npm would get it
pnpm new-module gift-cards      # a new module: src/modules/gift-cards, its migrations and its entry point
pnpm changeset                  # describe your change for the changelog (needed for any change to packages/)
```

| Folder | What's in it |
| --- | --- |
| `packages/tueely/src/core` | Config, modules, presets, wording. No React, no Node, no Cloudflare. |
| `packages/tueely/src/server` | The Worker handler, request context, D1, settings |
| `packages/tueely/src/ui` | Shared components |
| `packages/tueely/src/modules/<name>` | One folder per module: definition, queries, pages |
| `packages/tueely/src/presets` | Restaurant, retail |
| `packages/tueely/src/routes`, `vite`, `cli`, `node` | Build-time and command-line code |
| `packages/tueely/migrations/<module>` | Numbered SQL per module |
| `scripts/` | `check-boundaries`, `new-module`, `approve-staged` |
| `docs/` | [How it fits together](docs/ARCHITECTURE.md), [migrations and upgrades](docs/MIGRATIONS.md), [how releases work](docs/RELEASING.md) |

## Licence

[MPL-2.0](LICENSE). If you change a file of the package and distribute it, you share that file's source. Your own files (a site's config, pages, theme or a private module) can use any licence.

The Tueely name and logo aren't covered by the licence.
