"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useWrite } from "@/lib/data";
import { MIN_LOG_SEC, elapsedSec, extendTimer, fmtClock, hoursFor, isExpired, isPaused, parseTimer, pauseTimer, remainingSec, resumeTimer, startTimer, type TimerState } from "@/lib/timer-calc";

const KEY = "steady.timer";
export type Notice =
  | { kind: "done"; title: string; minutes: number; isBreak: boolean }          // finished while you watched, already logged
  | { kind: "away"; cardId: string | null; title: string; seconds: number }       // ended while the tab was closed, you decide
  | { kind: "logged"; title: string; minutes: number }                            // stopped early and logged
  | { kind: "short"; title: string };                                             // under a minute, not logged

type Ctx = {
  timer: TimerState | null; left: number; notice: Notice | null; paused: boolean; busy: boolean;
  start: (card: { id: string; title: string }, minutes: number) => void;
  startBreak: (minutes: number) => void;
  pause: () => void; resume: () => void; extend: (min: number) => void;
  stop: (log: boolean) => void; resolveAway: (log: boolean) => void; dismiss: () => void;
};
const TimerCtx = createContext<Ctx | null>(null);
export const useTimer = () => { const c = useContext(TimerCtx); if (!c) throw new Error("useTimer needs TimerProvider"); return c; };

const localDay = () => new Date().toLocaleDateString("en-CA");
function beep() {
  try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = 0.12; o.start(); o.stop(c.currentTime + 0.3); } catch { /* sound is optional */ }
}

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [timer, setTimer] = useState<TimerState | null>(null), [now, setNow] = useState(() => Date.now()), [notice, setNotice] = useState<Notice | null>(null);
  const W = useWrite("time_logs");
  const timerRef = useRef<TimerState | null>(null);
  const set = useCallback((t: TimerState | null) => {
    timerRef.current = t; setTimer(t);
    try { if (t) localStorage.setItem(KEY, JSON.stringify(t)); else localStorage.removeItem(KEY); } catch { /* storage may be blocked */ }
  }, []);

  const log = useCallback((cardId: string | null, seconds: number) => {
    if (cardId) W.insert.mutate({ card_id: cardId, hours: hoursFor(seconds), logged_on: localDay(), source: "timer" });
  }, [W.insert]);

  // Restore a timer saved before a reload or page change. If it ended while we were away, ask before logging.
  useEffect(() => {
    const saved = parseTimer((() => { try { return localStorage.getItem(KEY); } catch { return null; } })());
    if (!saved) return;
    if (isExpired(saved, Date.now())) { set(null); if (saved.cardId) setNotice({ kind: "away", cardId: saved.cardId, title: saved.title, seconds: saved.durationSec }); } // an expired break needs no decision
    else { timerRef.current = saved; setTimer(saved); }
  }, [set]);

  const finish = useCallback(() => {
    const t = timerRef.current; if (!t) return;
    set(null); log(t.cardId, t.durationSec); beep();
    setNotice({ kind: "done", title: t.title, minutes: Math.round(t.durationSec / 60), isBreak: !t.cardId });
  }, [log, set]);

  useEffect(() => {
    if (!timer || isPaused(timer)) return;
    const id = setInterval(() => { const n = Date.now(); setNow(n); if (timerRef.current && isExpired(timerRef.current, n)) finish(); }, 1000);
    setNow(Date.now());
    return () => clearInterval(id);
  }, [timer, finish]);

  const left = timer ? remainingSec(timer, now) : 0;
  useEffect(() => {
    const base = "Career Capital";
    document.title = timer ? `${fmtClock(left)} · ${timer.cardId ? "Focus" : "Break"} · ${base}` : base;
    return () => { document.title = base; };
  }, [timer, left]);

  const value: Ctx = {
    timer, left, notice, paused: !!timer && isPaused(timer), busy: W.insert.isPending,
    start: (card, minutes) => { setNotice(null); set(startTimer(card.id, card.title, minutes, Date.now())); },
    startBreak: (minutes) => { setNotice(null); set(startTimer(null, "Break", minutes, Date.now())); },
    pause: () => timer && set(pauseTimer(timer, Date.now())),
    resume: () => timer && set(resumeTimer(timer, Date.now())),
    extend: (min) => timer && set(extendTimer(timer, min * 60, Date.now())),
    stop: (doLog) => {
      const t = timerRef.current; if (!t) return;
      const sec = elapsedSec(t, Date.now()); set(null);
      if (!t.cardId || !doLog) return setNotice(null);
      if (sec < MIN_LOG_SEC) return setNotice({ kind: "short", title: t.title });
      log(t.cardId, sec); setNotice({ kind: "logged", title: t.title, minutes: Math.max(1, Math.round(sec / 60)) });
    },
    resolveAway: (doLog) => { if (notice?.kind === "away" && doLog) log(notice.cardId, notice.seconds); setNotice(null); },
    dismiss: () => setNotice(null),
  };
  return <TimerCtx.Provider value={value}>{children}</TimerCtx.Provider>;
}
