// Module shape.
import { defineModule } from "../../core/index.js";

/** Options a site can pass in its config: `catalog({ ... })`. */
export interface CatalogOptions {
  /** Track stock counts per item (shops). Off for most restaurants. */
  readonly stock?: boolean;
  /** Store a barcode per item, for scanning at the till. */
  readonly barcodes?: boolean;
}

/**
 * Things a business sells: dishes, products or services, sorted into
 * categories, each with a price, a photo and a sold-out switch. A preset
 * decides what to call them (Menu, Products, Services).
 */
export function catalog(options: CatalogOptions = {}) {
  return defineModule({
    name: "catalog",
    package: "tueely",
    options,
    settings: {
      "catalog.showSoldOut": {
        default: true,
        description: "Show sold-out items, marked as sold out, instead of hiding them.",
      },
      "catalog.showPrices": {
        default: true,
        description: "Show prices on the public site.",
      },
    },
    vocabulary: {
      "catalog.title": "Catalog",
      "catalog.intro": "Everything we offer.",
      "catalog.item": "Item",
      "catalog.items": "Items",
      "catalog.category": "Category",
      "catalog.categories": "Categories",
      "catalog.other": "Other",
      "catalog.soldOut": "Sold out",
      "catalog.empty": "Nothing here yet. Check back soon.",
      "catalog.featured": "Featured",
    },
    permissions: ["catalog.view", "catalog.edit"],
    routes: [{ id: "catalog.index", path: "catalog", file: "dist/modules/catalog/routes/catalog-page.js" }],
    nav: [{ route: "catalog.index", label: "catalog.title" }],
    migrations: "migrations/catalog",
  });
}
