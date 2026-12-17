import * as React from "react";
import { cn } from "../lib";

export const fieldClass =
  "h-9 min-w-0 rounded-md border border-input bg-card px-3 py-1 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, type, ...p }, ref) => (
  <input ref={ref} type={type} className={cn(fieldClass, type === "color" && "w-12 p-1", className)} {...p} />
));
Input.displayName = "Input";

/**
 * shadcn's Select is Radix-based. We use a styled native <select> instead: it is accessible,
 * gives the OS picker on phones, and keeps tests simple (selectOption works directly).
 */
export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(fieldClass, "cursor-pointer pr-8", className)} {...p} />
));
NativeSelect.displayName = "NativeSelect";

export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn("flex items-center gap-2 text-sm font-medium leading-none select-none", className)} {...p} />
);

export const Checkbox = ({ className, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) => (
  <input type="checkbox" className={cn("size-4 cursor-pointer rounded accent-primary disabled:cursor-not-allowed disabled:opacity-50", className)} {...p} />
);
