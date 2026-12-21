// Catalog page, with loader and meta.
import { useLoaderData, type LoaderFunctionArgs, type MetaFunction } from "react-router";
import { getTueely } from "../../../server/index.js";
import { Price } from "../../../ui/index.js";
import { listCatalog } from "../server.js";

export async function loader({ context }: LoaderFunctionArgs) {
  const { db, site, settings } = getTueely(context);
  const [showSoldOut, showPrices] = await Promise.all([
    settings.get<boolean>("catalog.showSoldOut"),
    settings.get<boolean>("catalog.showPrices"),
  ]);
  const categories = await listCatalog(db, { includeSoldOut: showSoldOut ?? true });
  return {
    siteName: site.site.name,
    locale: site.site.locale,
    currency: site.site.currency,
    showPrices: showPrices ?? true,
    words: {
      title: site.t("catalog.title"),
      intro: site.t("catalog.intro"),
      other: site.t("catalog.other"),
      soldOut: site.t("catalog.soldOut"),
      empty: site.t("catalog.empty"),
    },
    categories,
  };
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  loaderData ? [{ title: `${loaderData.words.title} · ${loaderData.siteName}` }] : [];

export default function CatalogPage() {
  const { words, categories, showPrices, currency, locale } = useLoaderData<typeof loader>();

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <header className="max-w-2xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">{words.title}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{words.intro}</p>
      </header>

      {categories.length === 0 ? <p className="mt-12 text-muted-foreground">{words.empty}</p> : null}

      {categories.map((category) => (
        <section key={category.id ?? "other"} className="mt-14" aria-labelledby={`category-${category.id ?? "other"}`}>
          <h2 id={`category-${category.id ?? "other"}`} className="font-display text-2xl font-semibold text-foreground">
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
