"use client";
import { MessageCircle, Phone, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWrite } from "@/lib/data";
import { addDays, type Person } from "@/lib/people-calc";

const ACTIONS = [
  { kind: "message", label: "Message", past: "messaged", icon: MessageCircle },
  { kind: "call", label: "Call", past: "called", icon: Phone },
  { kind: "meet", label: "Met up", past: "met up with", icon: Users },
] as const;

/** One-tap "I reached out". Compact mode shows icons only (used on the Today page). */
export function ReachButtons({ person, today, compact, snooze }: { person: Person; today: string; compact?: boolean; snooze?: boolean }) {
  const I = useWrite("interactions"), P = useWrite("people");
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`Log contact with ${person.name}`}>
      {ACTIONS.map((a) => (
        <Button key={a.kind} size={compact ? "icon" : "sm"} variant="outline" disabled={I.insert.isPending} aria-label={`I ${a.past} ${person.name}`} title={`I ${a.past} ${person.name}`}
          onClick={() => I.insert.mutate({ person_id: person.id, happened_on: today, kind: a.kind })}><a.icon />{!compact && a.label}</Button>
      ))}
      {snooze && <Button size="sm" variant="ghost" aria-label={`Snooze ${person.name} for 3 days`} onClick={() => P.update.mutate({ id: person.id, snoozed_until: addDays(today, 3) })}>Snooze 3d</Button>}
    </div>
  );
}
