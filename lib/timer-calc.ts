// Pure focus-timer maths: no imports, so it is unit-tested on its own. Times are epoch milliseconds.
// The timer stores an end time, not a running counter, so it stays correct across reloads, page changes and throttled background tabs.
export type TimerState = { cardId: string | null; title: string; durationSec: number; endAt: number | null; pausedLeft: number | null };

export const MIN_LOG_SEC = 60; // sessions shorter than a minute are not logged

export const startTimer = (cardId: string | null, title: string, minutes: number, now: number): TimerState =>
  ({ cardId, title, durationSec: Math.round(minutes * 60), endAt: now + Math.round(minutes * 60) * 1000, pausedLeft: null });
export const remainingSec = (t: TimerState, now: number) => (t.pausedLeft != null ? t.pausedLeft : Math.max(0, Math.ceil(((t.endAt ?? now) - now) / 1000)));
export const isPaused = (t: TimerState) => t.pausedLeft != null;
export const isExpired = (t: TimerState, now: number) => t.pausedLeft == null && t.endAt != null && t.endAt <= now;
export const pauseTimer = (t: TimerState, now: number): TimerState => (isPaused(t) ? t : { ...t, pausedLeft: remainingSec(t, now), endAt: null });
export const resumeTimer = (t: TimerState, now: number): TimerState => (!isPaused(t) ? t : { ...t, endAt: now + (t.pausedLeft as number) * 1000, pausedLeft: null });
export const extendTimer = (t: TimerState, sec: number, now: number): TimerState =>
  isPaused(t) ? { ...t, durationSec: t.durationSec + sec, pausedLeft: (t.pausedLeft as number) + sec } : { ...t, durationSec: t.durationSec + sec, endAt: (t.endAt ?? now) + sec * 1000 };
/** Focused seconds so far. Time spent paused does not count. */
export const elapsedSec = (t: TimerState, now: number) => Math.max(0, t.durationSec - remainingSec(t, now));
export const hoursFor = (sec: number) => Math.round((sec / 3600) * 1000) / 1000;
export function fmtClock(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
/** Read a saved timer back from storage, rejecting anything malformed. */
export function parseTimer(raw: string | null): TimerState | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(raw);
    const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
    const ok = t && typeof t.title === "string" && (t.cardId === null || typeof t.cardId === "string") && num(t.durationSec) && t.durationSec > 0 && ((num(t.endAt) && t.pausedLeft === null) || (t.endAt === null && num(t.pausedLeft) && t.pausedLeft >= 0));
    return ok ? { cardId: t.cardId, title: t.title, durationSec: t.durationSec, endAt: t.endAt, pausedLeft: t.pausedLeft } : null;
  } catch { return null; }
}
