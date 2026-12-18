// Small app-level pieces both apps share, built on the primitives above.
import * as React from "react";
import { cn } from "../lib";
import { Badge } from "./badge";

/** Moment type chip. Colours live in theme.css under [data-moment]. */
export const MomentChip = ({ type, label, className }: { type: string; label: string; className?: string }) => (
  <Badge variant="outline" data-moment={type} className={className}>{label}</Badge>
);

export const StatusChip = ({ status }: { status: string }) => (
  <Badge variant="outline" data-status={status}>{status}</Badge>
);

export const LiveDot = ({ live }: { live: boolean }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
    <span className={cn("size-2 rounded-full", live ? "bg-emerald-500" : "bg-zinc-300")} />
    {live ? "Live" : "Offline"}
  </span>
);

/** First tab stop on every page: jumps past the header and navigation. */
export const SkipLink = () => (
  <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md">
    Skip to content
  </a>
);

/**
 * Single-page apps don't reload, so screen readers aren't told the page changed.
 * Sets the tab title and, on navigation (not first load), moves focus to <main>.
 */
export function usePageChange(path: string, title: string) {
  const main = React.useRef<HTMLElement>(null);
  const last = React.useRef(path);
  React.useEffect(() => { document.title = title; }, [title]);
  React.useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [path]);
  return main;
}

export const ErrorText = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p role="alert" className={cn("text-sm text-destructive", className)} {...p} />
);

export const Muted = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cn("text-sm text-muted-foreground", className)} {...p} />
);
