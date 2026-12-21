// Client's tueely.config.ts export. resolveSite(config) turns it into a ResolvedSite.
import type { ContactInfo } from "./contact.js";
import { parseOpeningHours, type OpeningHours, type WeeklyHours } from "./hours.js";
import type { ModuleDefinition, ModuleRoute } from "./module.js";
import type { PresetDefinition } from "./preset.js";
import { createTranslator, mergeVocabulary, type Translate, type Vocabulary } from "./vocabulary.js";

export interface SiteInfo {
  /** The business name, shown in the header and page titles. */
  readonly name: string;
  readonly tagline?: string;
  /** One or two sentences about the business, for search results and link previews. */
  readonly description?: string;
  /** Path or URL of the logo, e.g. "/logo.svg" (files in the client's public/ folder). */
  readonly logo?: string;
  /** Picture shown when a link to the site is shared, e.g. "/og.jpg". 1200 × 630 pixels suits every app. */
  readonly image?: string;
  /** The address the site is served at, e.g. "https://example.com". Links in the sitemap and in link previews use it. */
  readonly url?: string;
  /** BCP 47 locale, e.g. "en-CA". */
  readonly locale?: string;
  /** ISO 4217 code, e.g. "CAD". */
  readonly currency?: string;
  /** IANA zone, e.g. "America/Toronto". Opening hours are in this zone. */
  readonly timezone?: string;
  /** Address, phone and email. */
  readonly contact?: ContactInfo;
  /** Opening hours, e.g. { tue: "11:30-14:30, 17:00-22:00", mon: "closed" }. A day left out is closed. */
  readonly hours?: OpeningHours;
  /** What search engines are told the business is: a schema.org type such as "Restaurant" or "Bakery". Default: the preset's, else "LocalBusiness". */
  readonly businessType?: string;
}

export interface NavLink {
  readonly href: string;
  readonly label: string;
}

/** What a client's `tueely.config.ts` exports. */
export interface SiteConfig {
  readonly site: SiteInfo;
  readonly preset?: PresetDefinition;
  readonly modules: readonly ModuleDefinition[];
  /** The site's own wording, which wins over the preset and module defaults. */
  readonly vocabulary?: Vocabulary;
  /** The site's own URL paths for module routes, which win over the preset's. */
  readonly paths?: Readonly<Record<string, string>>;
  /** The site's own defaults for settings, which win over the preset's. */
  readonly settings?: Readonly<Record<string, unknown>>;
  /** Replaces modules' built navigation. Receives default links so a site can reorder/drop/add to them. */
  readonly nav?: (defaults: readonly NavLink[]) => readonly NavLink[];
  /** Replaces the paths listed in /sitemap.xml. Receives the home page and every module page so a site can add its own pages. */
  readonly sitemap?: (defaults: readonly string[]) => readonly string[];
}

export function defineConfig(config: SiteConfig): SiteConfig {
  return config;
}

export interface ResolvedRoute extends ModuleRoute {
  /** The module the route belongs to. */
  readonly module: ModuleDefinition;
  /** The final path, after preset and site renames, without a leading slash. */
  readonly resolvedPath: string;
}

export type ResolvedSiteInfo = Required<Pick<SiteInfo, "name" | "locale" | "currency" | "timezone">> & SiteInfo;

export interface ResolvedSite {
  readonly site: ResolvedSiteInfo;
  /** Enabled modules, sorted so each comes after the modules it requires. */
  readonly modules: readonly ModuleDefinition[];
  /** Every page the enabled modules add, with final paths. */
  readonly routes: readonly ResolvedRoute[];
  /** The main navigation: module links, after the site's `nav` function. */
  readonly nav: readonly NavLink[];
  /** The schema.org type of the business: the site's, else the preset's, else "LocalBusiness". */
  readonly businessType: string;
  /** The site's opening hours, checked and parsed. null when the config has none. */
  readonly openingHours: WeeklyHours | null;
  /** The paths /sitemap.xml lists, after the site's `sitemap` function. */
  readonly sitemapPaths: readonly string[];
  /** Whether a module is enabled. `core` always is. */
  has(moduleName: string): boolean;
  /** Wording for a key, after module, preset and site layers. */
  readonly t: Translate;
  /** The URL of a module route, e.g. href("catalog.index") gives "/menu". */
  href(routeId: string): string;
  /** The default value of a setting, before any change the owner made in the admin. */
  settingDefault<T = unknown>(key: string): T | undefined;
}

/** Checks a site config and works out everything the package needs from it. */
export function resolveSite(config: SiteConfig): ResolvedSite {
  const byName = new Map<string, ModuleDefinition>();
  for (const mod of config.modules) {
    if (byName.has(mod.name)) {
      throw new Error(`Module "${mod.name}" is listed twice in the site config.`);
    }
    byName.set(mod.name, mod);
  }

  for (const mod of byName.values()) {
    for (const required of mod.requires ?? []) {
      if (required === "core") continue;
      if (!byName.has(required)) {
        throw new Error(`Module "${mod.name}" requires "${required}". Add ${required}() to the modules in the site config.`);
      }
    }
  }

  const modules = sortByRequires(byName);

  const settingDefaults: Record<string, unknown> = {};
  for (const mod of modules) {
    for (const [key, definition] of Object.entries(mod.settings ?? {})) {
      settingDefaults[key] = definition.default;
    }
  }
  Object.assign(settingDefaults, config.preset?.settings, config.settings);

  const t = createTranslator(
    mergeVocabulary(CORE_VOCABULARY, ...modules.map((mod) => mod.vocabulary), config.preset?.vocabulary, config.vocabulary),
  );

  const paths: Record<string, string> = { ...config.preset?.paths, ...config.paths };
  const routes: ResolvedRoute[] = [];
  const byPath = new Map<string, string>();
  for (const mod of modules) {
    for (const route of mod.routes ?? []) {
      const resolvedPath = trimSlashes(paths[route.id] ?? route.path);
      const clash = byPath.get(resolvedPath);
      if (clash) {
        throw new Error(`Routes "${clash}" and "${route.id}" both use the path "/${resolvedPath}". Rename one in the site config's paths.`);
      }
      byPath.set(resolvedPath, route.id);
      routes.push({ ...route, module: mod, resolvedPath });
    }
  }
  const routeById = new Map(routes.map((route) => [route.id, route]));

  const href = (routeId: string) => {
    const route = routeById.get(routeId);
    if (!route) throw new Error(`No enabled module has a route "${routeId}".`);
    return `/${route.resolvedPath}`;
  };

  const defaultNav: NavLink[] = modules.flatMap((mod) =>
    (mod.nav ?? []).map((link) => ({ href: href(link.route), label: t(link.label) })),
  );

  const site = { locale: "en-CA", currency: "CAD", timezone: "America/Toronto", ...config.site };
  checkSiteInfo(site);

  const defaultSitemap = ["/", ...routes.filter((route) => !/[:*]/.test(route.resolvedPath)).map((route) => `/${route.resolvedPath}`)];
  const sitemapPaths = [...new Set(config.sitemap ? config.sitemap(defaultSitemap) : defaultSitemap)];
  for (const path of sitemapPaths) {
    if (!path.startsWith("/")) throw new Error(`Sitemap paths start with "/", like "/visit", not "${path}".`);
  }

  return Object.freeze({
    site,
    modules,
    routes,
    nav: config.nav ? config.nav(defaultNav) : defaultNav,
    businessType: site.businessType ?? config.preset?.businessType ?? "LocalBusiness",
    openingHours: site.hours ? parseOpeningHours(site.hours) : null,
    sitemapPaths,
    has: (name: string) => name === "core" || byName.has(name),
    t,
    href,
    settingDefault: <T>(key: string) => settingDefaults[key] as T | undefined,
  });
}

// core's own wording, the first layer: modules, the preset and the site can
// change any of it with the same keys. {time} and {day} are filled in.
const CORE_VOCABULARY: Vocabulary = {
  "core.hours": "Opening hours",
  "core.openNow": "Open now",
  "core.closedNow": "Closed now",
  "core.until": "until {time}",
  "core.opensToday": "opens today at {time}",
  "core.opensTomorrow": "opens tomorrow at {time}",
  "core.opensOn": "opens {day} at {time}",
  "core.closed": "Closed",
  "core.openAllDay": "Open 24 hours",
  "core.contact": "Contact",
  "core.address": "Address",
  "core.phone": "Phone",
  "core.email": "Email",
  "core.directions": "Get directions",
};

// Mistakes here would otherwise show up as wrong hours or broken links on
// the live site. tueelyRoutes(config) resolves the config during the build,
// so they stop the build instead.
function checkSiteInfo(site: ResolvedSiteInfo): void {
  try {
    new Intl.DateTimeFormat("en", { timeZone: site.timezone });
  } catch {
    throw new Error(`site.timezone must be an IANA time zone such as "America/Toronto", not "${site.timezone}".`);
  }
  if (site.url !== undefined && !isWebAddress(site.url)) {
    throw new Error(`site.url must be the full address the site is served at, like "https://example.com", not "${site.url}".`);
  }
  if (site.businessType !== undefined && !/^[A-Z][A-Za-z]+$/.test(site.businessType)) {
    throw new Error(`site.businessType must be a schema.org type such as "Restaurant", "Bakery" or "Store", not "${site.businessType}".`);
  }
}

function isWebAddress(text: string): boolean {
  try {
    const { protocol, hostname } = new URL(text);
    return (protocol === "https:" || protocol === "http:") && hostname !== "";
  } catch {
    return false;
  }
}

function trimSlashes(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}

function sortByRequires(byName: ReadonlyMap<string, ModuleDefinition>): ModuleDefinition[] {
  const sorted: ModuleDefinition[] = [];
  const state = new Map<string, "visiting" | "done">();

  const visit = (mod: ModuleDefinition, path: readonly string[]) => {
    const seen = state.get(mod.name);
    if (seen === "done") return;
    if (seen === "visiting") {
      throw new Error(`Modules require each other in a loop: ${[...path, mod.name].join(" → ")}.`);
    }
    state.set(mod.name, "visiting");
    for (const required of mod.requires ?? []) {
      const dependency = byName.get(required);
      if (dependency) visit(dependency, [...path, mod.name]);
    }
    state.set(mod.name, "done");
    sorted.push(mod);
  };

  for (const mod of byName.values()) visit(mod, []);
  return sorted;
}
