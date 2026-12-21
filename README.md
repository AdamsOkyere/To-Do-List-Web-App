# To-Do List Web App

A responsive, account-based to-do application built with HTML, CSS, and JavaScript. Supabase provides authentication, PostgreSQL storage, and Row Level Security; Vercel hosts the application.

Features include due dates and overdue highlighting, drag-and-drop/keyboard reordering, All/Open/Done filters, clearing completed tasks, email password reset, list sharing, dark mode, and accessible controls.

Repository: https://github.com/AdamsOkyere/To-Do-List-Web-App

## Live deployment

https://to-do-list-web-app-sandy.vercel.app

## Local setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL editor. It creates tables and RLS policies.
3. In Supabase, enable Email auth under **Authentication > Providers**.
4. Install [Vercel CLI](https://vercel.com/docs/cli): `npm install -g vercel`.
5. Copy `.env.example` to `.env.local` and set:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
6. Run `vercel dev`.
7. Open the local URL printed by Vercel.

For hosted Vercel deployment, set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Project Settings > Environment Variables, then deploy with `vercel --prod`. The anon key is a public browser key; never add a service-role key to Vercel environment variables or repository files.

## Supabase setup

Execute [supabase/schema.sql](/supabase/schema.sql) in the SQL editor. Confirm RLS is enabled for `lists`, `items`, `list_members`, and `profiles`. In Supabase Authentication URL Configuration, add your local and deployed origins to allowed redirect URLs for password reset. Authentication redirects may be left to the default; this app handles sessions in-browser.

## Test account

Judges can use:

- Email: `oppongamanor@gmail.com`
- Password: `Adam4242.`

The account is seeded with a public judge-facing "Judge Demo" list containing one open task and one completed task. This is a test account, not a production account; do not use it for sensitive data.

## Known issues

- The expanded `supabase/schema.sql` must be executed in the project's SQL editor before due dates, reordering, sharing, and profile features are fully available. Until applied, the live app retains core CRUD compatibility but reports schema requirements for those stretch features.
- Full two-account RLS verification is pending: the project signup email rate limit prevented creating an additional account during QA. Authenticated direct API testing did confirm a forged `user_id` insert is rejected by RLS (403).
- Public signup from the live project was rate-limited by Supabase email sending during verification.
- Email confirmation, if enabled in Supabase, may require confirmation before sign-in.
