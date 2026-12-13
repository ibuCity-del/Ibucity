# Connectly

An original, Facebook-inspired social networking web app.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` using your Supabase project settings. Never use a service-role key in frontend code.

## Supabase setup

1. Create a Supabase project.
2. Copy the Project URL and publishable/anon key into your environment variables.
3. Run `supabase/schema.sql` in the Supabase SQL Editor.
4. Enable email authentication in Supabase Authentication settings.
5. Configure local and deployed site URLs in Supabase Authentication URL settings.

## Current milestone

- Responsive social feed interface
- Supabase email sign-up and sign-in UI
- Persistent auth session handling
- Initial SQL schema for profiles, posts, comments, and likes
- Row Level Security policies for user-owned data

The feed still contains demo posts and browser-only interactions. The next milestone will connect posts, comments, and likes to the database. Stories, messaging, media uploads, friend connections, and notifications are not implemented yet.

## Security

The SQL enables Row Level Security. Review policies before launch and add abuse reporting, moderation, rate limits, privacy settings, and account deletion flows before production. Never commit real credentials.
