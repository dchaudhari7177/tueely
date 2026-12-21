// core's public API. Import core only through this file.
export { defineConfig, resolveSite } from "./config.js";
export type { NavLink, ResolvedRoute, ResolvedSite, ResolvedSiteInfo, SiteConfig, SiteInfo } from "./config.js";
export { defineModule, tablePrefix } from "./module.js";
export type { ModuleDefinition, ModuleNavLink, ModuleRoute, SettingDefinition } from "./module.js";
export { definePreset } from "./preset.js";
export type { PresetDefinition } from "./preset.js";
export { createTranslator, mergeVocabulary } from "./vocabulary.js";
export type { Translate, Vocabulary } from "./vocabulary.js";
