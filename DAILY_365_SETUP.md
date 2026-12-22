# Daily 365 — Deployment & Security Setup Guide

**Daily 365** (*Every Day Counts.*) runs on React + Vite with Supabase Authentication, PostgreSQL + Row Level Security, and server-side Supabase Edge Functions for Brevo transactional emails and employee onboarding.

## 1. Frontend Environment Variables

Set these public client variables in your hosting environment (or `.env.local` for local dev):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

Never place `SUPABASE_SERVICE_ROLE_KEY` or `BREVO_API_KEY` in Vite environment variables or browser code.

## 2. Database Migration & RLS Policies

Open **Supabase Dashboard → SQL Editor** and run:

1. `supabase/migrations/20261221000001_daily365_schema.sql`

This migration safely upgrades the existing `profiles` table and creates:
- `departments`
- `work_schedules`
- `company_settings`
- `holidays`
- `attendance` (UTC timestamps, unique per employee/day, overnight shift safe)
- `leave_requests` (overlap validated)
- `notifications`
- `audit_logs` (immutable, admin read-only)
- Atomic RPC functions: `employee_check_in`, `employee_check_out`, `admin_upsert_attendance`, `submit_leave_request`, `review_leave_request`
- Row Level Security policies and privilege-escalation protection trigger

## 3. Promote Your First Admin Account

After signing up with your admin email through `/signup` (or creating the user in Supabase Auth), run this once in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin', employment_status = 'active'
where lower(email) = 'your-admin-email@company.com';
```

All subsequent signups are always assigned the `employee` role by the database trigger.

## 4. Deploy Supabase Edge Functions (Brevo & Employee Invites)

Set your server-side secrets once using the Supabase CLI:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF

supabase secrets set \
  BREVO_API_KEY=your_brevo_api_key \
  BREVO_SENDER_EMAIL=noreply@yourcompany.com \
  BREVO_SENDER_NAME="Daily 365" \
  APP_URL=https://syedismailmethappa.github.io/mohammed

supabase functions deploy send-email
supabase functions deploy invite-employee
```

Note: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by Supabase inside Edge Functions.

## 5. GitHub Pages & GitHub Actions Deployment

In your GitHub repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.

Then go to **Settings → Secrets and variables → Actions** and add these **Repository secrets**:

| Secret | Used by | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `deploy.yml` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | `deploy.yml` | Your public Supabase anon/publishable key |
| `SUPABASE_ACCESS_TOKEN` | `supabase-functions.yml` | Optional — Supabase personal access token for automated Edge Function deploys |
| `SUPABASE_PROJECT_REF` | `supabase-functions.yml` | Optional — your Supabase project reference ID |

Optional **Repository variable** (under the **Variables** tab):
- `VITE_BASE_PATH` — defaults to `/mohammed/`. Change to `/` if using a custom domain.

Workflows included:
- `.github/workflows/deploy.yml` — builds Daily 365 on every push to `main`, adds `404.html` and `.nojekyll` for React Router refresh support, and publishes to GitHub Pages.
- `.github/workflows/supabase-functions.yml` — deploys `send-email` and `invite-employee` Edge Functions when files in `supabase/functions/**` change or when triggered manually.

For manual GitHub Pages deployment from your computer:

```bash
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co \
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY \
npm run deploy
```

## 6. Authentication URL Configuration

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `https://syedismailmethappa.github.io/mohammed/`
- **Redirect URLs**:
  - `https://syedismailmethappa.github.io/mohammed/**`
  - `http://localhost:3000/**`

## 7. Security Verification Checklist

- Direct `INSERT`/`UPDATE`/`DELETE` on `attendance` is blocked for employees; check-in and check-out execute atomically inside `SECURITY DEFINER` RPCs using server `now()` in UTC.
- Employees cannot change their own `role`, `employment_status`, `employee_id`, `department_id`, `designation`, `joining_date`, or `work_schedule_id` (enforced by database trigger `trg_prevent_profile_escalation`).
- `send-email` verifies the caller JWT and prevents employees from relaying arbitrary emails (employees can only notify active admins on `leave_submitted`).
- `invite-employee` verifies active admin role before invoking `auth.admin.inviteUserByEmail`.
- CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`).
- Email HTML templates escape user-provided fields and validate `http(s)` links.
