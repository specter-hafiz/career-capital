import * as React from "react";
import { cn } from "@/lib/utils";

export const Card = ({ className, ...p }: React.ComponentProps<"div">) => <div className={cn("rounded-lg border bg-card", className)} {...p} />;
export const CardHeader = ({ className, ...p }: React.ComponentProps<"div">) => <div className={cn("flex items-center justify-between gap-2 px-5 pt-4", className)} {...p} />;
export const CardTitle = ({ className, ...p }: React.ComponentProps<"h3">) => <h3 className={cn("text-sm font-semibold", className)} {...p} />;
export const CardContent = ({ className, ...p }: React.ComponentProps<"div">) => <div className={cn("px-5 py-4", className)} {...p} />;
