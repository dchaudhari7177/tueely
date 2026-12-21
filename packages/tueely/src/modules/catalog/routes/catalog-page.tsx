// Catalog page, with loader and meta. Its data comes only from tueely/catalog/server,
// so a client's own version of this page can get the same data the same way.
import type { ReactNode } from "react";
import { Link, useLoaderData, type LoaderFunctionArgs, type MetaFunction } from "react-router";
import { siteOrigin } from "../../../core/index.js";
import { getPageMeta, getTueely } from "../../../server/index.js";
import { JsonLd, Price } from "../../../ui/index.js";
import { catalogStructuredData, catalogTags, filterCatalog, listCatalog, tagLabel } from "../server.js";

export async function loader({ context, request }: LoaderFunctionArgs) {
  const { db, site, settings } = getTueely(context);
  const [showSoldOut, showPrices, sectionNav] = await Promise.all([
    settings.get<boolean>("catalog.showSoldOut"),
    settings.get<boolean>("catalog.showPrices"),
    settings.get<boolean>("catalog.sectionNav"),
  ]);
  const categories = await listCatalog(db, { includeSoldOut: showSoldOut ?? true });

  // ?tag=vegetarian shows only items with that tag. An unknown tag shows everything.
  const url = new URL(request.url);
  const tags = catalogTags(categories);
  const requested = url.searchParams.get("tag");
  const tag = requested !== null && tags.includes(requested) ? requested : null;

  return {
    meta: getPageMeta(context, request, { title: site.t("catalog.title") }),
    structuredData: catalogStructuredData(site, siteOrigin(site, url.href), categories, {
      path: url.pathname,
      showPrices: showPrices ?? true,
    }),
    locale: site.site.locale,
    currency: site.site.currency,
    showPrices: showPrices ?? true,
    sectionNav: sectionNav ?? false,
    words: {
      title: site.t("catalog.title"),
      intro: site.t("catalog.intro"),
      other: site.t("catalog.other"),
      soldOut: site.t("catalog.soldOut"),
      empty: site.t("catalog.empty"),
      all: site.t("catalog.all"),
      filter: site.t("catalog.filter"),
      tags: site.t("catalog.tags"),
      categories: site.t("catalog.categories"),
    },
    tags: tags.map((value) => ({ value, label: tagLabel(site.t, value) })),
    tag,
    categories: tag ? filterCatalog(categories, tag) : categories,
  };
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => loaderData?.meta ?? [];

export default function CatalogPage() {
  const { words, categories, tags, tag, sectionNav, showPrices, currency, locale, structuredData } = useLoaderData<typeof loader>();
  const tagWords = new Map(tags.map((entry) => [entry.value, entry.label]));
  // Section ids follow the order on the page, so they're unique whatever the categories are called.
  const sectionId = (index: number) => `section-${index + 1}`;

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <JsonLd data={structuredData} />
      <header className="max-w-2xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">{words.title}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{words.intro}</p>
      </header>

      {tags.length > 0 ? (
        <nav aria-label={words.filter} className="mt-8">
          <ul className="flex flex-wrap gap-2">
            <li>
              <TagLink tag={null} active={tag === null}>
                {words.all}
              </TagLink>
            </li>
            {tags.map((entry) => (
              <li key={entry.value}>
                <TagLink tag={entry.value} active={tag === entry.value}>
                  {entry.label}
                </TagLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {sectionNav && categories.length > 1 ? (
        <nav
          aria-label={words.categories}
          className="sticky top-0 z-10 -mx-6 mt-8 border-b border-border bg-background/95 px-6 backdrop-blur"
        >
          <ul className="flex gap-6 overflow-x-auto py-3 text-sm font-medium">
            {categories.map((category, index) => (
              <li key={category.id ?? "other"} className="shrink-0">
                <a href={`#${sectionId(index)}`} className="text-muted-foreground transition-colors hover:text-primary">
                  {category.name ?? words.other}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {categories.length === 0 ? <p className="mt-12 text-muted-foreground">{words.empty}</p> : null}

      {categories.map((category, index) => (
        <section
          key={category.id ?? "other"}
          id={sectionId(index)}
          className="mt-14 scroll-mt-20"
          aria-labelledby={`${sectionId(index)}-title`}
        >
          <h2 id={`${sectionId(index)}-title`} className="font-display text-2xl font-semibold text-foreground">
            {category.name ?? words.other}
          </h2>
          {category.description ? <p className="mt-1 text-muted-foreground">{category.description}</p> : null}

          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {category.items.map((item) => (
              <li key={item.id} className="flex flex-col overflow-hidden rounded-card border border-border bg-card">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                ) : null}
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className={`font-medium ${item.isSoldOut ? "text-muted-foreground line-through" : "text-foreground"}`}>
                      {item.name}
                    </h3>
                    {showPrices ? (
                      <Price minor={item.priceMinor} currency={currency} locale={locale} className="shrink-0 text-foreground" />
                    ) : null}
                  </div>
                  {item.description ? <p className="text-sm text-muted-foreground">{item.description}</p> : null}
                  {item.tags.length > 0 ? (
                    <ul aria-label={words.tags} className="flex flex-wrap gap-1.5">
                      {item.tags.map((value) => (
                        <li key={value} className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
                          {tagWords.get(value) ?? value}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {item.isSoldOut ? (
                    <p className="mt-auto w-fit rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                      {words.soldOut}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

/** A filter link. It keeps the page where it is, so picking a tag doesn't jump back to the top. */
function TagLink({ tag, active, children }: { tag: string | null; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={{ search: tag ? `?tag=${encodeURIComponent(tag)}` : "" }}
      preventScrollReset
      aria-current={active ? "page" : undefined}
      className={`inline-block rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary"
      }`}
    >
      {children}
    </Link>
  );
}
