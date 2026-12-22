"use client";
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { AREAS, type Area } from "@/lib/areas";
import type { AreaStats } from "@/lib/me-calc";
import { cn } from "@/lib/utils";

/** Bright versions of the area colours, for the dark projection chamber. */
export const holoColor = (hue: number, l = 0.8) => `oklch(${l} 0.14 ${hue})`;
const CYAN = "oklch(0.86 0.11 205)", WHITE = "oklch(0.97 0.04 205)";
const NAMES: Record<Area, string> = { self: "mind", social: "heart", money: "core", work: "hands", health: "legs" };
export const bodyPart = (a: Area) => NAMES[a];

// ---- The figure: a hollow, adult-proportioned body made of horizontal rings (like scan slices), joined by a few
// vertical lines. x runs left to right around the centre, y downwards (feet at 422), z towards you.
type V3 = [number, number, number];
type Ring = { area: Area; cx: number; cy: number; cz: number; rx: number; rz: number };
const N = 20, CY = 215, F = 900, STAGGER = 24, DUR = 700;

function buildModel() {
  const rings: Ring[] = [], tubes: number[][] = [];
  const tube = (area: Area, list: Omit<Ring, "area">[]) => tubes.push(list.map((r) => rings.push({ area, ...r }) - 1));
  const steps = (n: number) => Array.from({ length: n }, (_, i) => i / (n - 1));
  tube("self", steps(9).map((t) => { const y = 8 + 50 * t, k = Math.sqrt(Math.max(0.12, 1 - ((y - 33) / 27) ** 2)); return { cx: 0, cy: y, cz: 1, rx: 19 * k, rz: 21 * k }; }));
  tube("self", [[63, 7.5], [71, 8], [80, 9.5]].map(([y, r]) => ({ cx: 0, cy: y, cz: 0, rx: r, rz: r })));
  tube("social", steps(10).map((t) => ({ cx: 0, cy: 86 + 82 * t, cz: 2, rx: t < 0.12 ? 32 + (t / 0.12) * 14 : 46 - ((t - 0.12) / 0.88) * 12, rz: 16 + 6 * Math.sin(Math.PI * Math.min(1, t * 1.3)) })));
  tube("money", steps(8).map((t) => ({ cx: 0, cy: 174 + 66 * t, cz: 1, rx: t < 0.35 ? 33 - 3 * (t / 0.35) : 30 + 6 * ((t - 0.35) / 0.65), rz: 18 + 3 * t })));
  for (const s of [-1, 1]) {
    tube("work", [...steps(13).map((t) => ({ cx: s * (50 + 13 * t), cy: 100 + 150 * t, cz: 0, rx: 10 - 4 * t, rz: 9.5 - 4 * t })), { cx: s * 64, cy: 258, cz: 1, rx: 6, rz: 4.5 }, { cx: s * 64, cy: 266, cz: 1, rx: 3.5, rz: 3 }]);
    tube("health", [...steps(14).map((t) => ({ cx: s * (18 + t), cy: 246 + 164 * t, cz: 0, rx: 15 - 8 * t, rz: 15.5 - 8 * t })), { cx: s * 19, cy: 416, cz: 6, rx: 6, rz: 11 }, { cx: s * 19, cy: 422, cz: 7, rx: 5, rz: 10 }]);
  }
  // Where each piece flies in from (seeded, so it is the same every time), and the order: feet first, head last.
  const rand = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  const scatter = rings.map((_, i): V3 => { const u = rand(i) * 2 - 1, a = rand(i + 101) * Math.PI * 2, d = 200 + rand(i + 202) * 180, w = Math.sqrt(1 - u * u); return [Math.cos(a) * w * d, u * d, Math.sin(a) * w * d]; });
  const rank = new Array<number>(rings.length);
  rings.map((r, i) => [r.cy, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i], k) => { rank[i] = k; });
  return { rings, tubes, scatter, rank, total: rings.length * STAGGER + DUR };
}
const MODEL = buildModel();

const ANCHOR: Record<Area, V3> = { self: [12, 26, 16], social: [9, 118, 22], money: [18, 212, 20], work: [-60, 175, 0], health: [-19, 330, 12] };
const LABEL_Y: Record<Area, number> = { self: 2, social: 100, work: 150, money: 250, health: 360 };
const PARTICLES = [[34, 0, 7], [58, 2.1, 9], [76, 4.4, 6], [96, 1.2, 8], [118, 3.3, 7.5], [140, 0.6, 9.5], [162, 2.8, 6.5], [48, 5.2, 8.5], [130, 5.9, 7], [104, 6.6, 10], [24, 3.9, 9], [176, 4.9, 8]];
const f1 = (n: number) => n.toFixed(1);
const seg = (a: V3, b: V3) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`;

function projector(yaw: number, pitch: number) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return (x: number, y: number, z: number): V3 => {
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y0 = y - CY, y1 = y0 * cp - z1 * sp, z2 = y0 * sp + z1 * cp, s = F / (F - z2);
    return [100 + x1 * s, CY + y1 * s, z2];
  };
}
const circle = (P: ReturnType<typeof projector>, y: number, r: number, n = 48) => {
  const pts = Array.from({ length: n + 1 }, (_, j) => { const a = (j / n) * Math.PI * 2; return P(r * Math.cos(a), y, r * Math.sin(a)); });
  return "M" + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L");
};

/** Everything drawn for one frame: ring and line segments split into the half facing you and the half behind. */
function geometry(yaw: number, pitch: number, elapsed: number | null) {
  const P = projector(yaw, pitch), { rings, tubes, scatter, rank } = MODEL;
  const prog = (i: number) => (elapsed === null ? 1 : Math.max(0, Math.min(1, (elapsed - rank[i] * STAGGER) / DUR)));
  const front = Object.fromEntries(AREAS.map((a) => [a.id, [] as string[]])) as Record<Area, string[]>;
  const back = Object.fromEntries(AREAS.map((a) => [a.id, [] as string[]])) as Record<Area, string[]>;
  const fly: string[] = [];
  let landed = 0;
  const pts = rings.map((r, i) => {
    const p = prog(i);
    if (p <= 0) return null;
    if (p >= 1) landed++;
    const e = 1 - (1 - p) ** 3, k = 1 - e, sc = scatter[i];
    const cx = r.cx + sc[0] * k, cy = r.cy + sc[1] * k, cz = r.cz + sc[2] * k;
    // zc: depth of the ring's own centre, so "front" means the half of this ring facing you.
    return { zc: P(cx, cy, cz)[2], q: Array.from({ length: N }, (_, j) => { const a = (j / N) * Math.PI * 2 + k * 3; return P(cx + r.rx * e * Math.cos(a), cy, cz + r.rz * e * Math.sin(a)); }) };
  });
  rings.forEach((r, i) => {
    const R = pts[i]; if (!R) return;
    const done = prog(i) >= 1, q = R.q;
    for (let j = 0; j < N; j++) { const a = q[j], b = q[(j + 1) % N], s = seg(a, b); if (!done) fly.push(s); else (a[2] + b[2] > 2 * R.zc ? front : back)[r.area].push(s); }
  });
  // Vertical lines snap in once both rings they join have landed.
  for (const ids of tubes) for (let m = 0; m < ids.length - 1; m++) {
    const A = pts[ids[m]], B = pts[ids[m + 1]];
    if (!A || !B || prog(ids[m]) < 1 || prog(ids[m + 1]) < 1) continue;
    for (let j = 0; j < N; j += 4) (A.q[j][2] + B.q[j][2] > A.zc + B.zc ? front : back)[rings[ids[m]].area].push(seg(A.q[j], B.q[j]));
  }
  return {
    P, landed, fly: fly.join(""),
    areas: Object.fromEntries(AREAS.map((a) => [a.id, { front: front[a.id].join(""), back: back[a.id].join("") }])) as Record<Area, { front: string; back: string }>,
  };
}

type Props = {
  areas: Record<Area, AreaStats>;
  levels: Record<Area, number>;
  selected: Area | "all";
  onSelect: (a: Area | "all") => void;
  level: number; rank: string; xp: number; nextAt: number; progress: number;
  harmony: number; rangeLabel: string;
  /** Assemble piece by piece on open (only when there is something to show). */
  hasData: boolean;
};

export function Hologram({ areas, levels, selected, onSelect, level, rank, xp, nextAt, progress, harmony, rangeLabel, hasData }: Props) {
  const box = useRef<HTMLDivElement>(null), [, setFrame] = useState(0);
  const view = useRef({ yaw: -0.5, pitch: -0.28, vel: 0, dragging: false, lastTouch: -1e9, sx: 0, sy: 0, px: 0, py: 0, moved: false });
  const start = useRef<number | null>(hasData ? Infinity : null), now = useRef(0), visible = useRef(true), reduce = useRef(false);
  const redraw = () => setFrame((n) => n + 1);

  useEffect(() => {
    reduce.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    start.current = hasData && !reduce.current ? performance.now() + 300 : null;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; });
    if (box.current) io.observe(box.current);
    let raf = 0, last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000), v = view.current;
      last = t; now.current = t;
      let changed = !reduce.current; // the scan beam and the assembly move every frame
      if (!v.dragging) {
        if (Math.abs(v.vel) > 0.0005) { v.yaw += v.vel; v.vel *= 0.94; changed = true; }           // spin on after a flick
        else if (!reduce.current && t - v.lastTouch > 2500) v.yaw += dt * 0.35;                      // slow idle turn
      }
      if (changed && visible.current) redraw();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Drag to rotate (sideways spins, up and down tilts); a tap without moving selects what is under it.
  function down(e: React.PointerEvent<HTMLDivElement>) {
    const v = view.current;
    Object.assign(v, { dragging: true, moved: false, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, vel: 0, lastTouch: performance.now() });
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const v = view.current; if (!v.dragging) return;
    const dx = e.clientX - v.px, dy = e.clientY - v.py;
    v.px = e.clientX; v.py = e.clientY;
    if (Math.hypot(e.clientX - v.sx, e.clientY - v.sy) > 5) v.moved = true;
    v.yaw += dx * 0.012; v.vel = dx * 0.012;
    v.pitch = Math.max(-0.75, Math.min(0.2, v.pitch - dy * 0.005));
    v.lastTouch = performance.now();
    redraw();
  }
  function up(e: React.PointerEvent<HTMLDivElement>) {
    const v = view.current; if (!v.dragging) return;
    v.dragging = false; v.lastTouch = performance.now();
    if (v.moved || e.type === "pointercancel") return;
    v.vel = 0;
    const hit = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest("[data-area]")?.getAttribute("data-area");
    if (hit === "all") onSelect("all");
    else if (hit) onSelect(selected === hit ? "all" : (hit as Area));
  }
  function key(e: React.KeyboardEvent<HTMLDivElement>) {
    const v = view.current, k = e.key;
    if (k === "ArrowLeft" || k === "ArrowRight") v.yaw += k === "ArrowLeft" ? -0.3 : 0.3;
    else if (k === "ArrowUp" || k === "ArrowDown") v.pitch = Math.max(-0.75, Math.min(0.2, v.pitch + (k === "ArrowUp" ? -0.1 : 0.1)));
    else if (k === "Escape") return onSelect("all");
    else return;
    e.preventDefault(); v.vel = 0; v.lastTouch = performance.now(); redraw();
  }
  const replay = () => { start.current = performance.now() + 150; view.current.lastTouch = -1e9; redraw(); };

  const v = view.current, s0 = start.current;
  const elapsed = s0 === null ? null : now.current - s0;
  const assembling = elapsed !== null && elapsed < MODEL.total;
  const g = geometry(v.yaw, v.pitch, assembling ? elapsed : null), P = g.P;
  const max = Math.max(0, ...AREAS.map((a) => areas[a.id].score));
  const base = P(0, 432, 0);
  const scanY = 430 - ((now.current / 4200) % 1) * 430;

  return (
    <div ref={box} tabIndex={0} aria-label="Hologram of you. Drag or use the arrow keys to rotate it. Use the area buttons below to look closer."
      className={cn("holo-chamber rounded-xl border border-white/10 outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60", v.dragging && "holo-dragging")}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 font-mono text-[10px] uppercase tracking-[0.2em]">
        <span className="opacity-70">{assembling ? `Materializing ${g.landed}/${MODEL.rings.length}` : `Projection · ${rangeLabel}`}</span>
        <span className="text-right"><span className="block text-sm font-semibold tracking-[0.15em]" style={{ color: CYAN }}>Lv {level}</span><span className="opacity-70">{rank}</span></span>
      </div>
      {["left-2 top-2 border-l border-t", "right-2 top-2 border-r border-t", "left-2 bottom-2 border-b border-l", "right-2 bottom-2 border-b border-r"].map((c) => (
        <span key={c} aria-hidden className={cn("pointer-events-none absolute size-5 border-cyan-300/40", c)} />
      ))}

      <div className="relative mx-auto w-full max-w-[440px] px-2 pt-10">
        <svg viewBox="-75 -24 350 510" className="holo-flicker block h-auto w-full select-none" aria-hidden>
          <defs>
            <linearGradient id="holo-cone" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={CYAN} stopOpacity="0.2" /><stop offset="1" stopColor={CYAN} stopOpacity="0" /></linearGradient>
            <radialGradient id="holo-aura"><stop offset="0" stopColor={CYAN} stopOpacity="0.5" /><stop offset="1" stopColor={CYAN} stopOpacity="0" /></radialGradient>
          </defs>
          <rect x="-75" y="-24" width="350" height="510" fill="transparent" data-area="all" />

          {/* Projector: light cone, aura (brighter the more balanced you are), floor rings, orbits */}
          <polygon points={`${f1(base[0] - 80)},${f1(base[1])} ${f1(base[0] + 80)},${f1(base[1])} 138,-10 62,-10`} fill="url(#holo-cone)" pointerEvents="none" />
          <ellipse cx="100" cy="210" rx={110 + harmony * 40} ry={210 + harmony * 30} fill="url(#holo-aura)" opacity={0.06 + harmony * 0.32} pointerEvents="none" />
          <g pointerEvents="none" fill="none" stroke={CYAN}>
            <path d={circle(P, 432, 86)} strokeOpacity="0.25" strokeWidth="5" />
            <path d={circle(P, 432, 86)} strokeOpacity="0.85" />
            <path d={circle(P, 432, 62)} strokeOpacity="0.45" />
            <path d={circle(P, 432, 38)} strokeOpacity="0.3" fill={CYAN} fillOpacity="0.07" />
            <path d={circle(P, 206, 112, 64)} strokeOpacity="0.3" strokeDasharray="2 9" />
            <path d={circle(P, 96, 78, 64)} strokeOpacity="0.22" strokeDasharray="6 6" />
            {!assembling && !reduce.current && <path d={circle(P, scanY, 58)} strokeOpacity="0.5" strokeWidth="1.2" />}
            <path d={seg(P(0, 14, 0), P(0, 240, 0))} strokeOpacity="0.25" strokeDasharray="1 4" />
          </g>
          <g pointerEvents="none">
            {PARTICLES.map(([x, delay, d], i) => (
              <circle key={i} cx={x} cy={426} r={i % 3 ? 1.2 : 1.8} fill={CYAN} opacity="0" className="holo-particle" style={{ "--delay": `${delay}s`, "--d": `${d}s` } as React.CSSProperties} />
            ))}
          </g>

          {/* The body: back halves faint so you can see through it, front halves bright with a soft glow */}
          {AREAS.map((a) => {
            const st = areas[a.id], lit = st.score > 0, t = max ? st.score / max : 0, on = selected === a.id, k = selected !== "all" && !on ? 0.22 : 1;
            const c = lit ? holoColor(a.hue) : CYAN, o = (lit ? 0.6 + 0.4 * t : 0.3) * k, p = g.areas[a.id];
            return (
              <g key={a.id} fill="none" strokeLinecap="round">
                <path d={p.back} stroke={c} strokeOpacity={o * 0.3} strokeWidth="0.7" pointerEvents="none" />
                <path d={p.front} stroke={c} strokeOpacity={o * (0.16 + 0.2 * t)} strokeWidth={on ? 6 : 4.5} pointerEvents="none" />
                <path d={p.front} stroke={c} strokeOpacity={o} strokeWidth={on ? 1.7 : 1.1} strokeDasharray={lit ? undefined : "2 3"} pointerEvents="none" />
                <path d={p.front + p.back} stroke="transparent" strokeWidth="14" pointerEvents="stroke" data-area={a.id} className="holo-hit" />
              </g>
            );
          })}
          {/* Pieces still flying in */}
          {g.fly && <g fill="none" pointerEvents="none" strokeLinecap="round"><path d={g.fly} stroke={WHITE} strokeOpacity="0.2" strokeWidth="3.5" /><path d={g.fly} stroke={WHITE} strokeOpacity="0.9" strokeWidth="0.9" /></g>}

          {/* Heartbeat: pulses once you have reached out to people */}
          {!assembling && areas.social.score > 0 && (() => { const h = P(...ANCHOR.social); return <circle cx={h[0]} cy={h[1]} r="3.5" fill={holoColor(356, 0.85)} opacity={h[2] > 0 ? 1 : 0.35} className="holo-pulse" pointerEvents="none" />; })()}

          {/* Callouts follow the body as it turns and switch sides with it */}
          <g style={{ opacity: assembling ? 0 : 1, transition: "opacity 0.6s" }}>
            {AREAS.map((a) => {
              const an = P(...ANCHOR[a.id]), right = an[0] >= 100, dir = right ? 1 : -1, lx = right ? 204 : -4, ly = LABEL_Y[a.id];
              const on = selected === a.id, c = holoColor(a.hue, 0.85), op = (selected !== "all" && !on ? 0.3 : 1) * (an[2] > -5 ? 1 : 0.55);
              return (
                <g key={a.id} opacity={op} data-area={a.id} className="holo-hit">
                  <polyline points={`${f1(an[0])},${f1(an[1])} ${lx - 22 * dir},${ly} ${lx},${ly}`} fill="none" stroke={c} strokeOpacity="0.7" strokeWidth="0.8" />
                  <circle cx={an[0]} cy={an[1]} r="2.2" fill={c} />
                  <rect x={right ? lx : lx - 66} y={ly - 13} width="66" height="28" fill="transparent" />
                  <text x={lx + 4 * dir} y={ly - 2} textAnchor={right ? "start" : "end"} fill={c} fontSize="11" fontWeight="600" letterSpacing="1.5" fontFamily="ui-monospace, monospace">{a.label.toUpperCase()}</text>
                  <text x={lx + 4 * dir} y={ly + 11} textAnchor={right ? "start" : "end"} fill={CYAN} fillOpacity="0.75" fontSize="9.5" letterSpacing="1" fontFamily="ui-monospace, monospace">LV {levels[a.id]}</text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* XP and balance */}
      <div className="relative z-10 space-y-1.5 px-5 pb-5 font-mono text-[10px] uppercase tracking-[0.18em]">
        <div className="flex justify-between opacity-75"><span>{xp.toLocaleString("en-US")} XP</span><span>{(nextAt - xp).toLocaleString("en-US")} to Lv {level + 1}</span></div>
        <div className="h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.round(progress * 100)}%`, background: CYAN, boxShadow: `0 0 10px ${CYAN}` }} /></div>
        <div className="flex items-center justify-between gap-2">
          <span className="opacity-60">Aura {Math.round(harmony * 100)}% balanced · drag to rotate</span>
          {hasData && (
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={replay} disabled={assembling}
              className="flex items-center gap-1 rounded px-1.5 py-1 uppercase tracking-[0.18em] opacity-70 transition hover:bg-white/10 hover:opacity-100 disabled:opacity-30">
              <RotateCcw className="size-3" />Reassemble
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
