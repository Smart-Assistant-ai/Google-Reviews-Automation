# Deploying to production

One server (EC2, Ubuntu) runs Nginx and the API under PM2. Nginx serves the built web app and forwards `/api/` to the API, so the app and API share one domain. Postgres is separate.

You do the steps in AWS, DNS and Google Console, and you keep all real secrets. Nothing here needs Docker or Redis.

## What you need first

- A server you can SSH into, and a domain or subdomain pointing at it, for example `app.your-domain.com`.
- A Postgres server. Use the team's if there is one, otherwise create an RDS instance.
- A Resend account with your sending domain verified, if the app should send email. Without one, set `EMAIL_PROVIDER=off`.
- A Google Cloud project with an OAuth client (see Google below).

## 1. Database

Each environment gets its own database and user, so nothing done in development can touch real customers. The same server is fine.

```sql
CREATE USER replypilot_prod WITH PASSWORD 'a-long-random-password';
CREATE DATABASE replypilot_prod OWNER replypilot_prod;
REVOKE ALL ON DATABASE replypilot_prod FROM PUBLIC;
```

- Allow connections only from the app server's IP or security group, plus known IPs if people need direct access.
- Turn on automated backups. On RDS, set the retention to at least 7 days.
- Use TLS, and verify the server. For RDS, download the CA bundle to the server and add `?sslmode=verify-full&sslrootcert=/var/www/replypilot/rds-ca.pem` to `DATABASE_URL`.

## 2. Server

```bash
git clone https://github.com/Smart-Assistant-ai/Google-Reviews-Automation.git /tmp/replypilot
sudo bash /tmp/replypilot/deploy/setup.sh
```

```bash
git clone https://github.com/Smart-Assistant-ai/Google-Reviews-Automation.git /var/www/replypilot
```

## 3. Secrets

Generate two separate values, one for each secret:

```bash
openssl rand -hex 32
```

Create `/var/www/replypilot/apps/api/.env` from `apps/api/.env.example` and lock it down:

```bash
chmod 600 /var/www/replypilot/apps/api/.env
```

These are the production values. The app refuses to start if any required one is missing or still a placeholder.

```bash
NODE_ENV=production
HOST=127.0.0.1
PORT=4000
APP_URL=https://app.your-domain.com
DATABASE_URL=postgresql://replypilot_prod:PASSWORD@HOST:5432/replypilot_prod?sslmode=verify-full&sslrootcert=/var/www/replypilot/rds-ca.pem
JWT_SECRET=first-generated-value
ENCRYPTION_KEY=second-generated-value
SIGNUP_MODE=allowlist
GBP_PROVIDER=live
GOOGLE_SIGNIN_PROVIDER=live
GOOGLE_CLIENT_ID=from-google-console
GOOGLE_CLIENT_SECRET=from-google-console
# Without a Resend account, use EMAIL_PROVIDER=off and leave the key empty.
EMAIL_PROVIDER=resend
RESEND_API_KEY=from-resend
EMAIL_FROM=AI Review Expert <hello@your-domain.com>
OPENAI_API_KEY=from-openai
OPENAI_MODEL=confirm-this-with-your-team
# off keeps the app free. stripe needs the steps in "Billing" below first.
BILLING_PROVIDER=off
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
SENTRY_DSN=optional
```

Keep a copy of `ENCRYPTION_KEY` somewhere safe, such as a password manager. Without it, stored Google tokens can't be read and every business has to reconnect.

## 4. Nginx and HTTPS

Copy `deploy/nginx-site.conf` into place:

```bash
sudo cp deploy/nginx-site.conf /etc/nginx/sites-available/replypilot
```

Edit the copy before turning it on. Replace `app.example.com` with your domain. Then, in its `location /` block, replace `try_files $uri /index.html;` with these two lines:

```nginx
rewrite ^/$ /home.html last;
try_files $uri $uri.html /index.html;
```

The build writes the home page, privacy policy and terms as their own HTML files (`dist/home.html`, `privacy.html`, `terms.html`) with the page already in them, because Google's branding verification reads them without running JavaScript. These lines send those files for `/`, `/privacy` and `/terms`, and the app's `index.html` for every other path. Without them the site still works, but every path gets the empty `index.html`, and Google's verification finds no home page or privacy policy.

Then turn the site on, check the config and reload:

```bash
sudo ln -s /etc/nginx/sites-available/replypilot /etc/nginx/sites-enabled/replypilot
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d app.your-domain.com
```

On a server that is already running, make the same `location /` edit in its existing site file, then check and reload:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## 5. Google Console

Use the project Google approved for the Business Profile API. Before approval every Business Profile API has a quota of 0, and the app shows that Google is limiting its requests.

**OAuth client** (Google Auth Platform → Clients, type Web application). Add this redirect URI. Signing in and connecting a Business Profile both use it:

- `https://app.your-domain.com/api/v1/google/callback`

**Branding:** add your domain under Authorized domains. **Data Access:** add the `https://www.googleapis.com/auth/business.manage` scope.

**APIs** (APIs & Services → Library). Enable all three:

| API                                  | What the app uses it for                         |
| ------------------------------------ | ------------------------------------------------ |
| My Business Account Management API   | Listing the Google accounts someone manages      |
| My Business Business Information API | Listing each account's locations                 |
| Google My Business API               | Reading reviews, and posting or deleting replies |

The Google My Business API is the older v4 API, and it's still the only one with reviews. Library search often doesn't find it, so open it directly, pick the project, and click Enable: `https://console.cloud.google.com/apis/library/mybusiness.googleapis.com`. The Business Profile Performance API is a different one, for insights, and the app doesn't use it. While an API is off, the app says an API it needs is switched off, and Settings → Google shows Google's own wording, with the API's name, under the location.

After approval, each API's Quotas tab shows 300 requests a minute instead of 0. The app keeps under that on its own.

**Google Workspace accounts:** if the account that manages a Business Profile is a Workspace account, its admin must have Google Business Profile turned on for that user. Otherwise Google answers with 403 Permission denied.

**Testing mode:** until Google verifies the OAuth consent screen, only listed test users can connect, up to 100, and their tokens expire every 7 days. The app emails the owner when a token dies, and they reconnect from Settings.

## Billing (Stripe)

Billing stays off until `BILLING_PROVIDER=stripe`. With it on, every workspace gets a 30-day trial with no card, then needs a plan to draft and post replies. Reading stays open and nothing is deleted. The trial starts when billing is switched on, not at sign-up: every workspace that hasn't had a trial yet, old or new, gets 30 days from that moment. A trial that already started keeps its end date, so if billing is switched off and on again, a workspace whose trial has run out needs a plan straight away.

Try it with a test key first, then repeat with the live key at launch:

1. In the Stripe dashboard, copy the secret key (Developers, API keys) into `apps/api/.env` as `STRIPE_SECRET_KEY`.
2. Create a product for each plan (Basic, Standard, Premium), their monthly and yearly prices, a product for Enterprise deals, and the customer portal settings. Running it again leaves existing prices alone, and brings the product names and the portal settings up to date:

   ```bash
   pnpm --filter @replypilot/api stripe:setup --webhook-url https://app.your-domain.com/api/v1/billing/webhook
   ```

   It prints the webhook's signing secret once. Put it in `.env` as `STRIPE_WEBHOOK_SECRET`.

3. Set `BILLING_PROVIDER=stripe`, then release as usual (`bash deploy/deploy.sh` applies the migration).
4. In Stripe's billing settings, turn on Smart Retries and the emails for failed payments, so a failed card is retried and the customer is told.

Plans, and monthly or yearly, change only in the Billing tab, which first checks the plan has enough places for the team and keeps the location count. `stripe:setup` turns plan changes off on Stripe's page (the customer portal), which keeps the card, invoices and cancelling. A change during the free trial keeps the trial: the new plan is first charged when it ends.

The Billing tab reads the plan's dates, the card, the next charge and the invoice history from Stripe each time it opens, so there is nothing extra to set up or keep in sync. Owners choose and change plan, cancel, and undo a cancellation on the tab itself; the card opens Stripe's page straight on that task. Only invoices for the workspace's own plan are listed (or ones made by hand in the dashboard with the metadata `app=replypilot`), since the Stripe account is shared. The CSV export leaves out the invoice links, which open an invoice for anyone who has them.

### Plans

There are four plans, set in `PLANS` in `packages/shared/src/plans.ts`: Basic, Standard, Premium and Enterprise. Each has a price for the first location and one for each more location, monthly and yearly, and its own limits: how many people can be in the workspace (members plus invitations still waiting), whether each location can have its own reply voice, whether sentiment and the activity log show, and whether dashboard reports can be downloaded. The free trial has everything Premium has. The API enforces the limits, except report downloads, which the app checks; a plan change never removes anyone, it only stops new invitations, and a plan smaller than the team can't be chosen.

The plan is read from the Stripe price (its `plan` metadata, or its lookup key `replypilot_<plan>_<interval>_v2`) every time a subscription is saved, so a change made in the app or in the Stripe dashboard lands the same way. Owners change plan in the Billing tab, which checks the team fits first. Plans bought on the old single price (`replypilot_month_v1` and `replypilot_year_v1`) show as the Early plan, keep every feature with no user limit, and keep their price until the owner switches.

**To rename the product**, change `APP_NAME` in `packages/shared/src/brand.ts` and the same words in `apps/web/index.html` (a test checks they agree), deploy, and run `stripe:setup` again, which renames the products on checkout and invoices. Then change `EMAIL_FROM` in each server's `.env`, and the app name under Branding in the Google Console, as Google checks that its consent screen and the home page name the same app.

To change a price, change it in `PLANS`, give the plan's prices a new lookup key version in `priceLookupKey` in `apps/api/src/modules/billing/stripe.ts` (keeping the old keys in `ALL_LOOKUP_KEYS`), and run `stripe:setup` again. Existing subscribers stay on the old price until moved. Discount codes, such as a founding-customer rate, are coupons and promotion codes made in the Stripe dashboard; checkout accepts them.

**An Enterprise deal** is set up by hand in the Stripe dashboard: add a price to the "AI Review Expert Enterprise" product with the metadata `app=replypilot` and `plan=enterprise`, then create the subscription on the workspace's customer with the metadata `workspaceId=<the workspace's id>` (Admin shows the id). The webhook brings it into the app. Enterprise has no user limit.

**Releasing plans to a server that already bills:** deploy as usual (the migration adds `subscriptions.plan` and marks every existing subscription as the Early plan), then run `pnpm --filter @replypilot/api stripe:setup` once with that server's key to make the new products and prices and turn off plan changes on Stripe's page. Until it runs, choosing a plan says plans aren't set up in Stripe yet.

## 6. First deploy

Take a database snapshot before any release that includes a migration. Migrations only move forward.

```bash
cd /var/www/replypilot && bash deploy/deploy.sh
```

The script pulls, installs, migrates, builds, restarts and checks health. It stops at the first failure.

## 7. Add an uptime check

Point an uptime monitor at `https://app.your-domain.com/api/v1/health`. It answers 200 when the app and database are fine, and 503 otherwise.

## 8. Before the first real business

- [ ] Restore a backup into a scratch database and open it. A backup nobody has restored isn't proven.
- [ ] Confirm `https://` works and `http://` redirects to it.
- [ ] Log in and confirm the `rp_refresh` cookie is marked `Secure` and `HttpOnly`.
- [ ] Confirm the database can't be reached from outside its allowed IPs.
- [ ] Have a senior engineer review the security groups and secrets.
- [ ] Have someone confirm the 30-day storage rule with Google or a lawyer (see the design doc).
- [ ] Once Google approves API access, test on the company's own profile first. Real replies are public.

## Adding a business during the pilot

Signup is limited to an allowlist. For each business:

1. Add their email. Run this on the server, from `/var/www/replypilot`:

   ```bash
   pnpm allow-signup owner@business.com "Business name"
   ```

2. While OAuth is in Testing mode, add the Google account that manages their Business Profile as a test user in Google Console. This can be a different address from their login email, so ask them.

To see or remove entries, use `pnpm allow-signup --list` and `pnpm allow-signup --remove owner@business.com`.

## Super admins

Super admins are our own staff. They get an **Admin** item in the sidebar, which opens `/admin`: every workspace, user, Business Profile, Google account, review and audit entry, plus what needs attention and background job health. Nobody else sees the item, and the API answers anyone else as if `/api/v1/admin` didn't exist.

What a super admin can do, as in AI Apps:

- **Open any workspace.** In Admin, Workspaces, click a workspace, then **Open workspace**. In a workspace they aren't a member of, they work with the owner's access without joining it, and a banner stays on screen until they click Leave. In one they're a member of, they keep their own role. Replies they post go live on the customer's Google profile.
- **Show as AI Review Expert support.** In the customer's Activity, work by a super admin who has never been a member of that workspace shows as "AI Review Expert support", without their name or email. Someone who was a member before, even if removed since, shows by name, like any member. A Google account they connect there is listed in the customer's Google settings, since the workspace then runs on it.
- **Never pay.** Billing never stops a super admin, and a workspace a super admin owns is a staff workspace: it never needs a plan, and the sidebar says "Staff workspace".

The flag is set only in the database, never in the app. The person must have signed up first. Run this on the server, from the repo folder, after the release that adds it (`db:deploy` creates the column):

```bash
pnpm super-admin you@company.com
```

They see Admin after reloading the app. `pnpm super-admin --list` shows who has it, and `pnpm super-admin --remove you@company.com` takes it away on their next request, including any customer's workspace they have open. Both are recorded in the audit log, with no workspace, so customers never see them. Plain SQL works too: `UPDATE users SET is_super_admin = true WHERE email = 'you@company.com';`

## The user guide

Every signed-in person has a **User guide** tab at `/guide` with two cards: the demo video and the user manual.

- **The manual** is a page of its own at `/manual`. It needs no login, so its link can be sent to anyone, and each topic has its own address, such as `/manual#billing`. Its text and pictures are in `apps/web/src/pages/manual`. Prices and the trial length come from the app's own settings, so they are never out of date.
- **The video and the PDF** are files on Google Drive. Their links, and the video's length, are in `apps/web/src/pages/guide/links.ts`.

For the two Drive files:

- **Share both files with "Anyone with the link" as Viewer.** Otherwise customers see Google's sign-in page instead of the video.
- To replace one, upload the new file over the old one in Drive with **Manage versions**. The link stays the same, so there is nothing to deploy.
- If the server's Nginx file sends a `Content-Security-Policy` header, it needs `frame-src https://drive.google.com`, as in `deploy/nginx-site.conf`. Without it the video is an empty box.

## Day-to-day

| Task                                       | Command                                                                                                                                                     |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release                                    | `bash deploy/deploy.sh`                                                                                                                                     |
| See logs                                   | `pm2 logs replypilot-api`                                                                                                                                   |
| See job health                             | `psql "$(grep ^DATABASE_URL= apps/api/.env \| cut -d= -f2-)" -c "select name, last_finished_at, last_error from job_runs"`                                  |
| Stop all posting to Google in an emergency | Set `GOOGLE_POSTING_ENABLED=false` in `.env`, then `pm2 restart replypilot-api`                                                                             |
| Make everything free again                 | Set `BILLING_PROVIDER=off` in `.env`, then `pm2 restart replypilot-api`. Subscriptions keep running in Stripe, and the webhook keeps their state up to date |

## Limits to know about

The API runs as one process. Rate limits and Google call limits are counted in memory, so running a second process would double them. A second server, or heavy auto-replies, is the point to add Redis and a queue. Background jobs sit behind one module (`apps/api/src/jobs/runner.ts`), so that change stays contained.
