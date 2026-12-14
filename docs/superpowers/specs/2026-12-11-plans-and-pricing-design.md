# Plans, pricing and a new home page

Date: 11 December 2026. Source of prices and features: the "Reply Pilot Updated Product Sheet"
(Plans tab). Competitor reference: replychampion.com and its /pricing page, read the same day.

## Why

ReplyPilot sells one flat plan today: $19 for the first location, $9 each up to 10, $5 after.
Every workspace gets everything. The sheet replaces that with four plans so a business with a
team, or many locations, pays more than a sole owner, and so the roadmap (auto-posting, review
requests, reports) has a place to land.

The home page also lags behind the closest rivals. Reply Champion shows its price on the page,
answers objections in an FAQ, explains the problem before the product, compares plans line by
line and puts a sample of the app in the hero. ReplyPilot's page has no price, no FAQ, four
feature cards and no way to compare. A visitor has to sign up to learn what it costs.

## What we learned from Reply Champion

- Price is on the page and in the page title ("from $10/mo"), with a yearly option and "no
  contracts". Visitors decide before they talk to anyone.
- Three priced plans plus "26+ locations? Contact us". The middle plan is not the highlighted
  one: they push the cheapest, because their pitch is "affordable".
- Each plan card says who it is for, the price, the yearly price with the saving, the location
  range and a checklist. "Everything in the plan before" keeps the lists short.
- A "Sound familiar?" block names three owner worries (what to say, no time, losing customers)
  and answers each one.
- An FAQ on both the home page and the pricing page.
- A row of trust promises under every call to action: free trial, no card, cancel any time.
- They have auto-post rules, review requests, a website widget and quarterly insights that we
  don't. We should not claim them; we show them as "coming soon" where our plan will include them.

## Plans

| | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| For | One owner replying to their own reviews | Teams, managers, several locations | Busy businesses wanting reports and priority help | Chains, franchises, agencies |
| First location | $19.95 / month | $49.95 / month | $99.95 / month | Contact us |
| Each more location | $9.95 | $14.95 | $24.95 | |
| First location, yearly | $200 | $500 | $1,000 | |
| Each more location, yearly | $99.50 | $149.50 | $249.50 | |
| Users | 1 (the owner) | Up to 10 | Up to 25 | To fit the team |
| Reply voice | One for all locations | One per location | One per location | One per location |
| Team, roles, managers per location | | Yes | Yes | Yes |
| Activity log | | Yes | Yes | Yes |

- Locations: any number on every plan. Every extra location costs the "each more location"
  price. The sheet's earlier "from the 11th location" price row was removed, so there is no third
  band. If a lower price past 10 is wanted later, it is a new Stripe price (v3).
- Yearly extra locations cost 10 months, the same "two months free" rule as the sheet.
- Free trial: 14 days, no card, with every Premium feature, so owners try the team tools before
  choosing. Choosing a plan smaller than the team they built is refused until people are removed.
- Enterprise has no self-serve price. "Contact us" opens an email to info@aiassistant.co. An enterprise
  deal is a Stripe price on the "ReplyPilot Enterprise" product, made by hand (see docs/deploy.md).

### Features shown as live

Every plan: connect Google and import every location, new reviews pulled in automatically, an AI
reply for every review, replies in the reviewer's language, edit / new draft / rewrite (shorter,
more apologetic, more formal), post to Google in one click, reply voice, email if Google access is
lost (when email is on), rating, response rate and response time, rating trend and reviews per
week, sentiment and topics, all locations or one at a time, free trial, yearly billing, email
support.

Standard and up add: a voice per location, invite people by email, roles, managers who see only
their locations, the activity log.

### Features shown as coming soon

Shown in a "Coming soon" drop-down on each plan card and in the comparison table, never as
included: business facts, saved templates, bulk approve, auto-post by star rating, holds for
sensitive reviews, posting delay, new-review emails, summary emails, per-manager alerts, compare
locations, monthly AI summary, CSV and PDF reports, approval step, review link and QR code,
review requests by email and SMS, priority support and a setup call.

Team features need email (invitations go out by email). While a server runs with email off,
they show as coming soon too, as the current home page already hides them.

## What the app enforces

The plan is read from the Stripe price, so a change made anywhere (here, Stripe's page, the
dashboard) lands the same way.

- Users: owner, members and invitations still waiting count. Inviting past the limit is refused
  with a message that names the plan that fits. Nobody already in a workspace is ever removed by
  a plan change; the limit only stops new people.
- Choosing or switching to a plan whose user limit is below the people in the workspace is
  refused, naming how many to remove.
- A voice per location: on Basic the location voices are kept but not used, and saving
  a new one is refused with an upgrade message.
- Activity log: Basic sees an upgrade card instead of the log.
- Billing switched off on a server, staff workspaces and Enterprise: no limits, as before.
- Plans bought on the old single price keep working. They show as "Early plan", keep every
  feature they had, no user limit, and pay the old price until they switch.

## Stripe

- One product per plan ("ReplyPilot Basic", "ReplyPilot Standard", "ReplyPilot Premium"),
  each with a monthly and a yearly graduated price: the first location, then every other one.
  Lookup keys `replypilot_<plan>_<interval>_v2`. Products and prices carry `app=replypilot` and
  `plan=<plan>` metadata. `pnpm stripe:setup` makes them and is safe to run again.
- The customer portal settings list the new prices, so Stripe's page can still switch monthly
  and yearly. Changing plan happens in ReplyPilot, where the user limit is checked first.
- Old `replypilot_month_v1` and `replypilot_year_v1` prices stay. Nobody is moved off them.

## Home page

Hero with the price promise, a "Sound familiar?" block, a fuller feature grid, how it works,
a pricing section with a monthly / yearly switch and a location count, four plan cards with a
coming-soon drop-down each, a full comparison table, an FAQ, the Google data card (its wording
is kept exactly, Google's verification reads it) and the closing call to action. Header links to
Features, Pricing and FAQ. A separate `/pricing` page holds the same pricing section, the table
and the pricing FAQ, and is built ahead of time like the home page.

## Open questions for Tejas and the CEO

1. Should locations past 10 cost less? The sheet's 11th-location row was deleted, so the
   "What customers pay" tab now shows #REF!. This build charges the same price for every extra
   location.
2. The yearly price for extra locations isn't in the sheet. This build uses 10 months
   ($99.50 / $149.50 / $249.50).
3. Standard's main live difference is the team. With email off in production, invitations can't be
   sent, so Standard sells on coming-soon features until Resend is set up.
4. The trial gives every Premium feature. The alternative is a Standard trial.
