# Super admin: a hidden, read-only view of every account

Date: 2026-11-26. Status: built on `feat/super-admin`. How to grant it on a server: `docs/deploy.md`, "Super admins".

Changed on 2026-12-01: super admins can now work in any workspace and never pay, and Admin moved
into the normal app layout. See `2026-12-01-support-access-and-ui-design.md`.

## Why

Tejas and his manager need to see everything ReplyPilot holds and how the product is doing:
every workspace, user, Business Profile, Google account, review and reply, in one place. Today
the only way is SQL on each server. Customers must not see that this view exists.

## Goals

- A few named people, set only in the database, can open a page with tabs covering all data.
- Nobody else can tell it exists: no link, no flag in their API answers, and the API answers them
  exactly as it answers an address that doesn't exist.
- It shows what needs a person's attention, such as Google accounts to reconnect, profiles that
  lost access, sync errors and stopped background jobs.

## Non-goals

- Changing anything. No editing, suspending, deleting, impersonating or exporting. Each of those
  is its own decision with its own risks, so they wait.
- A UI or API for granting super admin.
- Charts and trends over time. The overview gives today's numbers.

## Anti-goals

- A customer finding the page, or reaching any of its data with a crafted request.
- Leaking secrets. Google tokens, password hashes and session hashes never leave the server, even
  to a super admin.
- Revoking someone and having them keep access until a token runs out.

## How ecom does it, and what we take

In `Generic-E-Commerce`, `SUPER_ADMIN` is one value of `User.role`. A CLI script
(`scripts/add-superadmin.ts`) creates the user, and routes check it with
`requireSuperAdmin()`. Ecom is single-tenant, so one role per user is enough there.

ReplyPilot's roles (owner, admin, member) belong to a workspace membership, not to the user. A
platform role doesn't fit there, so it goes on the user as its own flag. We keep ecom's other two
ideas: a CLI script sets the flag, and one named guard protects the routes. We don't copy ecom's
known flaw, where a demoted user's token keeps its old role. ReplyPilot already reads the user from
the database on every request, so a revoke applies on the next request.

## Approaches considered

1. **A flag on `users` (chosen).** `is_super_admin boolean not null default false`. Set it with
   SQL or `pnpm super-admin <email>`. It's one column, read on every request at no extra cost,
   because the access check already loads the user.
2. **An email list in the server's `.env`.** Nothing to migrate, but a change needs an edit and
   a restart on each server, and the request was for the database.
3. **A separate `platform_admins` table.** More room for future platform roles, but more joins
   and more code for two people today. Moving the flag into a table later is a small migration.

## Design

### Database

- `users.is_super_admin boolean not null default false` (Prisma `isSuperAdmin`).
- `pnpm super-admin <email>`, `pnpm super-admin --remove <email>` and `pnpm super-admin --list`
  are modelled on `pnpm allow-signup`. Each grant or removal is written to `audit_logs` with no
  workspace, so it never shows in a customer's Activity tab.
- Plain SQL works too: `UPDATE users SET is_super_admin = true WHERE email = '…';`
- The person must already have signed up. The flag doesn't create accounts.

### API

- A new access level, `super_admin`, in `plugins/access.ts`, next to `authenticated`:
  - **No login:** 401, like every login-only route. The web client relies on 401 to refresh an
    expired token, so a 404 here would log super admins out of the page after 15 minutes.
  - **Logged in, not a super admin:** 404 with the same body as an unknown route.
  - **Super admin:** allowed. The flag comes from the user row that `authenticate` already reads
    fresh on each request.
- `GET /api/v1/auth/me` (and every session answer) carries `user.superAdmin: true` only for super
  admins. For everyone else the field is absent rather than `false`, so a normal user can't spot it
  in their own network traffic.
- Read-only routes under `/api/v1/admin`, all `super_admin`:
  - `GET /overview`: counts, what needs attention, background jobs and server settings.
  - `GET /workspaces` and `GET /workspaces/:id` (members, Google accounts, profiles, plan).
  - `GET /users`, `GET /locations`, `GET /connections`, `GET /reviews` and `GET /activity`.
- Every answer has a Zod response schema that works as an allowlist, so a column added to the
  database later can't leak through. Lists return the newest rows first, capped at 500 (200 for
  reviews and activity), with a `total` so the page can say "showing 500 of 1,240". That's enough
  at today's size. Server-side paging can come when it's needed.

### Web

- `/admin`, outside the normal app shell, so it works for a super admin with no workspace. The
  page code is a separate lazy-loaded file, so it isn't in the bundle everyone downloads.
- Anyone without `superAdmin` who opens `/admin` is sent to `/`, which is what any unknown address
  does.
- An "Admin" item in the sidebar appears only for super admins.
- Tabs, kept in `?tab=` so a tab can be linked:
  - **Overview:** count tiles for users, workspaces, Google accounts, profiles, reviews and
    replies. Below them, a "Needs attention" list and the background jobs with their last run
    and last error. Then server settings: email, billing, posting, sign-up mode and Google
    provider.
  - **Workspaces:** name, owner, members, plan, Google accounts, active profiles, reviews,
    replies posted, last sync and created date. Clicking a row opens a panel with its members,
    Google accounts, profiles and plan.
  - **Users:** email, name, sign-in methods, verified, status, workspaces with role, created
    date, last login, and super admin.
  - **Business profiles:** profile, address, workspace, Google account, status, reviews, average
    rating, awaiting reply, last synced and last sync error.
  - **Google accounts:** Google email, workspace, status (healthy or needs reconnect), live or
    sample, API error, profiles, connected by and connected date.
  - **Reviews:** newest 200: date, stars, reviewer, text, profile, workspace, reply status, reply
    source (AI, person, or already on Google) and posted date.
  - **Activity:** the newest 200 audit entries across all workspaces: when, who, what, workspace.
- Each table has a search box that filters the loaded rows, and sortable columns.

### Definitions

- **Awaiting reply:** a review whose reply isn't posted, matching the inbox's To reply and
  Backlog tabs together (`NOT` the Posted tab's filter in `reviews.service.ts`).
- **Replies posted:** replies in `posting`, `pending_google` or `live`, as the Posted tab counts.
- **Active user (7 days):** a user with a session used in the last 7 days.

## Testing

- An integration test in `test/integration/admin.test.ts`:
  - A normal user gets 404 on every admin route, and anonymous gets 401.
  - A super admin gets data from every route.
  - Revoking the flag takes effect on the next request.
  - No answer contains a token, hash or secret field.
  - `/me` carries `superAdmin` only for super admins.
  - The grant script's functions normalise email, refuse an unknown email, and list and remove.
- `route-access.test.ts` keeps its "every route" checks covering the new routes.
- Run the full `pnpm test`, plus `typecheck`, `lint`, `format:check` and `build`.
- Check the page in a browser against the local database.

## Rollout

On each server after deploying: `pnpm db:deploy`, restart PM2, then
`pnpm super-admin <email>` for each person. The emails aren't in the repo, which is public.
