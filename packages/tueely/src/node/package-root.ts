// Build-time and command-line helpers. Never imported by the Worker or browser.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The root of the installed tueely package (holds package.json, dist/, migrations/). */
export const PACKAGE_ROOT = fileURLToPath(new URL("../../", import.meta.url));

/**
 * Where a module's files live, from its `package` field: "tueely" for
 * built-in modules, a package name for add-ons, or "./path" for a
 * client-only module inside the client folder.
 */
export function packageRoot(pkg: string, clientRoot: string): string {
  if (pkg === "tueely") return PACKAGE_ROOT;
  if (pkg.startsWith(".")) return resolve(clientRoot, pkg);
  const require = createRequire(join(clientRoot, "package.json"));
  return dirname(require.resolve(`${pkg}/package.json`));
}

export function assertExists(path: string, explanation: string): string {
  if (!existsSync(path)) throw new Error(`${explanation}\n  Missing: ${path}`);
  return path;
}
