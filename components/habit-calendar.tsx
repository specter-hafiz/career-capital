"use client";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dayScore, dayState, isWeekly, type DayState, type Habit, type useHabits } from "@/lib/habits";
import { cn } from "@/lib/utils";

type Item = ReturnType<typeof useHabits>["items"][number];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = (m: string) => new Date(m + "-01T00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const dayName = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const addMonth = (m: string, n: number) => { const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const WORDS: Record<DayState, string> = { done: "done", open: "not done yet", miss: "missed", rest: "rest day", clean: "clean", slip: "slipped", none: "not tracked" };

/** A month you can click through: check habits off for any day you have already lived. */
export function HabitCalendar({ items, today, busy, onToggle }: { items: Item[]; today: string; busy: boolean; onToggle: (h: Habit, day: string) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7)), [focus, setFocus] = useState("all"), [picked, setPicked] = useState<string | null>(null);
  const one = items.find((i) => i.h.id === focus) ?? null;
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7)), dim = new Date(y, m, 0).getDate(), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = Array.from({ length: dim }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const good = (s: DayState) => s === "done" || s === "clean";
  const monthGood = one ? days.filter((d) => good(dayState(one.h, one.set, d, today))).length : days.filter((d) => { const s = dayScore(items, d, today); return s.total > 0 && s.ok === s.total; }).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" variant="outline" aria-label="Previous month" onClick={() => { setMonth(addMonth(month, -1)); setPicked(null); }}><ChevronLeft /></Button>
        <h3 className="min-w-36 text-center text-sm font-semibold" aria-live="polite">{monthName(month)}</h3>
        <Button size="icon" variant="outline" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => { setMonth(addMonth(month, 1)); setPicked(null); }}><ChevronRight /></Button>
        {month !== today.slice(0, 7) && <Button size="sm" variant="ghost" onClick={() => { setMonth(today.slice(0, 7)); setPicked(null); }}>Today</Button>}
        <span className="ml-auto text-xs text-muted-foreground">{one ? `${monthGood} ${one.h.kind === "quit" ? "clean" : "done"} day${monthGood === 1 ? "" : "s"} this month` : `${monthGood} perfect day${monthGood === 1 ? "" : "s"} this month`}</span>
      </div>

      <div role="radiogroup" aria-label="Habit shown in the calendar" className="flex flex-wrap gap-1.5">
        {[{ id: "all", title: "All habits" }, ...items.map((i) => ({ id: i.h.id, title: i.h.title }))].map((o) => (
          <button key={o.id} role="radio" aria-checked={focus === o.id} onClick={() => { setFocus(o.id); setPicked(null); }}
            className={cn("rounded-full border px-3 py-1 text-xs font-medium transition", focus === o.id ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{o.title}</button>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="grid" aria-label={`${monthName(month)} calendar`}>
        {WEEK.map((w) => <div key={w} role="columnheader" className="pb-1 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{w}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} aria-hidden />)}
        {days.map((day) => {
          const n = Number(day.slice(8)), isToday = day === today, future = day > today;
          let state: DayState = "none", ok = 0, total = 0, enabled = false, tone = "bg-card";
          if (one) {
            state = dayState(one.h, one.set, day, today); enabled = state !== "none";
            tone = state === "done" ? "bg-primary text-primary-foreground border-primary" : state === "clean" ? "bg-primary/10" : state === "slip" ? "bg-destructive text-white border-destructive" : state === "miss" ? "bg-muted" : state === "rest" ? "bg-muted/40" : "bg-card";
          } else if (!future) {
            ({ ok, total } = dayScore(items, day, today));
            enabled = items.some((i) => dayState(i.h, i.set, day, today) !== "none");
            const f = total ? ok / total : 0;
            tone = !total ? "bg-card" : f === 1 ? "bg-primary text-primary-foreground border-primary" : f >= 0.5 ? "bg-primary/55" : f > 0 ? "bg-primary/25" : "bg-muted";
          }
          const label = one ? `${dayName(day)}: ${one.h.title}, ${WORDS[state]}` : `${dayName(day)}: ${total ? `${ok} of ${total} habits` : "nothing tracked"}`;
          return (
            <button key={day} role="gridcell" disabled={!enabled || (!!one && busy)} aria-label={label} aria-pressed={one ? state === "done" || state === "slip" : picked === day} title={label}
              onClick={() => (one ? onToggle(one.h, day) : setPicked(picked === day ? null : day))}
              className={cn("relative grid h-12 place-items-center rounded-lg border text-sm transition sm:h-14", tone, enabled ? "hover:scale-[1.04] hover:shadow-sm" : "cursor-not-allowed opacity-40", isToday && "ring-2 ring-primary ring-offset-1 ring-offset-background", picked === day && !one && "ring-2 ring-foreground/60")}>
              <span className={cn("absolute left-1.5 top-1 text-[10px] font-medium", tone.includes("text-") ? "opacity-80" : "text-muted-foreground")}>{n}</span>
              {one ? (state === "done" ? <Check className="animate-pop size-5" /> : state === "slip" ? <X className="animate-pop size-5" /> : state === "clean" ? <span className="size-1.5 rounded-full bg-primary/60" /> : null)
                : total > 0 ? <span className="mt-2 text-[11px] font-semibold tabular-nums">{ok}/{total}</span> : null}
            </button>
          );
        })}
      </div>

      {one ? (
        <p className="text-xs text-muted-foreground">Tap a day to {one.h.kind === "quit" ? "mark a slip" : "check it off"}. Tap again to undo.{isWeekly(one.h) && ` You aim for ${one.h.target_per_week} days a week, so other days are rest days.`}</p>
      ) : picked ? (
        <div className="animate-rise space-y-2 rounded-lg border bg-muted/30 p-4">
          <div className="flex items-center justify-between"><h4 className="text-sm font-semibold">{dayName(picked)}</h4><Button size="icon" variant="ghost" aria-label="Close day" onClick={() => setPicked(null)}><X /></Button></div>
          <ul className="divide-y">
            {items.map(({ h, set }) => {
              const s = dayState(h, set, picked, today), build = h.kind === "build";
              return (
                <li key={h.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{h.title}</span>
                  {s === "none" ? <span className="text-xs text-muted-foreground">Not tracked yet</span>
                    : <Button size="sm" variant={s === "done" ? "default" : s === "slip" ? "destructive" : "outline"} disabled={busy} aria-pressed={s === "done" || s === "slip"} aria-label={`${h.title} on ${picked}: ${WORDS[s]}`} onClick={() => onToggle(h, picked)}>
                      {build ? (s === "done" ? <><Check />Done</> : "Mark done") : s === "slip" ? <><X />Slipped</> : "Clean · mark a slip"}
                    </Button>}
                </li>
              );
            })}
          </ul>
        </div>
      ) : <p className="text-xs text-muted-foreground">Pick a day to check off your habits for it, or choose one habit above to tick days off quickly.</p>}
    </div>
  );
}
