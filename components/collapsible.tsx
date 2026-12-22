import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** A section that shows one line until you open it. Used to keep busy pages calm. */
export function Collapsible({ title, hint, icon: Icon, defaultOpen, children, className }: { title: string; hint?: React.ReactNode; icon?: React.ComponentType<{ className?: string }>; defaultOpen?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <details open={defaultOpen} className={cn("group rounded-lg border bg-card", className)}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3.5 [&::-webkit-details-marker]:hidden">
        {Icon && <Icon className="size-4 text-primary" />}
        <span className="text-sm font-semibold">{title}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        <ChevronRight className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-90" />
      </summary>
      <div className="border-t px-5 py-4">{children}</div>
    </details>
  );
}
