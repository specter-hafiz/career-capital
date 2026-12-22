"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget), creds = { email: String(f.get("email")), password: String(f.get("password")) };
    const sb = createClient();
    const { data, error } = mode === "in" ? await sb.auth.signInWithPassword(creds) : await sb.auth.signUp({ ...creds, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (mode === "up" && !data.session) return setMsg("Check your email to confirm your account, then sign in.");
    router.replace("/"); router.refresh();
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <Card className="w-full max-w-sm">
        <CardContent className="space-y-5 py-8">
          <div className="space-y-1">
            <Target className="size-6 text-primary" />
            <h1 className="text-xl font-semibold">{mode === "in" ? "Sign in to Career Capital" : "Create your account"}</h1>
            <p className="text-sm text-muted-foreground">Your goals and progress stay private to you.</p>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <Input name="email" type="email" placeholder="Email" autoComplete="email" required />
            <Input name="password" type="password" placeholder="Password (6+ characters)" minLength={6} autoComplete={mode === "in" ? "current-password" : "new-password"} required />
            {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
            <Button className="w-full" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</Button>
          </form>
          <button className="text-sm text-muted-foreground hover:text-foreground" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }}>
            {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
