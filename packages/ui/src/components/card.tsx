import * as React from "react";
import { cn } from "../lib";

type DivProps = React.HTMLAttributes<HTMLDivElement>;

export const Card = ({ className, ...p }: DivProps) => (
  <div className={cn("flex flex-col gap-4 rounded-xl border bg-card py-5 text-card-foreground shadow-sm", className)} {...p} />
);
export const CardHeader = ({ className, ...p }: DivProps) => (
  <div className={cn("flex flex-wrap items-center gap-2 px-5", className)} {...p} />
);
/** h2 by default; pass as="h1" when the card title is the page's title. */
export const CardTitle = ({ className, as: Heading = "h2", ...p }: React.HTMLAttributes<HTMLHeadingElement> & { as?: "h1" | "h2" | "h3" }) => (
  <Heading className={cn("flex-1 text-base font-semibold leading-none", className)} {...p} />
);
export const CardDescription = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cn("text-sm text-muted-foreground", className)} {...p} />
);
export const CardContent = ({ className, ...p }: DivProps) => <div className={cn("px-5", className)} {...p} />;
export const CardFooter = ({ className, ...p }: DivProps) => (
  <div className={cn("flex flex-wrap items-center gap-2 px-5", className)} {...p} />
);
