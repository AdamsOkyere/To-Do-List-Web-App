# To-Do List Web App

A responsive, account-based to-do application built with HTML, CSS, and JavaScript. Supabase provides authentication, PostgreSQL storage, and Row Level Security; Vercel hosts the application.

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

Execute [supabase/schema.sql](/supabase/schema.sql) in the SQL editor. Confirm RLS is enabled for `lists` and `items`. Authentication redirects may be left to the default; this app handles sessions in-browser.

## Test account

A usable public test-account email/password was not available during final verification. Supabase project owner credentials and a test-account password are required to create or verify a judge account and seed its lists/items. Do not put a Supabase service-role key in this repository or in Vercel environment variables.

One account email supplied for review was `ibrahimoppong72@gmail.com`, but no password was provided or confirmed, so it cannot be documented as a working test account.

## Known issues

- Live test-account sign-in, cross-account RLS, cross-device persistence, and seeded-data verification remain pending because no working test-account password was provided.
- Public signup from the live project was rate-limited by Supabase email sending during verification.
- Email confirmation, if enabled in Supabase, may require confirmation before sign-in.
