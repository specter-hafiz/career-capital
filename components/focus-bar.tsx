"use client";
import { Check, Pause, Play, Plus, Square, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCapacity } from "@/lib/capacity";
import { useTimer } from "@/lib/timer";
import { fmtClock } from "@/lib/timer-calc";
import { cn } from "@/lib/utils";

/** The running session (or what just happened), pinned in the sidebar on desktop and under the header on phones. */
export function FocusBar({ variant }: { variant: "side" | "top" }) {
  const T = useTimer(), cap = useCapacity(), { timer, left, notice, paused } = T;
  if (!timer && !notice) return null;
  const wrap = variant === "side" ? "rounded-lg border p-3" : "mx-3 mt-2 rounded-lg border p-3 shadow-sm";

  if (timer) {
    const isBreak = !timer.cardId, pct = (1 - left / timer.durationSec) * 100;
    return (
      <section aria-label={isBreak ? "Break timer" : "Focus timer"} className={cn(wrap, "space-y-2 bg-card", isBreak ? "border-ok/50" : "border-primary/50")}>
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Timer className="size-3.5" /><span className="truncate">{isBreak ? "Break" : `Focus · ${timer.title}`}</span></div>
        <div className="flex items-center justify-between gap-2">
          <span role="timer" aria-live="off" className={cn("text-3xl font-semibold tabular-nums tracking-tight", paused && "text-muted-foreground")}>{fmtClock(left)}</span>
          <div className="flex gap-1">
            <Button size="icon" variant="outline" aria-label={paused ? "Resume" : "Pause"} onClick={paused ? T.resume : T.pause}>{paused ? <Play /> : <Pause />}</Button>
            <Button size="icon" variant="outline" aria-label="Add 5 minutes" title="Add 5 minutes" onClick={() => T.extend(5)}><Plus /></Button>
          </div>
        </div>
        <div className="h-1.5 rounded-full bg-muted"><div className={cn("h-full rounded-full transition-all", isBreak ? "bg-ok" : "bg-primary")} style={{ width: `${pct}%` }} /></div>
        <div className="flex gap-2">
          {isBreak
            ? <Button size="sm" variant="outline" className="flex-1" onClick={() => T.stop(false)}>Skip break</Button>
            : <><Button size="sm" className="flex-1" onClick={() => T.stop(true)}><Square />Stop and log</Button>
              <Button size="icon" variant="ghost" aria-label="Discard session without logging" title="Discard without logging" onClick={() => T.stop(false)}><X /></Button></>}
        </div>
      </section>
    );
  }

  const n = notice!;
  return (
    <section role="status" aria-live="polite" className={cn(wrap, "space-y-2 bg-card text-sm")}>
      {n.kind === "done" && <>
        <p className="flex items-start gap-2 font-medium"><Check className="mt-0.5 size-4 shrink-0 text-ok" />{n.isBreak ? "Break over. Ready for the next one?" : `Session complete. ${n.minutes} min logged on “${n.title}”.`}</p>
        {!n.isBreak && <Button size="sm" variant="outline" className="w-full" onClick={() => T.startBreak(cap.breakMin)}>Start a {cap.breakMin} min break</Button>}
      </>}
      {n.kind === "away" && <>
        <p className="font-medium">Your {Math.round(n.seconds / 60)} min session on “{n.title}” ended while you were away. Did you focus for it?</p>
        <div className="flex gap-2"><Button size="sm" className="flex-1" onClick={() => T.resolveAway(true)}>Log {Math.round(n.seconds / 60)} min</Button><Button size="sm" variant="outline" onClick={() => T.resolveAway(false)}>Discard</Button></div>
      </>}
      {n.kind === "logged" && <p className="font-medium">Logged {n.minutes} min on “{n.title}”.</p>}
      {n.kind === "short" && <p className="text-muted-foreground">That session was under a minute, so nothing was logged.</p>}
      {n.kind !== "away" && <button className="text-xs text-muted-foreground hover:text-foreground" onClick={T.dismiss}>Dismiss</button>}
    </section>
  );
}
