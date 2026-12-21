# tueely

The package behind Tueely sites: config, modules, pages and admin for small-business websites on Cloudflare Workers, React Router and D1.

```bash
pnpm add tueely
```

| Import | What it is |
| --- | --- |
| `tueely` | `defineConfig`, `defineModule`, `definePreset`, `resolveSite` |
| `tueely/server` | `createTueelyHandler`, `getTueely`, `getSiteData` |
| `tueely/ui` | `SiteHeader`, `SiteFooter`, `Price` |
| `tueely/routes` | `tueelyRoutes(config)` for `app/routes.ts` |
| `tueely/vite` | `tueely()` Vite plugin |
| `tueely/catalog`, `tueely/catalog/server` | The catalog module and its queries |
| `tueely/presets` | `restaurant()`, `retail()` presets |
| `tueely/theme.css` | Design tokens |
| `npx tueely migrations` | Copy module migrations into a site |

Needs React 19.2.7+, React Router 8.5+ and Vite 8. Runs on Cloudflare Workers with D1.

Pre-release: anything may change in any 0.x minor version. Source, docs and issues: https://github.com/tueely/tueely

Licence: [MPL-2.0](./LICENSE).
