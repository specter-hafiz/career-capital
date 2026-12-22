"use client";
// Small, dependency-free SVG charts. Conventions: thin marks (bars at most 24px, 4px rounded data-end, square at the
// baseline), 2px surface gaps between stacked segments, hairline solid gridlines, text in text colours (never the
// series colour), a hover/focus readout on every chart, and a table view on every card.
import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChartColumn, Minus, Table2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type Series = { key: string; label: string; color: string };
export type Datum = { label: string; long: string; values: number[] };

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null), [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el); setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Round axis: about four steps of 1, 2, 2.5 or 5 × 10ⁿ. */
export function niceScale(max: number, count = 4) {
  if (!(max > 0)) return { top: 1, ticks: [0, 1] };
  const raw = max / count, p = 10 ** Math.floor(Math.log10(raw)), n = raw / p;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p, top = Math.ceil(max / step - 1e-9) * step;
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => +(i * step).toFixed(10)) };
}

/** Show every k-th axis label so the widest one never touches its neighbour. */
const labelStep = (data: { label: string }[], band: number) => Math.max(1, Math.ceil((Math.max(0, ...data.map((d) => d.label.length)) * 6.4 + 10) / Math.max(1, band)));

const roundTop = (x: number, y: number, w: number, h: number, r = 4) => {
  r = Math.max(0, Math.min(r, h, w / 2));
  return `M${x} ${y + h}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h}Z`;
};

// ---- Readout shown on hover and keyboard focus. Values lead, names follow, keyed by a short line of the series colour.
function Readout({ x, w, title, rows }: { x: number; w: number; title: string; rows: { color: string; value: string; label?: string; strong?: boolean }[] }) {
  const right = x < w / 2;
  return (
    <div role="status" className="pointer-events-none absolute top-0 z-10 min-w-36 max-w-56 rounded-md border bg-card px-3 py-2 text-xs shadow-lg"
      style={right ? { left: Math.min(x + 14, Math.max(0, w - 224)) } : { right: Math.min(w - x + 14, Math.max(0, w - 224)) }}>
      <p className="mb-1 font-medium text-muted-foreground">{title}</p>
      {rows.map((r, i) => (
        <div key={i} className={cn("flex items-center gap-2 py-0.5", r.strong && "mt-1 border-t pt-1.5")}>
          {r.color ? <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: r.color }} /> : <span className="w-3 shrink-0" />}
          <span className="font-semibold tabular-nums text-foreground">{r.value}</span>
          {r.label && <span className="truncate text-muted-foreground">{r.label}</span>}
        </div>
      ))}
    </div>
  );
}

export function Legend({ items, line }: { items: { label: string; color: string }[]; line?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className={line ? "h-0.5 w-3 rounded-full" : "size-2.5 rounded-[3px]"} style={{ background: i.color }} />{i.label}
        </li>
      ))}
    </ul>
  );
}

/** Columns, one per period; several series stack bottom-up in the order given. */
export function Columns({ data, series, format, tick = format, height = 220, reference, ariaLabel }: {
  data: Datum[]; series: Series[]; format: (n: number) => string; tick?: (n: number) => string; height?: number;
  reference?: { value: number; label: string }; ariaLabel: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>(), [hi, setHi] = useState<number | null>(null);
  const totals = data.map((d) => d.values.reduce((a, v) => a + v, 0));
  const { top, ticks } = niceScale(Math.max(0, ...totals, reference?.value ?? 0));
  const L = Math.max(24, Math.max(...ticks.map((t) => tick(t).length)) * 6.6 + 8), R = 6, T = 18, B = 22;
  const plotH = height - T - B, plotW = Math.max(0, w - L - R), n = data.length, band = n ? plotW / n : 0, bw = Math.min(24, Math.max(2, band * 0.62));
  const y = (v: number) => T + plotH - (v / top) * plotH, every = labelStep(data, band);
  const multi = series.length > 1;
  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHi(null)}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={ariaLabel} className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={t === 0 ? 1.25 : 1} />
              <text x={L - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--muted-foreground)" className="tabular-nums">{tick(t)}</text>
            </g>
          ))}
          {hi !== null && <rect x={L + hi * band} y={T} width={band} height={plotH} fill="var(--muted)" opacity="0.7" rx="3" />}
          {data.map((d, i) => {
            const x0 = L + i * band + (band - bw) / 2, parts = d.values.map((v, k) => [v, k] as const).filter(([v]) => v > 0);
            let cum = 0;
            return (
              <g key={i}>
                {parts.map(([v, k], j) => {
                  const y1 = y(cum + v), y0 = y(cum); cum += v;
                  const h = Math.max(0, y0 - y1 - (j > 0 ? 2 : 0));
                  return <path key={k} d={j === parts.length - 1 ? roundTop(x0, y1, bw, h) : `M${x0} ${y1}h${bw}v${h}h${-bw}Z`} fill={series[k].color} />;
                })}
              </g>
            );
          })}
          {reference && reference.value > 0 && (
            <g pointerEvents="none">
              <line x1={L} x2={w - R} y1={y(reference.value)} y2={y(reference.value)} stroke="var(--muted-foreground)" strokeWidth="1.5" strokeDasharray="6 4" />
              <text x={w - R} y={y(reference.value) - 5} textAnchor="end" fontSize="11" fill="var(--muted-foreground)" paintOrder="stroke" stroke="var(--card)" strokeWidth="3">{reference.label} · {format(reference.value)}</text>
            </g>
          )}
          {data.map((d, i) => (n - 1 - i) % every === 0 && (
            <text key={i} x={L + (i + 0.5) * band} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">{d.label}</text>
          ))}
          {data.map((d, i) => (
            <rect key={i} x={L + i * band} y={T} width={band} height={plotH} fill="transparent" tabIndex={0} className="outline-none focus-visible:fill-primary/10"
              aria-label={`${d.long}: ${format(totals[i])}`} onPointerEnter={() => setHi(i)} onFocus={() => setHi(i)} onBlur={() => setHi(null)} />
          ))}
        </svg>
      )}
      {w === 0 && <div style={{ height }} />}
      {hi !== null && data[hi] && (
        <Readout x={L + (hi + 0.5) * band} w={w} title={data[hi].long}
          rows={multi ? [...series.map((s, k) => ({ color: s.color, value: format(data[hi].values[k]), label: s.label })).reverse(), { color: "", value: format(totals[hi]), label: "Total", strong: true }]
            : [{ color: series[0].color, value: format(totals[hi]), label: series[0].label }]} />
      )}
    </div>
  );
}

/** One series over time: a 2px line over a 10% wash, the latest value labelled, a crosshair that snaps to each period. */
export function LineChart({ data, format, tick = format, height = 200, color = "var(--primary)", max, name, ariaLabel }: {
  data: { label: string; long: string; value: number | null }[]; format: (n: number) => string; tick?: (n: number) => string;
  height?: number; color?: string; max?: number; name: string; ariaLabel: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>(), [hi, setHi] = useState<number | null>(null);
  const vals = data.map((d) => d.value).filter((v): v is number => v !== null);
  const { top, ticks } = max ? { top: max, ticks: [0, 0.25, 0.5, 0.75, 1].map((f) => f * max) } : niceScale(Math.max(0, ...vals));
  const L = Math.max(24, Math.max(...ticks.map((t) => tick(t).length)) * 6.6 + 8), R = 10, T = 18, B = 22;
  const plotH = height - T - B, plotW = Math.max(0, w - L - R), n = data.length, band = n ? plotW / n : 0;
  const x = (i: number) => L + (i + 0.5) * band, y = (v: number) => T + plotH - (v / top) * plotH, every = labelStep(data, band);
  // Split into runs of known values, so a period with nothing to measure shows as a gap.
  const runs: number[][] = [];
  data.forEach((d, i) => { if (d.value === null) return; const r = runs[runs.length - 1]; if (r && r[r.length - 1] === i - 1) r.push(i); else runs.push([i]); });
  const last = [...data.keys()].reverse().find((i) => data[i].value !== null);
  const pick = (clientX: number, el: Element) => { const r = el.getBoundingClientRect(); setHi(Math.max(0, Math.min(n - 1, Math.floor((clientX - r.left - L) / Math.max(1, band))))); };
  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHi(null)}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={ariaLabel} className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={t === 0 ? 1.25 : 1} />
              <text x={L - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--muted-foreground)" className="tabular-nums">{tick(t)}</text>
            </g>
          ))}
          {runs.map((r) => {
            const pts = r.map((i) => `${x(i)},${y(data[i].value!)}`);
            return (
              <g key={r[0]}>
                {r.length > 1 && <path d={`M${x(r[0])},${y(0)}L${pts.join("L")}L${x(r[r.length - 1])},${y(0)}Z`} fill={color} opacity="0.1" />}
                {r.length > 1 && <path d={`M${pts.join("L")}`} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
                {r.length === 1 && <circle cx={x(r[0])} cy={y(data[r[0]].value!)} r="3" fill={color} />}
              </g>
            );
          })}
          {hi !== null && <line x1={x(hi)} x2={x(hi)} y1={T} y2={T + plotH} stroke="var(--muted-foreground)" strokeOpacity="0.5" />}
          {last !== undefined && (() => {
            const v = data[last].value!, cx = x(last), cy = y(v), end = cx > w - 60;
            return (
              <g pointerEvents="none">
                <circle cx={cx} cy={cy} r="4.5" fill={color} stroke="var(--card)" strokeWidth="2" />
                <text x={end ? cx - 9 : cx + 9} y={cy - 9} textAnchor={end ? "end" : "start"} fontSize="12" fontWeight="600" fill="var(--foreground)" paintOrder="stroke" stroke="var(--card)" strokeWidth="3">{format(v)}</text>
              </g>
            );
          })()}
          {hi !== null && data[hi]?.value != null && <circle cx={x(hi)} cy={y(data[hi].value!)} r="4.5" fill={color} stroke="var(--card)" strokeWidth="2" pointerEvents="none" />}
          {data.map((d, i) => (n - 1 - i) % every === 0 && <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">{d.label}</text>)}
          <rect x={L} y={T} width={plotW} height={plotH} fill="transparent" tabIndex={0} className="outline-none" aria-label={`${ariaLabel}. Use the arrow keys to read each period.`}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
            onFocus={() => setHi(last ?? n - 1)} onBlur={() => setHi(null)}
            onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setHi((h) => Math.max(0, Math.min(n - 1, (h ?? n - 1) + (e.key === "ArrowLeft" ? -1 : 1)))); } }} />
        </svg>
      )}
      {w === 0 && <div style={{ height }} />}
      {hi !== null && data[hi] && <Readout x={x(hi)} w={w} title={data[hi].long} rows={[{ color, value: data[hi].value === null ? "No data" : format(data[hi].value!), label: name }]} />}
    </div>
  );
}

/** Parts compared with each other: one bar per part on a shared baseline, largest first, value at the tip. */
export function RankedBars({ items, color = "var(--primary)", max }: {
  items: { key: string; label: string; value: number; display: string; detail?: string; swatch?: string }[]; color?: string; max?: number;
}) {
  const top = max ?? Math.max(1e-9, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.key} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm" title={i.detail ? `${i.label}: ${i.display} · ${i.detail}` : `${i.label}: ${i.display}`}>
          <span className="flex min-w-0 items-center gap-1.5">{i.swatch && <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: i.swatch }} />}<span className="truncate">{i.label}</span></span>
          <span className="h-3"><span className="block h-full rounded-r-[4px] transition-all duration-500" style={{ width: `${Math.max(i.value > 0 ? 1.5 : 0, (i.value / top) * 100)}%`, background: color }} /></span>
          <span className="text-right text-xs font-medium tabular-nums">{i.display}</span>
        </li>
      ))}
    </ul>
  );
}

/** One whole split into parts, read at a glance: each part a block, its share printed inside where it fits. */
export function SegmentedBar({ parts, format }: { parts: { key: string; label: string; value: number; color: string; ink: string }[]; format: (n: number) => string }) {
  const [ref, w] = useWidth<HTMLDivElement>(), [hi, setHi] = useState<string | null>(null);
  const shown = parts.filter((p) => p.value > 0), total = shown.reduce((a, p) => a + p.value, 0), room = Math.max(0, w - 2 * (shown.length - 1));
  const cur = shown.find((p) => p.key === hi);
  const pct = (v: number) => `${Math.round((v / total) * 100)}%`;
  return (
    <div className="space-y-3">
      <div ref={ref} className="flex h-7 gap-0.5" role="img" aria-label={shown.map((p) => `${p.label} ${pct(p.value)}`).join(", ")} onPointerLeave={() => setHi(null)}>
        {shown.map((p) => {
          const px = (room * p.value) / total;
          return (
            <div key={p.key} tabIndex={0} aria-label={`${p.label}: ${format(p.value)}, ${pct(p.value)}`} onPointerEnter={() => setHi(p.key)} onFocus={() => setHi(p.key)} onBlur={() => setHi(null)}
              className={cn("flex min-w-0 items-center rounded-[4px] px-2 text-xs font-semibold outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-foreground/40", hi && hi !== p.key && "opacity-50")}
              style={{ flex: `${p.value} 1 0`, background: p.color, color: p.ink }}>
              {px >= 40 && <span className="tabular-nums">{pct(p.value)}</span>}
            </div>
          );
        })}
      </div>
      <p className="h-4 text-xs text-muted-foreground" aria-live="polite">{cur ? <><span className="font-semibold text-foreground">{format(cur.value)}</span> · {cur.label} · {pct(cur.value)}</> : "Hover or focus a block for its figures."}</p>
      <Legend items={shown.map((p) => ({ label: p.label, color: p.color }))} />
    </div>
  );
}

export function Sparkline({ values, height = 34 }: { values: (number | null)[]; height?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const known = values.map((v, i) => [v, i] as const).filter((p): p is readonly [number, number] => p[0] !== null);
  const max = Math.max(1e-9, ...known.map(([v]) => v)), n = values.length;
  const x = (i: number) => (n > 1 ? 4 + (i / (n - 1)) * (w - 8) : w / 2), y = (v: number) => height - 4 - (v / max) * (height - 8);
  const last = known[known.length - 1];
  return (
    <div ref={ref} aria-hidden>
      {w > 0 && known.length > 0 && (
        <svg width={w} height={height} className="block overflow-visible">
          <path d={`M${known.map(([v, i]) => `${x(i)},${y(v)}`).join("L")}`} fill="none" stroke="var(--muted-foreground)" strokeOpacity="0.55" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(last[1])} cy={y(last[0])} r="3.5" fill="var(--primary)" stroke="var(--card)" strokeWidth="2" />
        </svg>
      )}
      {(w === 0 || !known.length) && <div style={{ height }} />}
    </div>
  );
}

/** Signed change against the previous period; the colour says whether that direction is good. */
export function Delta({ value, label, period, upIsGood = true }: { value: number | null; label: string; period: string; upIsGood?: boolean }) {
  if (value === null || Math.abs(value) < 1e-9) return <p className="flex items-center gap-1 text-xs text-muted-foreground"><Minus className="size-3.5" />{value === null ? `Nothing to compare in the ${period}` : `No change vs ${period}`}</p>;
  const up = value > 0, good = up === upIsGood, Icon = up ? ArrowUpRight : ArrowDownRight;
  return <p className={cn("flex items-center gap-1 text-xs font-medium", good ? "text-ok" : "text-destructive")}><Icon className="size-3.5 shrink-0" /><span>{label} <span className="font-normal text-muted-foreground">vs {period}</span></span></p>;
}

export function StatTile({ icon: Icon, label, value, delta, spark, hint }: { icon: typeof Minus; label: string; value: string; delta: React.ReactNode; spark: (number | null)[]; hint?: string }) {
  return (
    <Card className="h-full"><CardContent className="flex h-full flex-col gap-1.5">
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4" />{label}</p>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      {delta}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-auto pt-1"><Sparkline values={spark} /></div>
    </CardContent></Card>
  );
}

export type TableData = { columns: string[]; rows: (string | number)[][] };

/** A chart with its table twin: every value can be read without the chart. */
export function ChartCard({ title, subtitle, table, children, className, legend }: { title: string; subtitle?: React.ReactNode; table?: TableData; children: React.ReactNode; className?: string; legend?: React.ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card className={cn("min-w-0", className)}><CardContent className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {table && (
          <button onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
            {asTable ? <><ChartColumn className="size-3.5" />Chart</> : <><Table2 className="size-3.5" />Table</>}
          </button>
        )}
      </div>
      {!asTable && legend}
      {asTable && table ? (
        <div className="max-h-72 overflow-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted text-xs text-muted-foreground"><tr>{table.columns.map((c, i) => <th key={c} className={cn("px-3 py-2 font-medium", i ? "text-right" : "text-left")}>{c}</th>)}</tr></thead>
            <tbody className="divide-y">{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={cn("px-3 py-1.5", j ? "text-right tabular-nums" : "text-left")}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
    </CardContent></Card>
  );
}
