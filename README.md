# Career Capital

Goals, cards and effort tracking. Next.js 15, Tailwind v4, TanStack Query, shadcn-style components, Lucide, Supabase (auth + Postgres with row-level security).

## Setup
1. Create a Supabase project. Run `supabase/schema.sql` in the SQL editor.
2. Authentication → Providers: keep Email on. For quick local use, turn off "Confirm email". Otherwise add `http://localhost:3000/auth/callback` to Redirect URLs.
3. `cp .env.example .env.local` and fill in the URL and anon key (Project settings → API). `ANTHROPIC_API_KEY` is optional and enables the AI review.
4. `npm install && npm run dev`

## Notes
- Every user sees only their own rows (RLS). Teams or shared boards would need a `team_id` and updated policies.
- Theme: light, dark or system via the toggle. Change colors in `app/globals.css`; set `data-accent="violet"` or `"amber"` on `<html>` for alternate accents.
- Add more shadcn components with `npx shadcn@latest add dialog` etc. (`components.json` is included).
