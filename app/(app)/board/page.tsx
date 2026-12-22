"use client";
import { useState } from "react";
import { ChevronRight, Clock, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { AreaBadge, AreaOptions } from "@/components/area-badge";
import { CapacitySettings } from "@/components/capacity-settings";
import { FocusButton } from "@/components/focus-button";
import Link from "next/link";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { COLS, loggedFor, useRows, useWrite, type Card as C, type Col, type Goal, type Log } from "@/lib/data";
import { effectiveArea } from "@/lib/areas";
import { inCols, loadTone, plannedHours, useCapacity } from "@/lib/capacity";
import { cn } from "@/lib/utils";

const DOT: Record<Col, string> = { backlog: "bg-muted-foreground/50", week: "bg-primary", doing: "bg-warn", done: "bg-ok" };

export default function Board() {
  const goals = useRows<Goal>("goals", "created_at"), cards = useRows<C>("cards", "position"), logs = useRows<Log>("time_logs", "logged_on");
  const K = useWrite("cards"), L = useWrite("time_logs");
  const [over, setOver] = useState<Col | null>(null), [only, setOnly] = useState("all");
  const gs = goals.data ?? [], cs = cards.data ?? [], ls = logs.data ?? [];
  const today = new Date().toLocaleDateString("en-CA");
  const cap = useCapacity(), load = plannedHours(inCols(cs, "week", "doing"), ls);
  // One goal at a time: filter the board to the cards of a single goal.
  const vis = cs.filter((c) => only === "all" || (only === "none" ? !c.goal_id : c.goal_id === only));

  const move = (id: string, col: Col, before?: string) => {
    const b = cs.find((c) => c.id === before);
    K.update.mutate({ id, col, position: b ? b.position - 0.5 : Date.now() });
  };
  const form = (fn: (f: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const el = e.currentTarget; fn(new FormData(el)); el.reset(); };

  return (
    <div className="space-y-8">
      <PageHeader title="Board" subtitle={<>Plan the week by moving cards across, and log time as you work. Your goals live on the <Link href="/goals" className="text-primary hover:underline">Goals page</Link>.</>} />
      <CapacitySettings />

      <section className="space-y-3">
        <SectionTitle aside={gs.length > 0 && cs.length > 0 ? (
          <Select aria-label="Show cards for" value={only} onChange={(e) => setOnly(e.target.value)} className="h-8 w-52 text-xs">
            <option value="all">All goals</option><option value="none">No goal</option>{gs.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </Select>) : undefined}>Cards</SectionTitle>
        <details open={!cards.isLoading && !cs.length} className="group rounded-lg border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden"><Plus className="size-4 text-primary transition-transform group-open:rotate-45" />Add a card</summary>
        <form className="grid grid-cols-2 gap-3 border-t px-5 py-4 sm:grid-cols-4 lg:grid-cols-[2fr_1fr_1.5fr_1fr_1fr_auto] lg:items-end" onSubmit={form((f) => K.insert.mutate({ title: f.get("t"), kind: f.get("k"), goal_id: f.get("g") || null, est_hours: Number(f.get("h")), col: "backlog", position: Date.now(), ...(f.get("a") && { area: f.get("a") }) }))}>
          <Field label="Card" className="col-span-2 sm:col-span-4 lg:col-span-1"><Input name="t" placeholder="Task, book, project…" required /></Field>
          <Field label="Type"><Select name="k">{["task", "project", "book", "learning", "habit"].map((k) => <option key={k}>{k}</option>)}</Select></Field>
          <Field label="Goal"><Select name="g"><option value="">No goal</option>{gs.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</Select></Field>
          <Field label="Area (if no goal)"><Select name="a"><AreaOptions /></Select></Field>
          <Field label="Estimate (hours)"><Input name="h" type="number" min={0.25} step={0.25} placeholder="1" required /></Field>
          <Button className="col-span-2 sm:col-span-4 lg:col-span-1"><Plus />Add card</Button>
        </form>
        </details>

        {/* Phones: swipe sideways between columns. Larger screens: a grid. */}
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {COLS.map(([col, label], ci) => {
            const list = vis.filter((c) => c.col === col);
            return (
              <div key={col} onDragOver={(e) => { e.preventDefault(); setOver(col); }} onDragLeave={() => setOver(null)}
                onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData("text/plain"), col, (e.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id); }}
                className={cn("min-h-64 w-[85%] shrink-0 snap-start rounded-lg bg-muted/60 p-2 transition-colors sm:w-auto", over === col && "outline-2 outline-dashed outline-primary")}>
                <div className="flex items-center gap-2 px-2 py-1.5 text-sm font-medium">
                  <span className={cn("size-2 rounded-full", DOT[col])} />{label}
                  <span className="ml-auto rounded-full bg-card px-2 text-xs text-muted-foreground">{list.length}</span>
                </div>
                {col === "week" && (
                  <div className="px-2 pb-2">
                    <div className="h-1 rounded-full bg-border"><div className={cn("h-full rounded-full transition-all", loadTone(load, cap.weekly))} style={{ width: `${Math.min(100, (load / cap.weekly) * 100)}%` }} /></div>
                    <p className={cn("mt-1 text-xs", load > cap.weekly ? "font-medium text-destructive" : "text-muted-foreground")}>{load.toFixed(1)} of {cap.weekly} h planned{load > cap.weekly && ", over capacity"}</p>
                  </div>
                )}
                <div className="space-y-2">
                  {!list.length && <p className="rounded-md border border-dashed px-3 py-8 text-center text-xs text-muted-foreground">{over === col ? "Release to drop" : "Drop cards here"}</p>}
                  {list.map((c) => {
                    const g = gs.find((x) => x.id === c.goal_id), done = loggedFor(ls, c.id);
                    return (
                      <Card key={c.id} data-id={c.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)} className="cursor-grab active:cursor-grabbing">
                        <CardContent className="space-y-2 p-3">
                          <div className="text-sm font-medium">{c.title}</div>
                          <div className="h-1 rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, (done / Number(c.est_hours)) * 100)}%` }} /></div>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <span className="rounded bg-muted px-1.5">{c.kind}</span><span>{done.toFixed(1)}/{c.est_hours} h</span>{g && <span className="truncate">{g.title}</span>}<AreaBadge area={effectiveArea(c, gs)} />
                          </div>
                          <div className="flex items-center gap-1">
                            <Button size="sm" variant="outline" onClick={() => L.insert.mutate({ card_id: c.id, hours: 0.5, logged_on: today })}><Clock />30 min</Button>
                            <span className="ml-auto flex">
                              {col !== "done" && <FocusButton card={c} iconOnly />}
                              {ci < COLS.length - 1 && <Button size="icon" variant="ghost" aria-label="Move right" onClick={() => move(c.id, COLS[ci + 1][0])}><ChevronRight /></Button>}
                              <Button size="icon" variant="ghost" aria-label="Delete card" onClick={() => K.remove.mutate(c.id)}><Trash2 /></Button>
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
