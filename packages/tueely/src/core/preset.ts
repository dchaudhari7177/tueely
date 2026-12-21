// Preset definition.
import type { Vocabulary } from "./vocabulary.js";

/** A preset fits the package to one kind of business. E.g. restaurant, retail etc. Sets wording, paths and default setting values. Cannot add modules or code. Site config still lists modules. */
export interface PresetDefinition {
  readonly name: string;
  readonly vocabulary?: Vocabulary;
  /** URL paths for module routes, by route id. E.g. { "catalog.index": "menu" }. */
  readonly paths?: Readonly<Record<string, string>>;
  /** Default values for module settings. E.g. { "catalog.showSoldOut": false }. */
  readonly settings?: Readonly<Record<string, unknown>>;
  /** What search engines are told the business is: a schema.org type, e.g. "Restaurant". A site can set its own in site.businessType. */
  readonly businessType?: string;
}

export function definePreset(definition: PresetDefinition): PresetDefinition {
  return Object.freeze(definition);
}
