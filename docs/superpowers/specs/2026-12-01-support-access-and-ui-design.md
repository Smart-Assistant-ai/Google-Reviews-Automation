# Support access, staff workspaces, trial status and a consistent UI

Date: 2026-12-01. Status: built on `feat/super-admin`. Follows
`2026-11-26-super-admin-design.md`.

## Why

- Super admins could see every account but not act in one. Tejas wants them to work like AI
  Apps, where the platform admin skips every billing check and can edit any user's agents.
- Nobody can tell whether a workspace is on its free trial, or how long is left, until the last
  three days.
- The pages don't feel like one product: headings, widths, spacing and tabs differ from page to
  page, and the admin page has its own header and no sidebar.

## Decisions

### Support access (Tejas chose "Full access, like AI Apps")

- A super admin can open any active workspace from Admin, Workspaces, and act there as its owner:
  edit and post replies, change the voice, Google, team and workspace settings, and manage billing.
- No membership row is created. The access check gives a super admin who isn't a member an owner's
  access for that request, so revoking the flag ends it on the next request, like everything else.
  A super admin who is a real member of a workspace keeps their real role there.
- Leaving and transferring ownership need a real membership, so support access refuses them with a
  plain message instead of failing halfway.
- Connecting a Google account works through support access too: the OAuth callback checks access
  with the same rule as every other request.
- Customers don't see who on the staff did what. In a workspace's Activity, an action by someone
  who has never been a member of it reads "ReplyPilot support", and the Google account they signed
  in with to connect one is left out. Someone who was a member before, even if removed since, shows
  by name like any member. Invitation emails don't name the inviter, and the Team list only lists
  members, so support access doesn't show there. A Google account connected through support access
  is listed in the customer's Google settings, since the workspace runs on it.
- The web app shows a banner during support access, naming the workspace and saying that posts
  go live on the customer's Google profile, with a button to leave.

### Billing never blocks super admins

- Like AI Apps: a request from a super admin is never refused for want of a plan.
- A workspace owned by a super admin is a **staff workspace**: billing state `staff`, never needs a
  plan, and new reviews in it get AI drafts as usual. If the owner loses the flag, the workspace
  falls back to the normal trial and plan rules.
- A paid subscription still wins over `staff`, so the state shown never hides a real charge.
- The Stripe customer for a workspace is made with the workspace owner's email, not the person who
  clicks, so a super admin opening checkout for a customer doesn't put staff details on it.

### What a workspace can't do without a plan (unchanged, for reference)

After the trial, with no plan (`lapsed`): no editing or saving a reply, no new AI draft, no posting
to Google, and new reviews wait for a draft until a plan starts. Everything else keeps working:
reviews keep syncing, the inbox, dashboard, CSV export, settings, team and deleting a reply already
on Google.

### Trial status in the sidebar

Under the workspace name: "Free trial · 9 days left", turning amber in the last three days, then
"Trial ended" or "Payment failed" in red, and "Staff workspace" for staff. Nothing shows with a paid
plan or with billing switched off. The owner can click it to reach Billing.

### One look for every page

- A shared page header: the same title size, an optional line under it, actions on the right, and
  the same width, padding and position on every page, so switching pages doesn't move the title.
- Tabs styled once in the theme, used by Settings, Admin and the inbox filters.
- Tables, cards and section headings styled once in the theme.
- Admin moves inside the normal app layout, with the sidebar, the shared header and the same tabs.

## Not doing

- Hiding support actions from a customer entirely. A post on their Google profile is public, so the
  Activity entry says who did it: ReplyPilot support.
- A separate "view only" support mode. Tejas chose full access.
