// Structured data for search engines, as <script type="application/ld+json">.
// Render getSiteData's structuredData once in the root layout, and a page's own where it has some.
import type { StructuredData } from "../core/index.js";

export interface JsonLdProps {
  readonly data: StructuredData | readonly StructuredData[];
}

export function JsonLd({ data }: JsonLdProps) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(data) }} />;
}

/** JSON safe inside a <script> tag: a name or description from the database can't close the tag early. */
export function jsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
