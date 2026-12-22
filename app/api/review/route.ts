import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ text: "Add ANTHROPIC_API_KEY to enable the AI review." });
  const snapshot = await req.json();
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-sonnet-5-5", max_tokens: 600,
      messages: [{ role: "user", content: "You are a direct but kind accountability coach. Using this JSON, reply in plain text under 220 words: a one-sentence verdict, which goals are drifting and why, what to defer or drop, and the 3 best actions this week with minutes each. No markdown.\n" + JSON.stringify(snapshot) }],
    }),
  });
  const j = await r.json();
  return Response.json({ text: j.content?.[0]?.text ?? "Review unavailable right now." });
}
