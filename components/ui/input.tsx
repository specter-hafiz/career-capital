import * as React from "react";
import { cn } from "@/lib/utils";

const base = "h-9 w-full rounded-md border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/40";
export const Input = ({ className, ...p }: React.ComponentProps<"input">) => <input className={cn(base, className)} {...p} />;
export const Field = ({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) => (
  <label className={cn("grid min-w-0 gap-1 text-xs font-medium text-muted-foreground", className)}>{label}{children}</label>
);
export const Select = ({ className, ...p }: React.ComponentProps<"select">) => <select className={cn(base, className)} {...p} />;
export const Textarea = ({ className, ...p }: React.ComponentProps<"textarea">) => <textarea className={cn(base, "h-auto min-h-20 py-2", className)} {...p} />;
