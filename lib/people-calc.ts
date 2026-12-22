// Pure keep-in-touch maths: no imports, so it is unit-tested on its own. Dates are local "YYYY-MM-DD" strings.
export type Person = { id: string; name: string; cadence_days: number; birthday: string | null; note: string; since: string; snoozed_until: string | null };
export type Interaction = { id: string; person_id: string; happened_on: string; kind: "call" | "message" | "meet" | "other"; note: string };

export const CADENCES = [
  { days: 7, label: "Every week" }, { days: 14, label: "Every 2 weeks" }, { days: 30, label: "Every month" },
  { days: 60, label: "Every 2 months" }, { days: 90, label: "Every 3 months" }, { days: 180, label: "Twice a year" },
];
export const KINDS = [{ id: "call", label: "Called" }, { id: "message", label: "Messaged" }, { id: "meet", label: "Met up" }, { id: "other", label: "Other" }] as const;
export const cadenceLabel = (days: number) => CADENCES.find((c) => c.days === days)?.label ?? `Every ${days} days`;

const ymd = (d: Date) => d.toLocaleDateString("en-CA");
const at = (k: string) => new Date(k + "T00:00");
export const dayDiff = (a: string, b: string) => Math.round((at(a).getTime() - at(b).getTime()) / 864e5);
export const addDays = (k: string, n: number) => { const d = at(k); d.setDate(d.getDate() + n); return ymd(d); };

export type Status = "overdue" | "today" | "soon" | "ok" | "snoozed";
/** When you last connected: the latest logged interaction, or the date you started tracking. */
export const lastContact = (p: Person, ints: Interaction[]) => ints.reduce((m, i) => (i.person_id === p.id && i.happened_on > m ? i.happened_on : m), p.since);

export function dueInfo(p: Person, last: string, today: string) {
  const nextDue = addDays(last, p.cadence_days), daysUntil = dayDiff(nextDue, today), snoozed = !!p.snoozed_until && p.snoozed_until > today;
  const soon = Math.max(1, Math.round(p.cadence_days * 0.15));
  const status: Status = snoozed ? "snoozed" : daysUntil < 0 ? "overdue" : daysUntil === 0 ? "today" : daysUntil <= soon ? "soon" : "ok";
  return { last, nextDue, daysUntil, sinceDays: dayDiff(today, last), status, snoozed };
}
export const isDue = (s: Status) => s === "overdue" || s === "today";

/** Next occurrence of an MM-DD birthday. A 29 February birthday falls on the 28th in non-leap years. */
export function nextBirthday(mmdd: string, today: string) {
  const [mm, dd] = mmdd.split("-").map(Number), y = Number(today.slice(0, 4));
  const on = (yy: number) => { const leap = (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0; return `${yy}-${String(mm).padStart(2, "0")}-${String(mm === 2 && dd === 29 && !leap ? 28 : dd).padStart(2, "0")}`; };
  const date = on(y) < today ? on(y + 1) : on(y);
  return { date, inDays: dayDiff(date, today) };
}

/** Whether MM-DD is a real calendar day (29 Feb allowed). */
export const validBirthday = (month: number, day: number) => Number.isInteger(month) && Number.isInteger(day) && month >= 1 && month <= 12 && day >= 1 && day <= new Date(2024, month, 0).getDate();

export function ago(days: number) {
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return `${Math.round(days / 30)} months ago`;
}

export function summarize(people: Person[], ints: Interaction[], today: string) {
  const rows = people.map((p) => ({ p, ...dueInfo(p, lastContact(p, ints), today) })).sort((a, b) => a.daysUntil - b.daysUntil);
  const since30 = addDays(today, -29);
  return {
    rows, due: rows.filter((r) => isDue(r.status)),
    birthdays: people.filter((p) => p.birthday).map((p) => ({ p, ...nextBirthday(p.birthday as string, today) })).filter((b) => b.inDays <= 14).sort((a, b) => a.inDays - b.inDays),
    recent: ints.filter((i) => i.happened_on >= since30 && i.happened_on <= today).length,
  };
}
