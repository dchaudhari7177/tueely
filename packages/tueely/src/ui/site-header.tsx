// Header w/ hyperlinked logo and children slot.
import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";
import type { NavLink as NavLinkData, ResolvedSiteInfo } from "../core/index.js";

export interface SiteHeaderProps {
  readonly site: ResolvedSiteInfo;
  readonly nav: readonly NavLinkData[];
  /** Extra content on the right, such as a basket button or a phone number. */
  readonly children?: ReactNode;
}

export function SiteHeader({ site, nav, children }: SiteHeaderProps) {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-4">
        <Link to="/" className="flex items-center gap-3">
          {site.logo ? <img src={site.logo} alt="" className="h-10 w-auto" /> : null}
          <span className="flex flex-col">
            <span className="font-display text-xl font-semibold leading-tight text-foreground">{site.name}</span>
            {site.tagline ? <span className="text-sm text-muted-foreground">{site.tagline}</span> : null}
          </span>
        </Link>
        {/* Wraps on narrow screens, so children go below the navigation instead of squeezing it. */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {nav.length > 0 ? (
            <nav aria-label="Main">
              <ul className="flex flex-wrap gap-x-6 gap-y-2">
                {nav.map((link) => (
                  <li key={link.href}>
                    <NavLink
                      to={link.href}
                      end={link.href === "/"}
                      className={({ isActive }) =>
                        `text-sm font-medium transition-colors hover:text-primary ${isActive ? "text-primary" : "text-foreground"}`
                      }
                    >
                      {link.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          {children}
        </div>
      </div>
    </header>
  );
}
