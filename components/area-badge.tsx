import { AREAS, areaColor, areaInfo, areaVar, type Area } from "@/lib/areas";

/** A soft wash of the area's colour behind ordinary text: the icon carries the colour, the words stay readable. */
export const areaTint = (a: Area) => ({ background: `color-mix(in oklch, ${areaVar(a)} 16%, transparent)` });

export function AreaBadge({ area }: { area: Area | null | undefined }) {
  if (!area) return null;
  const a = areaInfo(area);
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium" style={areaTint(a.id)}>
      <a.icon className="size-3" style={{ color: areaVar(a.id) }} />{a.label}
    </span>
  );
}

export const AreaOptions = () => <><option value="">No area</option>{AREAS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</>;
export { areaColor };
