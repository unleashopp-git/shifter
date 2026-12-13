# Shift Manager – stages 1–5 (auth, settings, submissions, draft, coverage)

Next.js 16 (App Router, TypeScript, Tailwind 4) + Supabase (Postgres, Auth, RLS).
Hebrew, RTL, font Heebo. Copy lives in `src/messages/he.ts`.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   | Variable | Where in the Supabase dashboard |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | **Connect** button, or Project Settings → Data API → Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key (`sb_publishable_…`; the legacy `anon` key also works) |
   | `SUPABASE_SECRET_KEY` | Project Settings → API Keys → Secret key (`sb_secret_…`; the legacy `service_role` key also works). Server only. |
   | `NEXT_PUBLIC_SITE_URL` | Your site: `http://localhost:3000` locally, the Vercel URL in production |
3. Database: SQL Editor → New query → paste each file in `supabase/migrations/` in order (0001 → 0004) → Run.
4. Auth settings (Authentication in the dashboard):
   - **Sign In / Providers → Email**: keep Email enabled. Turn **off** "Allow new users to sign up" (invite-only).
     "Email OTP Expiration" is the link lifetime; Supabase allows at most 86400 s (24 h), so invite links last 24 h, not 7 days. Managers can resend from the edit-user screen.
   - **URL Configuration**: Site URL = your `NEXT_PUBLIC_SITE_URL`. Add `http://localhost:3000/**` and your production URL + `/**` to Redirect URLs.
   - **Emails → Templates**: point the links at `/auth/confirm` (server-side token check):
     - Invite user: `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite">בחירת סיסמה</a>`
     - Reset password: `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">איפוס סיסמה</a>`
     - Change email address: `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change">אישור כתובת חדשה</a>`
   - **SMTP**: Supabase's built-in mailer only sends a few emails an hour, and only to your project's team members. Before inviting real reps, set custom SMTP (e.g. Resend: host `smtp.resend.com`, port 465, user `resend`, password = a Resend API key).
5. First admin: Authentication → Users → **Add user** → Create new user (your email + password, tick Auto Confirm). Then in SQL Editor:
   ```sql
   update public.profiles set role = 'admin', status = 'active', full_name = 'השם שלך'
   where email = 'you@example.com';
   ```
6. `npm run dev` → http://localhost:3000, sign in, invite users from **משתמשים**.

## What's here

| Route | Who | |
|---|---|---|
| `/login` | everyone | sign in, forgot password, "stay signed in" |
| `/auth/confirm` | email links | verifies invite / reset / email-change tokens |
| `/set-password` | invited or resetting | password rules: 8+ chars, letter + digit, match |
| `/profile` | everyone | name, phone, email (confirmed by link), password, notifications; fixed hours read-only |
| `/users` | manager, admin | list with search/filters + invite |
| `/users/[id]` | manager (reps only), admin (anyone) | details, fixed hours, opener, Friday mode, role, reset link, resend invite, disable/enable |

## Permissions

- RLS on `profiles` and `rep_defaults`: a user reads their own rows; managers and admins read all.
- A rep may change only their own name, phone and notification flags (enforced by the `guard_profile_update` trigger, not only by the UI). Fixed hours, role and status are staff-only.
- Managers manage reps; only admins invite or edit managers/admins and change roles.
- Users are never deleted. "Disable" sets `status = disabled` and bans the Auth user; "enable" lifts the ban.
- The secret key is used only in server actions, after the caller's role is checked, for Auth admin calls (invite, email change, ban) and to mark an invite as active.

## Scheduling (stages 2–5)

| Route | Who | |
|---|---|---|
| `/settings` | staff (admin edits) | center hours, opener and Friday rules, auto-approve, cycle times |
| `/` | rep | weekly submission (work / constraint / off per day, Friday request) |
| `/schedule` | rep | published week: mine or whole team; change request per day |
| `/inbox` | rep | manager requests (e.g. open at 07:00): accept / decline |
| `/board?week=YYYY-MM-DD` | staff | open week → submissions overview → lock + draft → edit, opener requests, Friday, approvals → publish |
| `/board/submit/[userId]` | staff | fill in a submission for a rep |
| `/board/export?week=` | staff | weekly numbers table as .xlsx |

- The draft generator is a pure function in `src/lib/scheduling/draft.ts`; coverage slots in `coverage.ts`. Tests: `npm test`.
- Until stage 6 (cron + emails), the manager opens, locks and publishes weeks by hand from the board.
- `load_forecast` exists for the chat-volume overlay (stage 7); no UI yet.
