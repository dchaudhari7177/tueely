/**
 * What search engines and link previews read. Everything comes from the
 * site config (name, description, image, contact, hours), so a site gets
 * all of it by filling in its config:
 *
 *   - meta tags for a page: title, description, canonical address, and the
 *     Open Graph tags WhatsApp, Instagram, Facebook and others use to draw
 *     a preview when a link is shared;
 *   - structured data: the business as schema.org sees it, for Google;
 *   - sitemap.xml and robots.txt, which the Worker serves.
 */
import type { ResolvedSite } from "./config.js";
import { WEEKDAYS, type TimeRange } from "./hours.js";

/** One tag for React Router's meta export: { title }, { name, content }, { property, content } or { tagName: "link", ... }. */
export type MetaTag = Readonly<Record<string, string>>;

/** A schema.org object, written into the page as JSON-LD. */
export type StructuredData = Readonly<Record<string, unknown>>;

export interface PageMetaInput {
  /** The page's own title, "Menu". Becomes "Menu · Business name". Leave out on the home page. */
  readonly title?: string;
  /** Default: the site's description, then its tagline. */
  readonly description?: string;
  /** The page's path, "/menu". */
  readonly path: string;
  /** Default: the site's image. */
  readonly image?: string;
}

/**
 * The address the site is reached at, "https://demo.tuee.ly": site.url from
 * the config, otherwise the address the request came in on. Empty when
 * neither is known, and every link stays relative.
 */
export function siteOrigin(site: ResolvedSite, requestUrl?: string): string {
  if (site.site.url) return new URL(site.site.url).origin;
  return requestUrl ? new URL(requestUrl).origin : "";
}

/** A path made absolute on the origin; a full URL is left as it is. */
export function absoluteUrl(origin: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${origin}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

/** The meta tags for one page, for its `meta` export. */
export function pageMetaTags(site: ResolvedSite, origin: string, page: PageMetaInput): MetaTag[] {
  const name = site.site.name;
  const title = page.title ? `${page.title} · ${name}` : name;
  const description = page.description ?? site.site.description ?? site.site.tagline;
  const url = absoluteUrl(origin, page.path);
  const imagePath = page.image ?? site.site.image;
  const image = imagePath ? absoluteUrl(origin, imagePath) : undefined;
  // Previews need full addresses: without an origin, leave out what would be relative.
  const isAbsolute = (value: string | undefined): value is string => !!value && /^https?:\/\//i.test(value);

  const tags: Array<MetaTag | false | undefined> = [
    { title },
    description ? { name: "description", content: description } : undefined,
    isAbsolute(url) ? { tagName: "link", rel: "canonical", href: url } : undefined,
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: name },
    { property: "og:title", content: page.title ?? name },
    description ? { property: "og:description", content: description } : undefined,
    isAbsolute(url) ? { property: "og:url", content: url } : undefined,
    isAbsolute(image) ? { property: "og:image", content: image } : undefined,
    { property: "og:locale", content: site.site.locale.replace("-", "_") },
    { name: "twitter:card", content: isAbsolute(image) ? "summary_large_image" : "summary" },
  ];
  return tags.filter((tag): tag is MetaTag => !!tag);
}

/**
 * The business as schema.org describes it, for Google: name, address,
 * phone, opening hours. The type comes from the preset ("Restaurant",
 * "Store"), or site.businessType in the config.
 */
export function businessStructuredData(site: ResolvedSite, origin: string): StructuredData {
  const { name, description, tagline, logo, image } = site.site;
  const contact = site.site.contact;
  const address = contact?.address;
  const hours = site.openingHours;
  return compact({
    "@context": "https://schema.org",
    "@type": site.businessType,
    name,
    description: description ?? tagline,
    url: origin ? `${origin}/` : undefined,
    logo: logo ? absoluteUrl(origin, logo) : undefined,
    image: image ? absoluteUrl(origin, image) : undefined,
    telephone: contact?.phone,
    email: contact?.email,
    address: address
      ? compact({
          "@type": "PostalAddress",
          streetAddress: address.street,
          addressLocality: address.city,
          addressRegion: address.region,
          postalCode: address.postalCode,
          addressCountry: address.country,
        })
      : undefined,
    openingHoursSpecification: hours
      ? WEEKDAYS.flatMap((day) =>
          hours[day].map((range) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: SCHEMA_DAYS[day],
            opens: schemaTime(range.opens),
            closes: schemaClosing(range),
          })),
        )
      : undefined,
  });
}

/** sitemap.xml for the paths, on the origin. */
export function sitemapXml(origin: string, paths: readonly string[]): string {
  const urls = paths.map((path) => `  <url><loc>${escapeXml(absoluteUrl(origin, path))}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** robots.txt that lets every crawler in and points to the sitemap. */
export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl(origin, "/sitemap.xml")}\n`;
}

const SCHEMA_DAYS = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" } as const;

function schemaTime(minutes: number): string {
  const inDay = minutes % (24 * 60);
  return `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`;
}

/** Closing at midnight is written 23:59, as Google asks; past midnight, the time on the next day ("01:00"). */
function schemaClosing(range: TimeRange): string {
  return range.closes === 24 * 60 ? "23:59" : schemaTime(range.closes);
}

function compact(object: Record<string, unknown>): StructuredData {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== ""));
}

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
