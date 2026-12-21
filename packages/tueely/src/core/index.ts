// core's public API. Import core only through this file.
export { defineConfig, resolveSite } from "./config.js";
export type { NavLink, ResolvedRoute, ResolvedSite, ResolvedSiteInfo, SiteConfig, SiteInfo } from "./config.js";
export { describeContact, formatAddress, mapSearchUrl, phoneHref } from "./contact.js";
export type { Address, ContactInfo, ContactView } from "./contact.js";
export { describeHours, formatTime, openStateAt, parseOpeningHours, weekdayName, WEEKDAYS } from "./hours.js";
export type { DayView, HoursStatus, HoursView, OpeningHours, OpenState, TimeRange, Weekday, WeeklyHours } from "./hours.js";
export { currencyDigits, minorToDecimal } from "./money.js";
export { defineModule, tablePrefix } from "./module.js";
export type { ModuleDefinition, ModuleNavLink, ModuleRoute, SettingDefinition } from "./module.js";
export { definePreset } from "./preset.js";
export type { PresetDefinition } from "./preset.js";
export { absoluteUrl, businessStructuredData, pageMetaTags, robotsTxt, siteOrigin, sitemapXml } from "./seo.js";
export type { MetaTag, PageMetaInput, StructuredData } from "./seo.js";
export { createTranslator, mergeVocabulary } from "./vocabulary.js";
export type { Translate, Vocabulary } from "./vocabulary.js";
