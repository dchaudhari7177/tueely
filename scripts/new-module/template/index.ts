import { defineModule } from "../../core/index.js";

/** Options a site can pass in its config: `__CAMEL__({ ... })`. */
export interface __PASCAL__Options {
  // Each option is a public API: renaming or removing one is a breaking change.
}

/** __TITLE__. One sentence on what this adds to a site. */
export function __CAMEL__(options: __PASCAL__Options = {}) {
  return defineModule({
    name: "__NAME__",
    package: "tueely",
    // Other modules this one can't work without. core is always present.
    requires: [],
    // Modules this one adds extras to when a site has them (check with
    // site.has()). A module may only import modules listed here or in `requires`.
    enhances: [],
    options,
    // Owner-editable settings. Keys start with "__NAME__.".
    settings: {},
    // Generic wording. Presets rename it for each kind of business.
    vocabulary: {
      "__NAME__.title": "__TITLE__",
    },
    permissions: ["__NAME__.view", "__NAME__.edit"],
    // Pages: add a file under routes/ and list it here, e.g.
    // routes: [{ id: "__NAME__.index", path: "__NAME__", file: "dist/modules/__NAME__/routes/__NAME__-page.js" }],
    // nav: [{ route: "__NAME__.index", label: "__NAME__.title" }],
    migrations: "migrations/__NAME__",
  });
}
