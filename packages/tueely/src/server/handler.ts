// Tueely's Worker handler, for Cloudflare Workers. Use createTueelyHandler() in workers/app.ts.
import { createRequestHandler, RouterContextProvider, type ServerBuild } from "react-router";
import { resolveSite, type SiteConfig } from "../core/index.js";
import { tueelyContext } from "./context.js";
import type { Database } from "./database.js";
import { createSettings } from "./settings.js";

export interface TueelyHandlerOptions {
  /** The client's tueely.config.ts. */
  readonly config: SiteConfig;
  /** Always `() => import("virtual:react-router/server-build")`. */
  readonly build: () => ServerBuild | Promise<ServerBuild>;
  /** Pass `import.meta.env.MODE`. */
  readonly mode?: string;
  /** The D1 binding name in wrangler.jsonc. Default "DB". */
  readonly databaseBinding?: string;
  /** Headers added to every response. Defaults cover the basics; pass {} to add none. */
  readonly headers?: Readonly<Record<string, string>>;
}

const DEFAULT_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
};

/** The parts of Cloudflare's ExecutionContext the package uses. */
export interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
}

/** What createTueelyHandler returns: a Worker's default export. */
export interface TueelyWorker {
  fetch(request: Request, env: object, ctx: WorkerContext): Promise<Response>;
}

/**
 * The whole Worker for a client site. In workers/app.ts:
 *
 *   export default createTueelyHandler({
 *     config,
 *     build: () => import("virtual:react-router/server-build"),
 *     mode: import.meta.env.MODE,
 *   });
 */
export function createTueelyHandler(options: TueelyHandlerOptions): TueelyWorker {
  // Resolved once per Worker instance, not per request: a config mistake
  // fails the first request loudly instead of half-working.
  const site = resolveSite(options.config);
  const handle = createRequestHandler(options.build, options.mode);
  const binding = options.databaseBinding ?? "DB";
  const extraHeaders = Object.entries(options.headers ?? DEFAULT_HEADERS);

  return {
    async fetch(request, env, ctx) {
      const bindings = env as Record<string, unknown>;
      const db = bindings[binding] as Database | undefined;
      if (!db) {
        throw new Error(`No D1 database bound as "${binding}". Add it to d1_databases in wrangler.jsonc.`);
      }

      const context = new RouterContextProvider();
      context.set(tueelyContext, {
        site,
        db,
        settings: createSettings(db, site),
        env: bindings,
        waitUntil: (promise) => ctx.waitUntil(promise),
      });

      const response = await handle(request, context);
      if (extraHeaders.length === 0) return response;
      const headers = new Headers(response.headers);
      for (const [name, value] of extraHeaders) if (!headers.has(name)) headers.set(name, value);
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    },
  };
}
