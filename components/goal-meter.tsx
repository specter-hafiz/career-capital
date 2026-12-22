import { AreaBadge } from "@/components/area-badge";
import { Card, CardContent } from "@/components/ui/card";
import { stats, type Card as C, type Goal, type Log } from "@/lib/data";
import { Trash2 } from "lucide-react";

const fmt = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function GoalMeter({ goal, cards, logs, onDelete }: { goal: Goal; cards: C[]; logs: Log[]; onDelete?: () => void }) {
  const s = stats(goal, cards, logs);
  const daysLeft = Math.ceil((Date.parse(goal.end_date) - Date.now()) / 864e5);
  const due = daysLeft < 0 ? `Ended ${fmt(goal.end_date)}` : daysLeft === 0 ? "Due today" : `Due ${fmt(goal.end_date)} · ${daysLeft}d left`;
  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold" title={goal.title}>{goal.title}</h3>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{due}<AreaBadge area={goal.area} /></p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className={s.status.tone + " rounded-full bg-muted px-2 py-0.5 text-xs font-medium"}>{s.status.label}</span>
            {onDelete && <button aria-label="Delete goal" onClick={onDelete} className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>}
          </div>
        </div>
        <div className="relative mt-auto h-2 rounded-full bg-muted" title="The marker shows where you should be by today">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${s.progress * 100}%` }} />
          <div className="absolute -top-1 h-4 w-0.5 bg-foreground/70" style={{ left: `${s.elapsed * 100}%` }} />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{s.effort.toFixed(1)} / {goal.target_hours} h</span>
          <span>needs {s.perWeek.toFixed(1)} h/week</span>
        </div>
      </CardContent>
    </Card>
  );
}
