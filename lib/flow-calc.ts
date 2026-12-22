// Pure logic for the Today "one thing at a time" flow: no imports, so it is unit-tested on its own.
// The flow shows a single item at a time, in a fixed order of importance, and lets you set items aside for the day.
export type FlowKind = "pick" | "priority" | "habit" | "person" | "money" | "shutdown";
export type FlowItem = { id: string; kind: FlowKind; refId?: string };

export type FlowInput = {
  focusCount: number;            // cards pinned as today's priorities (done or not)
  focusOpen: { id: string }[];   // pinned and not finished
  candidates: number;            // open cards that could be pinned
  habitsOpen: { id: string }[];  // build habits not yet done today
  peopleDue: { id: string }[];   // people overdue or due today, most overdue first
  moneyPending: boolean;         // a budget exists and nothing has been logged today
  shutdownPending: boolean;      // today's note has not been written
  hour: number;                  // local hour, 0-23
  skipped: Set<string>;          // item ids set aside for today
};

export const SHUTDOWN_HOUR = 17;
export const MAX_PEOPLE_IN_FLOW = 3;

/** Importance order: choose priorities, do them, build habits, keep in touch, record spending, close the day. */
export function buildQueue(i: FlowInput) {
  const all: FlowItem[] = [];
  if (i.focusCount === 0 && i.candidates > 0) all.push({ id: "pick", kind: "pick" });
  i.focusOpen.forEach((c) => all.push({ id: `card:${c.id}`, kind: "priority", refId: c.id }));
  i.habitsOpen.forEach((h) => all.push({ id: `habit:${h.id}`, kind: "habit", refId: h.id }));
  i.peopleDue.slice(0, MAX_PEOPLE_IN_FLOW).forEach((p) => all.push({ id: `person:${p.id}`, kind: "person", refId: p.id }));
  if (i.moneyPending) all.push({ id: "money", kind: "money" });
  if (i.shutdownPending && i.hour >= SHUTDOWN_HOUR) all.push({ id: "shutdown", kind: "shutdown" });
  return { queue: all.filter((x) => !i.skipped.has(x.id)), setAside: all.filter((x) => i.skipped.has(x.id)) };
}

/** Share of today's work finished: done / (done + still to do). An empty day counts as complete. */
export const dayProgress = (done: number, remaining: number) => (done + remaining === 0 ? 1 : done / (done + remaining));
