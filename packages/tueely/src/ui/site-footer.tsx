// Footer component w/ copyright line and children slot.
import type { ReactNode } from "react";
import type { ResolvedSiteInfo } from "../core/index.js";

export interface SiteFooterProps {
  readonly site: ResolvedSiteInfo;
  /** Address, hours, social links: whatever the client wants above the copyright line. */
  readonly children?: ReactNode;
}

export function SiteFooter({ site, children }: SiteFooterProps) {
  return (
    <footer className="mt-24 border-t border-border bg-muted">
      <div className="mx-auto max-w-6xl px-6 py-10 text-sm text-muted-foreground">
        {children}
        <p className={children ? "mt-6" : undefined}>
          © {new Date().getFullYear()} {site.name}
        </p>
      </div>
    </footer>
  );
}
