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

export const ErrorText = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p role="alert" className={cn("text-sm text-destructive", className)} {...p} />
);

export const Muted = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cn("text-sm text-muted-foreground", className)} {...p} />
);
