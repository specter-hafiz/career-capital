"use client";
import { cn } from "@/lib/utils";

export type TabDef = { id: string; label: string; count?: number };

/** One section at a time. Keeps a busy page to a single clear view. */
export function Tabs({ tabs, value, onChange, label }: { tabs: TabDef[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1">
      {tabs.map((t) => (
        <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={value === t.id} aria-controls={`panel-${t.id}`} onClick={() => onChange(t.id)}
          className={cn("flex items-center gap-2 whitespace-nowrap rounded-md px-4 py-1.5 text-sm font-medium transition", value === t.id ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {t.label}{t.count != null && <span className="rounded-full bg-background px-1.5 text-xs text-muted-foreground">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
