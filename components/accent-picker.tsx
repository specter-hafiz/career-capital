"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const ACCENTS = [
  { id: "teal", label: "Teal", color: "oklch(0.5 0.09 185)" },
  { id: "blue", label: "Blue", color: "oklch(0.55 0.16 250)" },
  { id: "violet", label: "Violet", color: "oklch(0.55 0.18 290)" },
  { id: "rose", label: "Rose", color: "oklch(0.58 0.19 10)" },
  { id: "amber", label: "Amber", color: "oklch(0.72 0.16 70)" },
];
const KEY = "steady.accent";
const apply = (id: string) => { if (id === "teal") document.documentElement.removeAttribute("data-accent"); else document.documentElement.dataset.accent = id; };

/** Pick the colour that feels right today. It is remembered on this device. */
export function AccentPicker() {
  const [cur, setCur] = useState("teal");
  useEffect(() => { try { const a = localStorage.getItem(KEY) ?? "teal"; setCur(a); apply(a); } catch { /* storage may be blocked */ } }, []);
  return (
    <div role="radiogroup" aria-label="Accent colour" className="flex items-center gap-2 px-3 py-1">
      <span className="text-xs text-muted-foreground">Colour</span>
      {ACCENTS.map((a) => (
        <button key={a.id} role="radio" aria-checked={cur === a.id} aria-label={a.label} title={a.label}
          onClick={() => { setCur(a.id); apply(a.id); try { localStorage.setItem(KEY, a.id); } catch { /* ignore */ } }}
          className={cn("size-5 rounded-full ring-offset-2 ring-offset-card transition hover:scale-110", cur === a.id && "ring-2 ring-foreground/60")} style={{ background: a.color }} />
      ))}
    </div>
  );
}
