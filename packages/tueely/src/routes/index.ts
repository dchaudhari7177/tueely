// import { tueelyRoutes } from "tueely/routes"
// Build time only: used in a client's app/routes.ts.
import { resolve } from "node:path";
import { resolveSite, type SiteConfig } from "../core/index.js";
import { assertExists, packageRoot } from "../node/package-root.js";

/** The same shape as React Router's route() entries. */
export interface TueelyRouteEntry {
  readonly id: string;
  readonly path: string;
  readonly file: string;
}

/**
 * Every page the site's enabled modules add, ready to spread into
 * app/routes.ts:
 *
 *   export default [
 *     index("routes/home.tsx"),
 *     ...tueelyRoutes(config),
 *   ] satisfies RouteConfig;
 *
 * Paths come out renamed by the preset and site (catalog → menu).
 */
export function tueelyRoutes(config: SiteConfig, { root = process.cwd() }: { root?: string } = {}): TueelyRouteEntry[] {
  return resolveSite(config).routes.map((route) => ({
    id: route.id,
    path: route.resolvedPath,
    file: assertExists(
      resolve(packageRoot(route.module.package, root), route.file),
      `The page for route "${route.id}" isn't built. If tueely is linked to a local checkout, run pnpm build in it.`,
    ),
  }));
}
