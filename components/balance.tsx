"use client";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import { areaColor } from "@/lib/areas";
import type { useAreaScores } from "@/lib/areas";

type Scores = ReturnType<typeof useAreaScores>;

export function BalanceWheel({ areas }: { areas: Scores["areas"] }) {
  const data = areas.map((a) => ({ name: a.label, score: +a.score.toFixed(1) }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="var(--border)" />
        <PolarAngleAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
        <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v) => [`${v} pts`, "Effort"]} />
        <Radar dataKey="score" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.3} isAnimationActive={false} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export function BalanceBars({ areas }: { areas: Scores["areas"] }) {
  const max = Math.max(1, ...areas.map((a) => a.score));
  return (
    <ul className="space-y-3">
      {areas.map((a) => (
        <li key={a.id} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-medium"><a.icon className="size-4" style={{ color: areaColor(a.hue) }} />{a.label}</span>
            <span className="text-xs text-muted-foreground">{a.hours.toFixed(1)} h · {a.checkins} check-ins</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full transition-all" style={{ width: `${(a.score / max) * 100}%`, background: areaColor(a.hue) }} /></div>
        </li>
      ))}
    </ul>
  );
}
