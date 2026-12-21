// import { listCatalog, listFeaturedItems } from "tueely/catalog/server"
// Server only: use in loaders, the package's or a client page's.
import type { Database } from "../../server/index.js";
import { parseTags } from "./tags.js";

export { catalogStructuredData } from "./structured-data.js";
export type { CatalogStructuredDataOptions } from "./structured-data.js";
export { catalogTags, filterCatalog, tagLabel } from "./tags.js";

export interface CatalogItem {
  readonly id: string;
  readonly categoryId: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly priceMinor: number;
  readonly imageUrl: string | null;
  readonly isFeatured: boolean;
  readonly isSoldOut: boolean;
  /** Lowercase words such as "vegetarian" or "gluten-free". Empty when the item has none. */
  readonly tags: readonly string[];
}

export interface CatalogCategory {
  /** null for the group of items that have no category. */
  readonly id: string | null;
  readonly name: string | null;
  readonly description: string | null;
  readonly items: readonly CatalogItem[];
}

interface ItemRow {
  id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price_minor: number;
  image_url: string | null;
  is_featured: number;
  is_sold_out: number;
  tags: string | null;
}

// i.tags needs catalog migration 0002.
const ITEM_COLUMNS =
  "i.id, i.category_id, i.name, i.description, i.price_minor, i.image_url, i.is_featured, i.is_sold_out, i.tags";

// Visible items whose category is visible too. Hiding a category hides its
// items; an item with no category (c.id IS NULL) still shows.
const VISIBLE_ITEMS =
  "FROM catalog_items i LEFT JOIN catalog_categories c ON c.id = i.category_id " +
  "WHERE i.is_visible = 1 AND (c.id IS NULL OR c.is_visible = 1)";

function toItem(row: ItemRow): CatalogItem {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    priceMinor: row.price_minor,
    imageUrl: row.image_url,
    isFeatured: row.is_featured === 1,
    isSoldOut: row.is_sold_out === 1,
    tags: parseTags(row.tags),
  };
}

/**
 * Visible categories in order, each with its visible items. Items without a
 * category come last. A hidden category hides its items too.
 */
export async function listCatalog(
  db: Database,
  { includeSoldOut = true }: { includeSoldOut?: boolean } = {},
): Promise<CatalogCategory[]> {
  const [categories, items] = await Promise.all([
    db
      .prepare("SELECT id, name, description FROM catalog_categories WHERE is_visible = 1 ORDER BY position, name")
      .all<{ id: string; name: string; description: string | null }>(),
    db
      .prepare(
        `SELECT ${ITEM_COLUMNS} ${VISIBLE_ITEMS}` +
          (includeSoldOut ? "" : " AND i.is_sold_out = 0") +
          " ORDER BY i.position, i.name",
      )
      .all<ItemRow>(),
  ]);

  const byCategory = new Map<string | null, CatalogItem[]>();
  for (const row of items.results) {
    const item = toItem(row);
    const list = byCategory.get(item.categoryId) ?? [];
    list.push(item);
    byCategory.set(item.categoryId, list);
  }

  const grouped: CatalogCategory[] = categories.results
    .filter((category) => byCategory.has(category.id))
    .map((category) => ({ ...category, items: byCategory.get(category.id) ?? [] }));

  const knownIds = new Set(categories.results.map((category) => category.id));
  const loose = [...byCategory.entries()]
    .filter(([id]) => id === null || !knownIds.has(id))
    .flatMap(([, list]) => list);
  if (loose.length > 0) grouped.push({ id: null, name: null, description: null, items: loose });

  return grouped;
}

/** Items marked as featured, for a home page. */
export async function listFeaturedItems(db: Database, { limit = 6 }: { limit?: number } = {}): Promise<CatalogItem[]> {
  const { results } = await db
    .prepare(
      `SELECT ${ITEM_COLUMNS} ${VISIBLE_ITEMS} AND i.is_featured = 1 ORDER BY i.position, i.name LIMIT ?1`,
    )
    .bind(limit)
    .all<ItemRow>();
  return results.map(toItem);
}
