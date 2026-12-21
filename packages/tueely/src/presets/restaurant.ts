// Restaurant preset, with vocabulary and paths.
import { definePreset, type PresetDefinition } from "../core/index.js";

export function restaurant(): PresetDefinition {
  return definePreset({
    name: "restaurant",
    businessType: "Restaurant",
    vocabulary: {
      "catalog.title": "Menu",
      "catalog.intro": "Made fresh, every day.",
      "catalog.item": "Dish",
      "catalog.items": "Dishes",
      "catalog.category": "Section",
      "catalog.categories": "Sections",
      "catalog.soldOut": "Sold out today",
      "catalog.featured": "Favourites",
      "ordering.board.title": "Kitchen",
      "bookings.title": "Reservations",
      "bookings.resource": "Table",
      "enquiries.title": "Catering requests",
    },
    paths: {
      "catalog.index": "menu",
    },
  });
}
