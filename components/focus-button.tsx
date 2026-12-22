"use client";
import { Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCapacity } from "@/lib/capacity";
import { useTimer } from "@/lib/timer";

/** Start a focus session on a card. Only one session runs at a time. */
export function FocusButton({ card, iconOnly, large }: { card: { id: string; title: string }; iconOnly?: boolean; large?: boolean }) {
  const { timer, start } = useTimer(), cap = useCapacity();
  const active = timer?.cardId === card.id, other = !!timer && !active;
  const label = active ? "Focusing now" : other ? "Finish the current session first" : `Start a ${cap.focusMin} minute focus session on ${card.title}`;
  return (
    <Button size={iconOnly ? "icon" : large ? "lg" : "sm"} variant={active ? "default" : "outline"} disabled={active || other} aria-label={label} title={label} onClick={() => start(card, cap.focusMin)}>
      <Timer />{!iconOnly && (active ? "Focusing" : "Focus")}
    </Button>
  );
}
