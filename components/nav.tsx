"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, CalendarCheck, Flame, Flag, KanbanSquare, LogOut, MoreHorizontal, Moon, ScanFace, Sun, Sunrise, Target, Users, Wallet } from "lucide-react";
import { AccentPicker } from "@/components/accent-picker";
import { FocusBar } from "@/components/focus-bar";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { pep, useHabits } from "@/lib/habits";
import { usePeople } from "@/lib/people";
import { cn } from "@/lib/utils";

const TODAY = { href: "/", label: "Today", icon: Sunrise }, GOALS = { href: "/goals", label: "Goals", icon: Flag }, BOARD = { href: "/board", label: "Board", icon: KanbanSquare };
const HABITS = { href: "/habits", label: "Habits", icon: CalendarCheck }, MONEY = { href: "/money", label: "Money", icon: Wallet }, PEOPLE = { href: "/people", label: "People", icon: Users };
const DASH = { href: "/dashboard", label: "Dashboard", icon: BarChart3 }, ME = { href: "/me", label: "Me", icon: ScanFace };
// Grouped so the list reads as three clear areas instead of one long column.
const groups = [{ label: "Plan", items: [TODAY, GOALS, BOARD] }, { label: "Track", items: [HABITS, MONEY, PEOPLE] }, { label: "Review", items: [ME, DASH] }];
const tabs = [TODAY, GOALS, HABITS, MONEY], more = [ME, BOARD, PEOPLE, DASH];
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

function useSignOut() {
  const router = useRouter(), qc = useQueryClient();
  return async () => { await createClient().auth.signOut(); qc.clear(); router.replace("/login"); };
}

function ThemeButton({ label }: { label?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button variant="ghost" size={label ? "default" : "icon"} className={label ? "flex-1 justify-start" : ""} aria-label="Toggle theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun className="hidden dark:block" /><Moon className="dark:hidden" />{label && <span className="hidden dark:inline">Light mode</span>}{label && <span className="dark:hidden">Dark mode</span>}
    </Button>
  );
}

/** Today's progress, always in view: the motivation panel. */
function TodayCard() {
  const { build, done, bestStreak, streakLabel, loading, error } = useHabits();
  if (loading || error) return null;
  if (!build.length && !bestStreak) return (
    <Link href="/habits" className="block rounded-lg border border-dashed p-3 text-sm text-muted-foreground hover:bg-muted">
      <span className="font-medium text-foreground">Build your first habit</span><br />Check it off daily and watch the streak grow.
    </Link>
  );
  const pct = build.length ? (done / build.length) * 100 : 0;
  return (
    <Link href="/habits" className="block space-y-2 rounded-lg border bg-muted/50 p-3 hover:bg-muted">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground"><span>Today</span><span>{done}/{build.length} habits</span></div>
      <div className="h-1.5 rounded-full bg-border"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>
      <div className="flex items-center gap-1.5 text-sm font-semibold"><Flame className={cn("size-4", bestStreak ? "text-warn" : "text-muted-foreground")} />{streakLabel}</div>
      <p className="text-xs text-muted-foreground">{pep(done, build.length, bestStreak)}</p>
    </Link>
  );
}

function Email() {
  const [email, setEmail] = useState("");
  useEffect(() => { createClient().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); }, []);
  return email ? <p className="truncate px-3 text-xs text-muted-foreground" title={email}>{email}</p> : null;
}

export function Nav() {
  const path = usePathname(), signOut = useSignOut(), [menu, setMenu] = useState(false);
  const { build, done } = useHabits();
  const left = build.length - done, dueCount = usePeople().due.length;
  const badge = (href: string) => (href === "/habits" ? left : href === "/people" ? dueCount : 0);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  const moreActive = more.some((l) => isActive(path, l.href));
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col gap-5 border-r bg-card px-4 py-5 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-2 text-lg font-semibold tracking-tight">
          <span className="grid size-8 place-items-center rounded-lg text-primary-foreground shadow-sm" style={{ background: "linear-gradient(135deg, var(--primary), color-mix(in oklch, var(--primary) 55%, white))" }}><Target className="size-5" /></span>Career Capital
        </Link>
        <nav className="flex flex-col gap-4 overflow-y-auto" aria-label="Main">
          {groups.map((g) => (
            <div key={g.label} className="flex flex-col gap-0.5">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">{g.label}</p>
              {g.items.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} aria-current={isActive(path, href) ? "page" : undefined}
                  className={cn("relative flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", isActive(path, href) && "bg-primary/10 font-medium text-primary hover:bg-primary/10 hover:text-primary")}>
                  {isActive(path, href) && <span aria-hidden className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary" />}
                  <Icon className="size-4" />{label}
                  {badge(href) > 0 && <span className="ml-auto rounded-full bg-primary px-2 text-xs font-medium text-primary-foreground">{badge(href)}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <FocusBar variant="side" />
          <TodayCard />
          <div className="space-y-1 border-t pt-3">
            <Email />
            <AccentPicker />
            <div className="flex"><ThemeButton label /></div>
            <Button variant="ghost" className="w-full justify-start" onClick={signOut}><LogOut />Sign out</Button>
          </div>
        </div>
      </aside>

      {/* Phone/tablet: slim top bar and bottom tabs, with the rest under More */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold"><Target className="size-5 text-primary" />Career Capital</Link>
        <div className="ml-auto flex"><ThemeButton /><Button variant="ghost" size="icon" aria-label="Sign out" onClick={signOut}><LogOut /></Button></div>
      </header>
      <div className="sticky top-14 z-20 lg:hidden"><FocusBar variant="top" /></div>
      {menu && <button aria-label="Close menu" className="fixed inset-0 z-20 bg-black/20 lg:hidden" onClick={() => setMenu(false)} />}
      {menu && (
        <div role="dialog" aria-label="More" className="animate-rise fixed inset-x-3 bottom-[4.5rem] z-30 rounded-xl border bg-card p-2 shadow-lg lg:hidden">
          {more.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-md px-3 py-3 text-sm", isActive(path, href) ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted")}>
              <Icon className="size-4" />{label}{badge(href) > 0 && <span className="ml-auto rounded-full bg-primary px-2 text-xs font-medium text-primary-foreground">{badge(href)}</span>}
            </Link>
          ))}
          <div className="mt-1 border-t pt-2"><AccentPicker /></div>
        </div>
      )}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {tabs.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isActive(path, href) ? "page" : undefined}
            className={cn("relative flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground", isActive(path, href) && "font-medium text-primary")}>
            <Icon className="size-5" />{label}
            {badge(href) > 0 && <span className="absolute right-[calc(50%-1.3rem)] top-1 grid size-4 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">{badge(href)}</span>}
          </Link>
        ))}
        <button aria-expanded={menu} aria-haspopup="dialog" onClick={() => setMenu((v) => !v)} className={cn("relative flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground", (menu || moreActive) && "font-medium text-primary")}>
          <MoreHorizontal className="size-5" />More
          {dueCount > 0 && <span className="absolute right-[calc(50%-1.1rem)] top-2 size-2 rounded-full bg-primary" />}
        </button>
      </nav>
    </>
  );
}
