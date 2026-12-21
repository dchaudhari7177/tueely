// Tags on items: vegetarian, spicy, gluten-free. Filtering and their words.
import type { Translate } from "../../core/index.js";
import type { CatalogCategory } from "./server.js";

/** What a tag looks like: lowercase letters and digits, words joined by hyphens. It goes in the page's address as ?tag=. */
export const TAG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Every tag used in the catalog, in alphabetical order. */
export function catalogTags(categories: readonly CatalogCategory[]): string[] {
  return [...new Set(categories.flatMap((category) => category.items.flatMap((item) => item.tags)))].sort();
}

/** Only the items with the tag, in the same categories. Categories left empty are dropped. */
export function filterCatalog(categories: readonly CatalogCategory[], tag: string): CatalogCategory[] {
  return categories
    .map((category) => ({ ...category, items: category.items.filter((item) => item.tags.includes(tag)) }))
    .filter((category) => category.items.length > 0);
}

/**
 * The words for a tag: "catalog.tag.<tag>" from the module, preset or site
 * wording, else the tag itself with a capital letter: "chef-special" gives
 * "Chef special".
 */
export function tagLabel(t: Translate, tag: string): string {
  const key = `catalog.tag.${tag}`;
  const words = t(key);
  if (words !== key) return words;
  const spaced = tag.replace(/-/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Tags as stored, '["vegetarian","spicy"]', checked. Anything unreadable is left out rather than breaking the page. */
export function parseTags(stored: string | null): string[] {
  if (!stored) return [];
  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((tag): tag is string => typeof tag === "string" && TAG.test(tag)))];
}
