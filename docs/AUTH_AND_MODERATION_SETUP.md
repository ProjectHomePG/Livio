# Auth, Multi-Provider & Moderation Setup Guide

This runbook lists the **exact Supabase Dashboard steps** needed to activate Google OAuth, Phone OTP, Magic Link, password reset, and the security/moderation workflows.

## 1. Run Database Migrations (In Order)
Open **Supabase Dashboard → SQL Editor** and execute:
1. `supabase/migrations/0002_security_fixes.sql` (RLS hardening, `public_profiles`, column/rating/status protections, storage MIME & size limits)
2. `supabase/migrations/0003_multi_auth.sql` (nullable email for phone users, Google metadata mapping, `upgrade_to_owner()` RPC, owner-scoped storage & inquiries)

## 2. Configure Auth URLs
Go to **Authentication → URL Configuration**:
- **Site URL:** `https://www.bestpgnearme.com`
- **Additional Redirect URLs:**
  - `https://www.bestpgnearme.com/auth/callback`
  - `https://www.bestpgnearme.com/reset-password`
  - `https://bestpgnearme.com/auth/callback`
  - `https://bestpgnearme.com/reset-password`
  - `http://localhost:8082/auth/callback`
  - `http://localhost:8082/reset-password`

## 3. Enable Google OAuth ("Continue with Google")
1. In **Google Cloud Console → APIs & Services → Credentials**, create an **OAuth 2.0 Client ID** (Web application).
2. Add **Authorized redirect URI**: `https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback`
3. In **Supabase → Authentication → Providers → Google**, toggle **Enabled** and paste your Client ID and Client Secret.

## 4. Enable Phone Number OTP
1. In **Supabase → Authentication → Providers → Phone**, toggle **Enabled**.
2. Configure an SMS provider (Twilio, MessageBird, Vonage, or Textlocal).
   - **India (`+91`) note:** Complete DLT sender ID / template registration (or use MSG91 via a Supabase Send SMS Auth Hook).
3. For local testing without spending SMS credits, add a **Test Phone Number & OTP** pair inside Supabase's Phone provider settings.

## 5. Email Security & Bot Protection
- **Authentication → Providers → Email:** Enable **Confirm email**.
- **Project Settings → Auth → SMTP Settings:** Configure Custom SMTP (Resend, Brevo, or AWS SES) so signup/reset emails don't hit Supabase's default 2 emails/hour limit.
- **Authentication → Attack Protection:** Enable **CAPTCHA** (Cloudflare Turnstile or hCaptcha) and **Leaked Password Protection**.

## 6. Role & Moderation Model (Business Rules)
| Role | Capabilities |
|---|---|
| `ROLE_USER` | Browse approved PGs, search, save wishlists (synced across devices), write/delete own reviews, manage `/account`, opt in to become a host via safe `upgrade_to_owner()` RPC. |
| `ROLE_OWNER` | All seeker features + `/admin` (**Host Studio**): create/edit/delete own PGs (new listings default to `PENDING_VERIFICATION` until Admin approves), upload images under `listings/<auth_uid>/`, view & update leads on own PGs, view guest reviews on own PGs. |
| `ROLE_ADMIN` | Full `/admin` (**Admin Console**): view all listings including `PENDING_VERIFICATION`, **Approve / Reject** host submissions, manage all inquiries, and moderate/delete any review. |
