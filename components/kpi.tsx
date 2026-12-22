import type { Gauge } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function Kpi({ icon: Icon, label, value, hint }: { icon: typeof Gauge; label: string; value: string; hint: string }) {
  return (
    <Card><CardContent className="space-y-1">
      <div className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4" />{label}</div>
      <div className="text-3xl font-semibold tracking-tight">{value}</div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </CardContent></Card>
  );
}
