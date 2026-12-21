// Module contract.
import type { Vocabulary } from "./vocabulary.js";

export interface SettingDefinition<T = unknown> {
  /** The default value for the setting. */
  readonly default: T;
  /** A description of what the setting does. */
  readonly description?: string;
}

/** Page added to site. */
export interface ModuleRoute {
  /** Unique. Start with module name. E.g. "catalog.index". */
  readonly id: string;
  /** URL path unless renamed by preset/site. E.g. "menu" from "catalog.index". */
  readonly path: string;
  /** Route module. Relative to module package root. E.g. "dist/modules/catalog/routes/catalog-page.js". */
  readonly file: string;
}

/** Link added to site's main navigation. */
export interface ModuleNavLink {
  /** ID for one of module's routes. */
  readonly route: string;
  /** Wording key for link text. E.g. "catalog.title". */
  readonly label: string;
}

/** Module exports through a function. E.g. `catalog()`.  */
export interface ModuleDefinition<Options = unknown> {
  /** Short, lowercase and unique. E.g. "catalog". Also prefix of its tables, settings and permissions. */
  readonly name: string;
  /** Module files live in "tueely" for built-in, package name for add-on, path for client-only relative to their folder */
  readonly package: string;
  /** Modules that must also be enabled. `core` is always present and never listed. */
  readonly requires?: readonly string[];
  /** Modules this one adds extras to when present. Checked with `site.has()`. */
  readonly enhances?: readonly string[];
  /** Options the site passed in its config. E.g. `catalog({ stock: true })`. */
  readonly options?: Options;
  /** Settings the owner can change. Namespaced with the module name. E.g. "catalog.showSoldOut". */
  readonly settings?: Readonly<Record<string, SettingDefinition>>;
  /** Default wording, in generic terms. Presets and sites rename. */
  readonly vocabulary?: Vocabulary;
  /** Permission keys staff roles can be given. E.g. "catalog.edit". */
  readonly permissions?: readonly string[];
  /** Pages the module adds. */
  readonly routes?: readonly ModuleRoute[];
  /** Links the module adds to the main navigation. */
  readonly nav?: readonly ModuleNavLink[];
  /** Folder of numbered SQL migrations relative to module's package root. E.g. "migrations/catalog". */
  readonly migrations?: string;
}

const MODULE_NAME = /^[a-z][a-z0-9-]*$/;

export function defineModule<const Options>(definition: ModuleDefinition<Options>): ModuleDefinition<Options> {
  const { name } = definition;
  if (!MODULE_NAME.test(name)) {
    throw new Error(`Module name "${name}" must be lowercase letters, digits and hyphens, starting with a letter.`);
  }
  if (name === "core") {
    throw new Error(`"core" is reserved: every site runs it.`);
  }
  const namespaced: Array<[string, Iterable<string>]> = [
    ["Setting", Object.keys(definition.settings ?? {})],
    ["Permission", definition.permissions ?? []],
    ["Route id", (definition.routes ?? []).map((route) => route.id)],
  ];
  for (const [kind, keys] of namespaced) {
    for (const key of keys) {
      if (!key.startsWith(`${name}.`)) {
        throw new Error(`${kind} "${key}" in module "${name}" must start with "${name}.".`);
      }
    }
  }
  const routeIds = new Set((definition.routes ?? []).map((route) => route.id));
  for (const link of definition.nav ?? []) {
    if (!routeIds.has(link.route)) {
      throw new Error(`Nav link in module "${name}" points to route "${link.route}", which the module doesn't define.`);
    }
  }
  return Object.freeze(definition);
}

/** The prefix a module's tables must use. E.g. "gift-cards" gives "gift_cards_". */
export function tablePrefix(moduleName: string): string {
  return `${moduleName.replaceAll("-", "_")}_`;
}
