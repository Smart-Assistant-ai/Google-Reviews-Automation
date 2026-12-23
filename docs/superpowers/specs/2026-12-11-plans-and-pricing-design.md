# Plans, pricing and a new home page

Date: 11 December 2026. Source of prices and features: the "Reply Pilot Updated Product Sheet"
(Plans tab). Names updated on 14 December, when the sheet's header became basic, standard, premium
and enterprise, and the feature lists were cut down. Competitor reference: replychampion.com and its /pricing page, read the same day.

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
| Sentiment and topics | | Yes | Yes | Yes |
| Activity log | | | Yes | Yes |
| Download dashboard reports (CSV) | | | Yes | Yes |

- Locations: any number on every plan. Every extra location costs the "each more location"
  price. The sheet's earlier "from the 11th location" price row was removed, so there is no third
  band. If a lower price past 10 is wanted later, it is a new Stripe price (v3).
- Yearly extra locations cost 10 months, the same "two months free" rule as the sheet.
- Free trial: 14 days, no card, with every Premium feature, so owners try the team tools before
  choosing. Choosing a plan smaller than the team they built is refused until people are removed.
- Enterprise has no self-serve price. "Contact us" opens an email to info@aiassistant.co. An enterprise
  deal is a Stripe price on the "ReplyPilot Enterprise" product, made by hand (see docs/deploy.md).

### Features shown on the plans

The sheet has about forty rows. A visitor doesn't choose a plan by "Connect Google", which every
rival has and none of them lists, so the rows are grouped into at most seven short lines a plan.
Planned work stays in the list with a "Coming soon" tag, after what works today. The lines live in
`apps/web/src/components/pricing/catalog.ts`.

| Plan | Works today | Coming soon |
|---|---|---|
| Basic | AI replies in your voice, multilingual replies, one-click posting to Google, one inbox for all locations, ratings and trends | New review alerts |
| Standard adds | A voice for each location, sentiment analysis, team roles and permissions | Auto-replies, reply templates, review QR code |
| Premium adds | Up to 25 users, activity log, report downloads (CSV), priority support | Weekly summary emails, AI summaries and actions, approval workflow, review requests |
| Enterprise adds | Users to fit the team, own price and contract, account manager, invoice billing | |

Later on 14 December the sheet moved sentiment and the QR code from Basic to Standard, and the
activity log, summary emails, alerts for a manager's own locations and the approval step from
Standard to Premium. This table follows it.

- The number of users and the price of an extra location sit in a box of their own on each card,
  as they are the two limits people compare.
- Grouped: auto-replies cover star ratings, holds and waiting times; review requests cover email
  and the paid SMS add-on; alerts cover new reviews and each manager's own locations.
- Left off, as they don't decide a sale: connecting Google, importing reviews, trial and yearly
  billing (said above the cards), email support, business facts, bulk posting, comparing locations.

Team features need email (invitations go out by email). While a server runs with email off, they
show as coming soon too.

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
- Sentiment and topics: Basic gets none from the API, on the dashboard or on a review, and the
  dashboard shows an upgrade card in their place. Reviews are still analysed on every plan, as
  drafting uses it, so the history is there after an upgrade.
- Activity log: Basic and Standard see an upgrade card instead of the log.
- Report downloads: the dashboard's Download report button shows on Premium and up. Every plan had
  it before, as Export CSV. The browser makes the file from numbers the dashboard shows on every
  plan, so the app checks this, not the API. The sheet also has a PDF report, which isn't built.
  Invoices can still be exported on every plan, as they are the owner's own records.
- Billing switched off on a server, staff workspaces and Enterprise: no limits, as before.
- Plans bought on the old single price keep working. They show as "Early plan", keep every
  feature they had, no user limit, and pay the old price until they switch.

## Stripe

- One product per plan ("ReplyPilot Basic", "ReplyPilot Standard", "ReplyPilot Premium"),
  each with a monthly and a yearly graduated price: the first location, then every other one.
  Lookup keys `replypilot_<plan>_<interval>_v2`. Products and prices carry `app=replypilot` and
  `plan=<plan>` metadata. `pnpm stripe:setup` makes them and is safe to run again.
- Plans, and monthly or yearly, change only in ReplyPilot's Billing tab, where the user limit is
  checked first. `stripe:setup` turns plan changes off on Stripe's page, and brings a product's name
  up to date if its plan was renamed.
- Old `replypilot_month_v1` and `replypilot_year_v1` prices stay. Nobody is moved off them.

## Home page

The public pages have a look of their own, laid over the app's theme in
`apps/web/src/theme/publicTheme.ts`: a heavier heading font, deep green buttons and panels, and a
plain background. Hero with a picture of the app, "Sound familiar?", three steps, the features in a
few cards (planned ones tagged), pricing, an FAQ, the Google data card (its wording is kept
exactly, Google's verification reads it) and the closing call to action. Pricing is four cards
with a monthly / yearly switch and a location count. Enterprise's card shows Custom for a price and
a Contact us button, as it isn't sold through Stripe (a bar under the cards until 23 December). `/pricing`
holds the same section and the questions about paying, and is built ahead of time like the home
page. There is no comparison table: with lists this short it only repeated the cards.

## Open questions for Tejas and the CEO

1. Should locations past 10 cost less? The sheet's 11th-location row was deleted, so the
   "What customers pay" tab now shows #REF!. This build charges the same price for every extra
   location.
2. The yearly price for extra locations isn't in the sheet. This build uses 10 months
   ($99.50 / $149.50 / $249.50).
3. Standard's main live difference is the team. Production has had email on since December, so
   invitations work there and the team features show as available.
4. The trial gives every Premium feature. The alternative is a Standard trial.
5. Premium's live extras are the activity log, report downloads, priority support (offered since
   23 December) and more users (25 against 10). Its other four lines are coming soon, so it is hard
   to sell at twice Standard's price until one ships.
