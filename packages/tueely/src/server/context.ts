// Tueely's server context, for loaders and actions. Use getTueely(context) to access it.
import { createContext, type RouterContextProvider } from "react-router";
import type { ResolvedSite } from "../core/index.js";
import type { Database } from "./database.js";
import type { Settings } from "./settings.js";

/** What every loader and action can reach through `getTueely(context)`. */
export interface TueelyServerContext {
  /** The resolved site config: modules, wording, paths, navigation. */
  readonly site: ResolvedSite;
  /** This client's D1 database. */
  readonly db: Database;
  /** Owner-editable settings, with defaults. */
  readonly settings: Settings;
  /** Every binding and secret from wrangler.jsonc and `wrangler secret put`. */
  readonly env: Readonly<Record<string, unknown>>;
  /** For work that may finish after the response: `waitUntil(promise)`. */
  readonly waitUntil: (promise: Promise<unknown>) => void;
}

export const tueelyContext = createContext<TueelyServerContext>();

/**
 * Use in any loader or action, package's or client's own:
 *
 *   export async function loader({ context }: Route.LoaderArgs) {
 *     const { db, site, settings } = getTueely(context);
 *   }
 */
export function getTueely(context: Readonly<RouterContextProvider>): TueelyServerContext {
  try {
    return context.get(tueelyContext);
  } catch {
    throw new Error(
      "Tueely isn't set up for this request. workers/app.ts must export createTueelyHandler(...) from tueely/server.",
    );
  }
}

/**
 * What client's root layout needs to draw the header and footer, send to browser. Use as root loader:
 *
 *   export function loader({ context }: Route.LoaderArgs) {
 *     return getSiteData(context);
 *   }
 */
export function getSiteData(context: Readonly<RouterContextProvider>) {
  const { site } = getTueely(context);
  return { site: site.site, nav: site.nav };
}

export type SiteData = ReturnType<typeof getSiteData>;
