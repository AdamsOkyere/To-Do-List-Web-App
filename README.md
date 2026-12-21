# To-Do List Web App

A responsive, account-based to-do application built with HTML, CSS, and JavaScript. Supabase provides authentication, PostgreSQL storage, and Row Level Security; Vercel hosts the application.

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

Execute [supabase/schema.sql](/supabase/schema.sql) in the SQL editor. Confirm RLS is enabled for `lists` and `items`. Authentication redirects may be left to the default; this app handles sessions in-browser.

## Test account

A test account cannot be created in source because Supabase project credentials and account creation are external. After deploying your project, create one in Supabase or use the sign-up page, then run `supabase/test-account.sql` after replacing `<test-user-id>` and optionally `<test password>` (passwords must be created through Supabase Auth, not SQL). The live deployment deliverable requires project owner credentials.

## Known issues

- Live deployment and a test account require access to an actual Supabase project and Vercel account.
- Email confirmation, if enabled in Supabase, may require confirmation before sign-in.
