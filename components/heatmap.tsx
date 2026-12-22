"use client";
import { useEffect, useRef } from "react";
import { mondayOf, shift } from "@/lib/habits";
import { cn } from "@/lib/utils";

export type Level = "future" | "none" | "open" | "miss" | "low" | "mid" | "full" | "slip";
export const LEVEL_CLS: Record<Level, string> = {
  future: "bg-transparent",
  none: "bg-muted/40",
  open: "bg-muted ring-1 ring-primary/60",
  miss: "bg-muted",
  low: "bg-primary/35",
  mid: "bg-primary/65",
  full: "bg-primary",
  slip: "bg-destructive/75",
};

/** GitHub-style calendar: one column per week (Monday first), ending with the current week. */
export function Heatmap({ weeks, today, cell }: { weeks: number; today: string; cell: (day: string) => { level: Level; tip: string } }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollLeft = box.current.scrollWidth; }, [weeks]);
  const start = shift(mondayOf(today), -7 * (weeks - 1));
  return (
    <div ref={box} className="overflow-x-auto pb-1">
      <div className="flex w-max gap-1">
        <div className="flex flex-col gap-1 pr-1 text-[10px] text-muted-foreground">
          <span className="h-4" />
          {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) => <span key={i} className="h-3.5 leading-[14px]">{d}</span>)}
        </div>
        {Array.from({ length: weeks }, (_, w) => {
          const ws = shift(start, w * 7), first = new Date(ws + "T00:00");
          return (
            <div key={ws} className="flex flex-col gap-1">
              <span className="h-4 whitespace-nowrap text-[10px] text-muted-foreground">{first.getDate() <= 7 ? first.toLocaleDateString("en-GB", { month: "short" }) : ""}</span>
              {Array.from({ length: 7 }, (_, i) => {
                const day = shift(ws, i), c = day > today ? { level: "future" as Level, tip: "" } : cell(day);
                return <div key={day} title={c.tip} className={cn("size-3.5 rounded-[3px]", LEVEL_CLS[c.level])} />;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
