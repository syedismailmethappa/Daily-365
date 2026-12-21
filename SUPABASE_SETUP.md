# Supabase setup and GitHub Pages deployment

## 1. Create a Supabase project

Create a project in Supabase, then open **Project Settings → API** and copy the project URL and the public anon/publishable key. Do not use the service-role or secret key in this frontend.

For local development, copy `.env.example` to `.env.local` and fill in:

```text
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

Environment values prefixed with `VITE_` are included in the browser bundle. The anon/publishable key is intended to be public; access to user data must be protected by authentication and Row Level Security.

## 2. Create the profile table and RLS policies

In the Supabase SQL Editor, run [`supabase/profiles.sql`](./supabase/profiles.sql). It creates the profile table, enables RLS, restricts reads and updates to the matching authenticated user, and creates a profile row when a user signs up.

## 3. Configure authentication URLs

In **Authentication → URL Configuration**:

- Set **Site URL** to `https://syedismailmethappa.github.io/mohammed/`.
- Add these **Redirect URLs**:
  - `https://syedismailmethappa.github.io/mohammed/**`
  - `http://localhost:5173/**`

Enable email confirmation under **Authentication → Providers → Email**. Verification redirects to the login page; password reset redirects to the reset form. If sign-in reports an unconfirmed email, use the login page's resend link and confirm the newest email before trying again.

## 4. Configure GitHub Actions

In the GitHub repository, open **Settings → Secrets and variables → Actions** and add these repository secrets:

- `VITE_SUPABASE_URL` — the Supabase project URL.
- `VITE_SUPABASE_ANON_KEY` — the Supabase public anon/publishable key.

The workflow builds the app with these values. They are public in the final browser bundle; never add a service-role or secret key. Push to `main` or run **Deploy to GitHub Pages** from the Actions tab to publish.

Vite is configured for the repository path `/mohammed/`. The deployment workflow also copies the built entry point to `404.html`, allowing GitHub Pages to serve React Router routes on refresh.

## 5. Run and verify locally

```powershell
npm install
npm run dev
```

Open `http://localhost:5173/mohammed/login`. Test email signup and verification, sign-in, password reset and update, dashboard refresh, and sign-out using your own Supabase project. Without the environment values, the UI reports that authentication is not configured and auth actions remain disabled.
