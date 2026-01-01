## Overview
- Add an admin portal at `/admin` to monitor users and manage accounts
- Introduce role-based access control using a `role` field (user, admin)
- Extend Supabase schema, secure RLS policies, and expose admin APIs/server actions
- Reuse existing dashboard/layout patterns and Supabase client setup

## Access Control
- Protect `/admin` via middleware using session and profile role checks ([middleware.ts](file:///d:\projects\java\ielts\src\middleware.ts))
- Show 403 page for non-admin access; redirect unauthenticated users to `/login`
- Add server-side role guard in admin APIs to prevent bypass
- Ensure client-side components read role from profile state ([AuthContext.tsx](file:///d:\projects\java\ielts\src\context\AuthContext.tsx))

## Data Model (Supabase)
- Create `role` enum: `user`, `admin`
- Add `role` column to `profiles` (default `user`) ([migrations/](file:///d:\projects\java\ielts\supabase\migrations/))
- Backfill: set `role='admin'` for a bootstrap list of emails (env-driven)
- Strengthen RLS: only admins can select/modify other profiles; users can update own profile

## Admin APIs / Server Actions
- `GET /api/admin/users`: paginated list with search, filters (email, role)
- `GET /api/admin/users/[id]`: user details, submission counts
- `PUT /api/admin/users/[id]`: update role, disable/enable account, reset target_band
- `DELETE /api/admin/users/[id]`: remove profile and (soft-delete) submissions
- Use Supabase server-side client; validate inputs; rate-limit; audit all mutations ([supabaseClient.ts](file:///d:\projects\java\ielts\src\lib\supabaseClient.ts))

## Admin UI
- Route: `/admin` with layout and sidebar (Users, Monitoring, Audit)
- Users page: table with search, sorting, role filter, pagination
- User drawer: email, role, target_band, status; action buttons (promote/demote, disable, reset)
- Monitoring: charts for sign-ins, writing/speaking submissions, active users
- Audit: list of admin actions with filters and downloadable CSV

## Monitoring & Auditing
- Create `audit_logs` table: `id`, `actor_id`, `action`, `target_id`, `metadata`, `created_at`
- Log all admin mutations in APIs; expose `GET /api/admin/audit` with filters
- Add metrics queries: daily sign-ins (from `auth.users` or session logs), submissions per day

## Security & RLS
- Enforce RLS so only admins can select/write cross-user data
- Validate and sanitize all inputs; reject unsafe operations
- Use service role only in secure server context; never in client
- Obfuscate PII in logs; no secrets committed

## Testing & Verification
- Unit tests for role guards and API validation
- Integration tests: admin list, update role, disable account, delete
- Seed script: create one admin user for dev; verify `/admin` access paths
- Performance: ensure queries use indexes on `profiles.email`, `profiles.role`

## Rollout
- Migration deploy: add enum, column, RLS policies
- Backfill admin roles via safe script and review
- Release `/admin` behind feature flag initially
- Monitor audit and error rates; iterate on UX
