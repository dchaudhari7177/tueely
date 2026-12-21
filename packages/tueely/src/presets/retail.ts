// Retail preset, with vocabulary and paths.
import { definePreset, type PresetDefinition } from "../core/index.js";

export function retail(): PresetDefinition {
  return definePreset({
    name: "retail",
    businessType: "Store",
    vocabulary: {
      "catalog.title": "Products",
      "catalog.intro": "What we stock, with today's prices.",
      "catalog.item": "Product",
      "catalog.items": "Products",
      "catalog.category": "Department",
      "catalog.categories": "Departments",
      "catalog.soldOut": "Out of stock",
      "catalog.featured": "Popular",
      "ordering.board.title": "Packing",
      "enquiries.title": "Quote requests",
    },
    paths: {
      "catalog.index": "products",
    },
    settings: {
      // Shoppers want to see what's coming back in stock.
      "catalog.showSoldOut": true,
    },
  });
}
