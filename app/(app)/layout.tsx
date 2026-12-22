import { Nav } from "@/components/nav";
import { TimerProvider } from "@/lib/timer";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <TimerProvider>
      <div className="min-h-screen lg:pl-64">
        <Nav />
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 lg:px-8 lg:pb-16 lg:pt-10">{children}</main>
      </div>
    </TimerProvider>
  );
}
