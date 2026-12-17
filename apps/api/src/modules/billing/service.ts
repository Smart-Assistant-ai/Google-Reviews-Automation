import {
  CHECKOUT_OPEN_MINUTES,
  PRICING,
  TRIAL_HOLD_MIN_HOURS,
  type BillingInterval,
  type BillingState,
  type BillingStatus,
  type CancelReason,
  type ChangePlanInput,
  type PlanLimits,
  type PortalFlow,
  type SelfServePlan,
  PLANS,
  planIdSchema,
} from '@replypilot/shared';
import type { Prisma } from '@prisma/client';
import * as Sentry from '@sentry/node';
import type Stripe from 'stripe';
import { env } from '../../config';
import { recordAudit } from '../../lib/audit';
import { HttpError, notFound, OUTSIDE_SERVICE_FAILED } from '../../lib/errors';
import { withLock } from '../../lib/lock';
import { waitAtMost } from '../../lib/wait';
import { prisma } from '../../lib/prisma';
import type { MemberContext } from '../workspaces/access';
import { onWorkspaceDeleted, workspaceLock } from '../workspaces/lifecycle';
import { assertPlanFits, holdPlaces, limitsFor, peopleInWorkspace } from './limits';
import {
  ALL_LOOKUP_KEYS,
  APP_TAG,
  accountTimeZone,
  idOf,
  isStripeError,
  planOfPrice,
  portalConfiguration,
  priceId,
  stripe,
  stripeAvailable,
  stripeFailed,
} from './stripe';

// Stripe statuses that keep a workspace able to draft and post. past_due is Stripe still
// retrying a failed card, so the business isn't cut off while it fixes it.
export const LIVE_STATUSES = ['active', 'trialing', 'past_due'];

// Stripe statuses of a subscription that is over and charges nothing more.
const ENDED_STATUSES = ['canceled', 'incomplete_expired'];

// Every Stripe read and write for one customer, and so one workspace, takes this lock: a save of
// an older copy can't land after a newer one, and two new subscriptions can't both slip past the
// check for a second one. Each workspace has its own customer.
// The work gets the lock's transaction, for all its database reads and writes.
const customerLock = <T>(customerId: string, work: (tx: Prisma.TransactionClient) => Promise<T>) =>
  withLock(`stripe-customer:${customerId}`, work);

// ReplyPilot's own line on a subscription. A subscription without one belongs to another product
// sharing the Stripe account, even one on a customer ReplyPilot made.
export function ourItem(sub: Stripe.Subscription): Stripe.SubscriptionItem | undefined {
  return sub.items.data.find(
    (item) =>
      item.price.metadata?.app === APP_TAG || ALL_LOOKUP_KEYS.includes(item.price.lookup_key ?? ''),
  );
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const billingOn = () => env.BILLING_PROVIDER === 'stripe';

interface Standing {
  // Empty until billing is switched on: the trial hasn't started yet.
  trialEndsAt: Date | null;
  subscription: { status: string | null } | null;
  // Owned by a super admin. See staffOwnerSelect.
  staffOwned?: boolean;
}

// A workspace owned by one of ReplyPilot's super admins never needs a plan, as in AI Apps, where
// the platform admin is never asked to pay. If the owner loses the flag, the usual rules apply again.
const staffOwner = {
  role: 'owner',
  removedAt: null,
  user: { isSuperAdmin: true, deletedAt: null },
} satisfies Prisma.WorkspaceMemberWhereInput;

// Select this with a workspace and pass the result to isStaffOwned.
export const staffOwnerSelect = {
  members: { where: staffOwner, select: { id: true }, take: 1 },
} satisfies Prisma.WorkspaceSelect;

export const isStaffOwned = (workspace: { members: unknown[] }) => workspace.members.length > 0;

export function stateOf(workspace: Standing, now = new Date()): BillingState {
  if (!billingOn()) return 'free';
  const status = workspace.subscription?.status;
  // A real plan shows first, so a workspace being charged never looks free.
  if (status === 'active' || status === 'trialing') return 'active';
  if (status === 'past_due') return 'past_due';
  if (workspace.staffOwned) return 'staff';
  if (!workspace.trialEndsAt || workspace.trialEndsAt > now) return 'trial';
  return 'lapsed';
}

export const canWrite = (state: BillingState) => state !== 'lapsed';

// The workspaces that may have drafts written for them now, as a filter for queries over replies.
export function writableWorkspaceFilter(now = new Date()): Prisma.WorkspaceWhereInput {
  if (!billingOn()) return {};
  return {
    OR: [
      { trialEndsAt: null },
      { trialEndsAt: { gt: now } },
      { subscription: { is: { status: { in: LIVE_STATUSES } } } },
      { members: { some: staffOwner } },
    ],
  };
}

// A trial starts when billing is switched on, not at sign-up: a workspace made while billing was
// off has had nothing to try yet. This gives every workspace without a trial its full trial from now.
// A trial that already started keeps its end date, even if billing was switched off and on again
// meanwhile. A job runs it every minute, and the places that need the date call it for one
// workspace first.
export async function startTrials(workspaceId?: string): Promise<void> {
  if (!billingOn()) return;
  await prisma.workspace.updateMany({
    where: { trialEndsAt: null, ...(workspaceId ? { id: workspaceId } : {}) },
    data: { trialEndsAt: new Date(Date.now() + PRICING.trialDays * DAY) },
  });
}

// What the plan charges for: the locations the workspace has switched on.
export async function locationCount(
  workspaceId: string,
  db: Prisma.TransactionClient = prisma,
): Promise<number> {
  return db.location.count({ where: { workspaceId, status: 'active' } });
}

export async function billingStatus(workspaceId: string): Promise<BillingStatus> {
  await startTrials(workspaceId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { trialEndsAt: true, subscription: true, ...staffOwnerSelect },
  });
  if (!workspace) throw notFound();
  const state = stateOf({ ...workspace, staffOwned: isStaffOwned(workspace) });
  const sub = workspace.subscription;
  return {
    state,
    canWrite: canWrite(state),
    trialEndsAt: workspace.trialEndsAt?.toISOString() ?? null,
    locations: await locationCount(workspaceId),
    timeZone: billingOn() && stripeAvailable() ? await accountTimeZone() : null,
    limits: limitsFor(state, sub?.plan, await peopleInWorkspace(workspaceId)),
    plan: sub?.status
      ? {
          tier: planIdSchema.safeParse(sub.plan).data ?? null,
          interval: sub.interval === 'month' || sub.interval === 'year' ? sub.interval : null,
          quantity: sub.quantity,
          status: sub.status,
          renewsAt: sub.currentPeriodEnd?.toISOString() ?? null,
          cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
        }
      : null,
  };
}

// What the workspace may do on its plan now, read under the caller's transaction if it has one.
export async function planLimits(
  workspaceId: string,
  db: Prisma.TransactionClient = prisma,
): Promise<PlanLimits> {
  const workspace = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      trialEndsAt: true,
      subscription: { select: { status: true, plan: true } },
      ...staffOwnerSelect,
    },
  });
  if (!workspace) throw notFound();
  const state = stateOf({ ...workspace, staffOwned: isStaffOwned(workspace) });
  return limitsFor(state, workspace.subscription?.plan, await peopleInWorkspace(workspaceId, db));
}

// Called before anything that drafts or posts a reply. Reading stays open, and nothing is deleted.
// A super admin is never stopped, in any workspace, as in AI Apps.
export async function assertCanWrite(
  member: Pick<MemberContext, 'workspaceId' | 'superAdmin'>,
): Promise<void> {
  if (!billingOn() || member.superAdmin) return;
  const workspace = await prisma.workspace.findUnique({
    where: { id: member.workspaceId },
    select: { trialEndsAt: true, subscription: { select: { status: true } }, ...staffOwnerSelect },
  });
  if (workspace && !canWrite(stateOf({ ...workspace, staffOwned: isStaffOwned(workspace) }))) {
    throw new HttpError(
      402,
      'This workspace has no active plan. Choose one in Settings, under Billing, to draft and post replies again. Your reviews and replies are all still here.',
      'plan_required',
    );
  }
}

// One Stripe customer per workspace, made the first time it opens checkout. It is never looked
// up by email, so it can't attach to a customer another product made in the same Stripe account.
async function ensureCustomer(
  db: Prisma.TransactionClient,
  workspaceId: string,
  userId: string,
): Promise<string> {
  const existing = await db.subscription.findUnique({ where: { workspaceId } });
  if (existing) return existing.stripeCustomerId;
  // The owner's email, even when a super admin opens checkout through support access, so staff
  // details never land on a customer's Stripe record.
  const [workspace, owner, actor] = await Promise.all([
    db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { name: true } }),
    db.workspaceMember.findFirst({
      where: { workspaceId, role: 'owner', removedAt: null },
      select: { user: { select: { email: true } } },
    }),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } }),
  ]);
  const user = owner?.user ?? actor;
  // The same key returns the same customer if this is ever asked twice.
  const customer = await stripe().customers.create(
    { name: workspace.name, email: user.email, metadata: { workspaceId, app: APP_TAG } },
    { idempotencyKey: `${APP_TAG}-customer-${workspaceId}` },
  );
  const row = await db.subscription.upsert({
    where: { workspaceId },
    create: { workspaceId, stripeCustomerId: customer.id },
    update: {},
  });
  return row.stripeCustomerId;
}

// Sends the owner to Stripe's own page to pay. Prices come from Stripe by key, never from the
// browser, and the location count is read here.
export async function startCheckout(
  workspaceId: string,
  userId: string,
  plan: SelfServePlan,
  interval: BillingInterval,
): Promise<string> {
  if (!billingOn()) throw new HttpError(409, 'Billing is switched off', 'billing_off');
  await startTrials(workspaceId);
  // Under the workspace's lock, which deletion holds throughout. A checkout opened first is closed
  // by the deletion; one asked for meanwhile waits, then finds the workspace gone. Two clicks take
  // turns too, so each closes the checkout before it.
  return workspaceLock(workspaceId, async (tx) => {
    const workspace = await tx.workspace.findUniqueOrThrow({
      where: { id: workspaceId },
      select: { deletedAt: true, trialEndsAt: true, subscription: { select: { status: true } } },
    });
    if (workspace.deletedAt) throw notFound();
    if (LIVE_STATUSES.includes(workspace.subscription?.status ?? '')) {
      throw new HttpError(
        409,
        'This workspace already has a plan. Change it from Manage billing.',
        'already_subscribed',
      );
    }
    assertPlanFits(plan, await peopleInWorkspace(workspaceId, tx));
    const customer = await ensureCustomer(tx, workspaceId, userId);
    // Only one checkout open at a time: one left open in another tab would otherwise let the owner
    // pay twice and end up with two subscriptions. Stripe refuses to expire a finished or already
    // expired checkout, which is fine.
    const open = await tx.subscription.findUnique({
      where: { workspaceId },
      select: { checkoutSessionId: true },
    });
    if (open?.checkoutSessionId) {
      await stripe()
        .checkout.sessions.expire(open.checkoutSessionId)
        .catch(() => undefined);
    }
    const price = await priceId(plan, interval);
    const quantity = Math.max(1, await locationCount(workspaceId, tx));
    // Choosing a plan during the trial doesn't cut it short: the first charge waits for its end.
    // Stripe can't hold it for less than two days, so a plan chosen in the trial's last two days
    // starts at once. The Billing tab says so before the owner chooses.
    const trialEnd = workspace.trialEndsAt?.getTime() ?? 0;
    const keepTrial = trialEnd - Date.now() > TRIAL_HOLD_MIN_HOURS * HOUR;
    const session = await stripe().checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: workspaceId,
      line_items: [{ price, quantity }],
      // US dollars only. Stripe would otherwise show local prices abroad with a conversion fee;
      // this is set here rather than in the account settings, which other products may share.
      adaptive_pricing: { enabled: false },
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      customer_update: { address: 'auto', name: 'auto' },
      metadata: { workspaceId },
      subscription_data: {
        metadata: { workspaceId },
        ...(keepTrial ? { trial_end: Math.floor(trialEnd / 1000) } : {}),
      },
      success_url: `${env.APP_URL}/settings?tab=billing&checkout={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.APP_URL}/settings?tab=billing`,
      // Closes after an hour rather than Stripe's day, so the price, the location count and the
      // trial it was opened with are still right when it is paid.
      expires_at: Math.floor((Date.now() + CHECKOUT_OPEN_MINUTES * 60_000) / 1000),
    });
    if (!session.url) throw new Error('Stripe returned no checkout page');
    await tx.subscription.update({
      where: { workspaceId },
      data: { checkoutSessionId: session.id },
    });
    await recordAudit(
      {
        action: 'billing.checkout_started',
        workspaceId,
        actorUserId: userId,
        meta: { plan, interval, quantity },
      },
      tx,
    );
    return session.url;
  });
}

// The owner is back from Stripe's page. Reads the outcome straight from Stripe, so the plan shows
// at once even before Stripe's webhook arrives, and on a machine Stripe can't reach.
export async function confirmCheckout(workspaceId: string, sessionId: string): Promise<void> {
  if (!billingOn()) return;
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  if (session.client_reference_id !== workspaceId) throw notFound();
  if (session.subscription) {
    await syncSubscription(
      idOf(session.subscription),
      session.customer ? idOf(session.customer) : null,
    );
  }
}

// Stripe's own page for changing the card, switching monthly and yearly, and seeing invoices. A
// flow opens it straight on that one task, and brings the owner back here once it is done.
export async function portalUrl(workspaceId: string, flow?: PortalFlow): Promise<string> {
  if (!billingOn()) throw new HttpError(409, 'Billing is switched off', 'billing_off');
  const row = await prisma.subscription.findUnique({ where: { workspaceId } });
  if (!row) throw new HttpError(409, 'Choose a plan first.', 'no_plan');
  const returnUrl = `${env.APP_URL}/settings?tab=billing&from=portal`;
  const params: Stripe.BillingPortal.SessionCreateParams = {
    customer: row.stripeCustomerId,
    return_url: returnUrl,
  };
  const back = { type: 'redirect' as const, redirect: { return_url: returnUrl } };
  if (flow === 'payment_method') {
    params.flow_data = { type: 'payment_method_update', after_completion: back };
  } else if (flow === 'switch_plan') {
    if (!row.stripeSubscriptionId || !LIVE_STATUSES.includes(row.status ?? '')) {
      throw new HttpError(409, 'Choose a plan first.', 'no_plan');
    }
    params.flow_data = {
      type: 'subscription_update',
      subscription_update: { subscription: row.stripeSubscriptionId },
      after_completion: back,
    };
  }
  try {
    const configuration = await portalConfiguration();
    if (configuration) params.configuration = configuration;
    return await portalSession(params, flow);
  } catch (err) {
    throw isStripeError(err) ? stripeFailed(err, 'Opening the billing portal') : err;
  }
}

async function portalSession(
  params: Stripe.BillingPortal.SessionCreateParams,
  flow: PortalFlow | undefined,
): Promise<string> {
  try {
    return (await stripe().billingPortal.sessions.create(params)).url;
  } catch (err) {
    // Stripe turns a flow down when the plan can't take it just then, such as a switch while a
    // cancellation is waiting. Its home page still offers everything, so the owner goes there.
    if (!params.flow_data) throw err;
    Sentry.captureException(err, { extra: { what: 'Opening the portal on a task', flow } });
    const home = { ...params };
    delete home.flow_data;
    return (await stripe().billingPortal.sessions.create(home)).url;
  }
}

// The plan Stripe has now, read under the customer's lock with its transaction, for a change the
// owner asked for here. Our copy is brought up to date whatever the change turns out to be.
async function changePlan(
  workspaceId: string,
  userId: string,
  change: (
    sub: Stripe.Subscription,
    tx: Prisma.TransactionClient,
  ) => Promise<Stripe.Subscription | null>,
): Promise<void> {
  if (!billingOn()) throw new HttpError(409, 'Billing is switched off', 'billing_off');
  const row = await prisma.subscription.findUnique({ where: { workspaceId } });
  if (!row?.stripeSubscriptionId) {
    throw new HttpError(409, 'This workspace has no plan yet.', 'no_plan');
  }
  const subscriptionId = row.stripeSubscriptionId;
  try {
    await customerLock(row.stripeCustomerId, async (tx) => {
      const sub = await stripe().subscriptions.retrieve(subscriptionId);
      if (!LIVE_STATUSES.includes(sub.status)) {
        await saveSubscription(tx, sub, userId);
        return;
      }
      const changed = await change(sub, tx);
      // What Stripe had before this change, which our copy may not have heard of yet, such as a
      // cancellation made on Stripe's page. It is saved first, by nobody named, so the history
      // shows it before the owner's change.
      if (changed) await saveSubscription(tx, sub);
      await saveSubscription(tx, changed ?? sub, userId);
    });
  } catch (err) {
    throw isStripeError(err) ? stripeFailed(err, 'Changing the plan from the Billing tab') : err;
  }
  // Read back after the lock, so a plan found already over is reported, and saved, rather than
  // rolled back with the error.
  const after = await prisma.subscription.findUnique({ where: { workspaceId } });
  if (!LIVE_STATUSES.includes(after?.status ?? '')) {
    throw new HttpError(
      409,
      'This plan has already ended. Choose a new one below to carry on.',
      'plan_ended',
    );
  }
}

const cancelling = (sub: Stripe.Subscription) => sub.cancel_at_period_end || sub.cancel_at !== null;

// Stops the plan when the time already paid for runs out, or when the free trial ends, so nothing
// more is charged. Replies can be drafted and posted until then. Asking twice changes nothing. The
// reason goes to Stripe with the cancellation, and the activity entry is written as our copy saves
// it, so a retry after a failure here still writes it, once.
export async function cancelPlan(
  workspaceId: string,
  userId: string,
  why: { reason?: CancelReason; comment?: string },
): Promise<void> {
  await changePlan(workspaceId, userId, async (sub) => {
    if (cancelling(sub)) return null;
    return stripe().subscriptions.update(sub.id, {
      cancel_at_period_end: true,
      ...(why.reason || why.comment
        ? {
            cancellation_details: {
              ...(why.reason ? { feedback: why.reason } : {}),
              ...(why.comment ? { comment: why.comment } : {}),
            },
          }
        : {}),
    });
  });
}

// Moves a live plan to another plan, or between monthly and yearly. It happens here rather than on
// Stripe's page so a plan too small for the team is refused first. The difference is prorated to
// the day, like a change of locations; a switch between monthly and yearly is charged at once,
// less what is left of the time already paid. During the free trial nothing is charged until it
// ends.
//
// The owner agreed to a price for a number of locations. If that number has changed since, such as
// one connected in another tab, nothing is changed, so they never pay a price they weren't shown.
export async function switchPlan(
  workspaceId: string,
  userId: string,
  { plan, interval, locations }: ChangePlanInput,
): Promise<void> {
  // Checked first so a plan too small is refused without asking Stripe, and again under the lock.
  assertPlanFits(plan, await peopleInWorkspace(workspaceId));
  let price: string;
  try {
    price = await priceId(plan, interval);
  } catch (err) {
    throw isStripeError(err) ? stripeFailed(err, 'Finding the price of a plan') : err;
  }
  await changePlan(workspaceId, userId, async (sub, tx) => {
    const item = ourItem(sub);
    if (!item) {
      throw new HttpError(
        409,
        "This plan can't be changed here. Write to us and we'll change it for you.",
        'plan_not_changeable',
      );
    }
    if (item.price.id === price) return null;
    await holdPlaces(workspaceId, tx);
    assertPlanFits(plan, await peopleInWorkspace(workspaceId, tx));
    // Stripe puts a line whose price changes back to one of it unless told otherwise, so the
    // locations connected now go with the new price. Counted under the lock, as syncQuantity does.
    const quantity = Math.max(1, await locationCount(workspaceId, tx));
    if (sub.status === 'past_due') {
      throw new HttpError(
        409,
        "The last payment didn't go through. Update the card first, then change the plan.",
        'past_due',
      );
    }
    if (quantity !== locations) {
      throw new HttpError(
        409,
        `This workspace now has ${quantity === 1 ? 'one location' : `${quantity} locations`}, so the price has changed. Check it, then confirm again.`,
        'locations_changed',
      );
    }
    return stripe().subscriptions.update(sub.id, {
      items: [{ id: item.id, price, quantity }],
      proration_behavior: 'create_prorations',
    });
  });
}

// Takes back a cancellation before the plan ends, so it renews as before. A plan that already
// ended can't come back; a new one is chosen instead.
export async function resumePlan(workspaceId: string, userId: string): Promise<void> {
  await changePlan(workspaceId, userId, async (sub) => {
    if (!cancelling(sub)) return null;
    // A plan set to stop at the end of its period, as Stripe's page and Cancel plan do, or on a
    // date someone chose in Stripe's dashboard.
    return stripe().subscriptions.update(
      sub.id,
      sub.cancel_at_period_end ? { cancel_at_period_end: false } : { cancel_at: '' },
    );
  });
}

// The owner is back from Stripe's portal. Reads the plan straight from Stripe, so a switch to
// yearly or a cancellation shows at once rather than whenever the webhook lands.
export async function refreshPlan(workspaceId: string): Promise<void> {
  if (!billingOn()) return;
  const row = await prisma.subscription.findUnique({
    where: { workspaceId },
    select: { stripeSubscriptionId: true, stripeCustomerId: true },
  });
  if (row?.stripeSubscriptionId) {
    await syncSubscription(row.stripeSubscriptionId, row.stripeCustomerId);
  }
}

// Reads a subscription fresh from Stripe rather than trusting an event's copy, so events that
// arrive late or out of order still leave the latest state. The read happens inside the
// customer's lock, so a copy read before a change can't be saved after it.
export async function syncSubscription(
  subscriptionId: string,
  customerId: string | null,
): Promise<void> {
  const customer =
    customerId ?? idOf((await stripe().subscriptions.retrieve(subscriptionId)).customer);
  await customerLock(customer, async (tx) => {
    await saveSubscription(tx, await stripe().subscriptions.retrieve(subscriptionId));
  });
}

// Cancels a subscription nobody should be paying for, at once. Anything it already took may need
// a refund, so that is reported first: were the server to stop just after the cancel, Stripe's
// resend would find the plan already ended, and the refund would never be raised.
async function cancelUnwanted(
  db: Prisma.TransactionClient,
  sub: Stripe.Subscription,
  workspaceId: string,
  action: string,
  reason: string,
  meta: Record<string, string | null>,
): Promise<void> {
  Sentry.captureMessage(`${reason}; check whether it needs a refund`, {
    extra: { workspaceId, cancelled: sub.id, ...meta },
  });
  await stripe().subscriptions.cancel(sub.id);
  await recordAudit({ action, workspaceId, meta: { cancelled: sub.id, ...meta } }, db);
}

// A subscription as Stripe has it now. Empty if Stripe has no such subscription, such as one made
// with a different Stripe account's key. Any other failure is thrown, so the caller can try again.
async function currentSubscription(id: string): Promise<Stripe.Subscription | null> {
  try {
    return await stripe().subscriptions.retrieve(id);
  } catch (err) {
    if ((err as { code?: string }).code === 'resource_missing') return null;
    throw err;
  }
}

// Saves Stripe's copy of a subscription. Callers hold the customer's lock and pass its
// transaction, so the reads, the decisions and the write below can't interleave with another save
// for the same workspace.
async function saveSubscription(
  db: Prisma.TransactionClient,
  sub: Stripe.Subscription,
  actorUserId: string | null = null,
): Promise<void> {
  const item = ourItem(sub);
  // Another product's subscription in a shared Stripe account, whichever customer it is on.
  if (!item) return;
  const customerId = idOf(sub.customer);
  const byCustomer = await db.subscription.findUnique({
    where: { stripeCustomerId: customerId },
  });
  const workspaceId = byCustomer?.workspaceId ?? sub.metadata?.workspaceId;
  if (!workspaceId) return;
  const row = byCustomer ?? (await db.subscription.findUnique({ where: { workspaceId } }));
  // Metadata naming a workspace that already pays through a different customer.
  if (row && row.stripeCustomerId !== customerId) return;
  const workspace = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { deletedAt: true },
  });
  // A workspace this database has never had. It may be another environment's, such as a
  // developer's machine sharing the test server's Stripe sandbox, so it is left alone.
  if (!workspace) return;
  const live = LIVE_STATUSES.includes(sub.status);
  // A plan that started after its workspace was deleted, from a checkout paid late. Nobody can use
  // it, so it stops at once.
  if (workspace.deletedAt && live) {
    await cancelUnwanted(
      db,
      sub,
      workspaceId,
      'billing.cancelled_after_delete',
      'Cancelling a plan started after its workspace was deleted',
      {},
    );
    return;
  }
  const other = row?.stripeSubscriptionId && row.stripeSubscriptionId !== sub.id ? row : null;
  // News of a different plan that gives no access, such as an old one ending or a new one still
  // waiting for its first payment, replaces ours only once ours is over. Until then the new one
  // takes over only when it goes live, below, where Stripe decides what happens to the old one.
  if (other && !live && !ENDED_STATUSES.includes(other.status ?? '')) return;
  // A new live plan while the workspace already has one. Our copy of the old one may be behind,
  // so Stripe decides what happens to it.
  if (other?.stripeSubscriptionId && live) {
    const previous = await currentSubscription(other.stripeSubscriptionId);
    // The old plan still gives access, or came back, for example once an unpaid invoice was paid.
    // It stays, and this one is cancelled so the card isn't charged twice. Two checkouts paid in
    // two tabs end up here too. The old plan's own event brings our copy of it up to date.
    if (previous && LIVE_STATUSES.includes(previous.status)) {
      await cancelUnwanted(
        db,
        sub,
        workspaceId,
        'billing.duplicate_cancelled',
        'Cancelling a duplicate subscription',
        { kept: previous.id },
      );
      return;
    }
    // The old plan gives no access but Stripe may still hold it open, such as one left unpaid
    // after its payments failed. It is closed so it doesn't linger, and the new one replaces it.
    if (previous && !ENDED_STATUSES.includes(previous.status)) {
      await stripe().subscriptions.cancel(previous.id);
    }
    await recordAudit(
      {
        action: 'billing.plan_replaced',
        workspaceId,
        meta: { replaced: other.stripeSubscriptionId, by: sub.id },
      },
      db,
    );
  }
  const fields = {
    stripeSubscriptionId: sub.id,
    status: sub.status,
    plan: planOfPrice(item.price),
    interval: item.price.recurring?.interval ?? null,
    quantity: item.quantity ?? null,
    currentPeriodEnd: new Date(item.current_period_end * 1000),
    cancelAtPeriodEnd: cancelling(sub),
  };
  // The plan we had was cancelled, or a cancellation taken back: from Cancel plan here, Stripe's
  // page or its dashboard. Logged when our copy first sees it, so it is logged once whichever of
  // the request, a retry or Stripe's webhook gets here first. Those not made here have nobody to
  // name.
  if (
    row?.stripeSubscriptionId === sub.id &&
    live &&
    LIVE_STATUSES.includes(row.status ?? '') &&
    row.cancelAtPeriodEnd !== fields.cancelAtPeriodEnd
  ) {
    const endsAt = sub.cancel_at ?? item.current_period_end;
    await recordAudit(
      fields.cancelAtPeriodEnd
        ? {
            action: 'billing.cancelled',
            workspaceId,
            actorUserId,
            meta: {
              reason: sub.cancellation_details?.feedback ?? null,
              endsAt: new Date(endsAt * 1000).toISOString(),
            },
          }
        : { action: 'billing.resumed', workspaceId, actorUserId },
      db,
    );
  }
  // A move to another plan, or between monthly and yearly, made here or on Stripe's page. Those
  // made on Stripe's page have nobody to name.
  if (
    row?.stripeSubscriptionId === sub.id &&
    live &&
    row.plan &&
    (row.plan !== fields.plan || row.interval !== fields.interval)
  ) {
    const name = planIdSchema.safeParse(fields.plan).data;
    await recordAudit(
      {
        action: 'billing.plan_changed',
        workspaceId,
        actorUserId,
        meta: {
          from: row.plan,
          plan: fields.plan,
          interval: fields.interval,
          to: `${name ? PLANS[name].name : fields.plan}, ${fields.interval === 'year' ? 'yearly' : 'monthly'}`,
        },
      },
      db,
    );
  }
  await db.subscription.upsert({
    where: { workspaceId },
    create: { workspaceId, stripeCustomerId: customerId, ...fields },
    update: fields,
  });
}

// Keeps Stripe charging for the locations switched on now. Changes are prorated, so a location
// added mid-month costs only the rest of the month.
export async function syncQuantity(workspaceId: string): Promise<void> {
  if (!billingOn()) return;
  const known = await prisma.subscription.findUnique({ where: { workspaceId } });
  if (!known?.stripeSubscriptionId || !LIVE_STATUSES.includes(known.status ?? '')) return;
  await customerLock(known.stripeCustomerId, async (tx) => {
    const row = await tx.subscription.findUnique({ where: { workspaceId } });
    if (!row?.stripeSubscriptionId) return;
    // Counted under the lock, in case a location was switched off while waiting for it, and
    // compared with the copy the last holder saved. Compared before the lock, a change could be
    // passed over as already in line while an update for the old count was still on its way.
    const want = Math.max(1, await locationCount(workspaceId, tx));
    // Our copy is trusted for a day at most. Stripe reports each change back by webhook, but one
    // that never arrives, or a change that reached Stripe late, such as from a holder of the lock
    // that ran out of time, is put right by asking Stripe again.
    const fresh = Date.now() - row.updatedAt.getTime() < DAY;
    if (fresh && row.quantity === want) return;
    const sub = await stripe().subscriptions.retrieve(row.stripeSubscriptionId);
    const item = ourItem(sub);
    if (!item || !LIVE_STATUSES.includes(sub.status) || item.quantity === want) {
      await saveSubscription(tx, sub);
      return;
    }
    const updated = await stripe().subscriptions.update(sub.id, {
      items: [{ id: item.id, quantity: want }],
      proration_behavior: 'create_prorations',
    });
    await saveSubscription(tx, updated);
    await recordAudit(
      {
        action: 'billing.locations_changed',
        workspaceId,
        meta: { from: item.quantity ?? null, to: want },
      },
      tx,
    );
  });
}

// Called when someone switches locations on or off, so the plan, and the Billing page, show the
// new count at once rather than at the next regular check, up to 10 minutes later. Stripe being
// slow or down never stops the change of locations: it waits five seconds for Stripe at most, and
// a failure is put right by that check.
export async function locationsChanged(workspaceId: string): Promise<void> {
  const work = syncQuantity(workspaceId).catch((err) => {
    console.warn('[billing] could not update the location count:', (err as Error).message);
    Sentry.captureException(err, { extra: { workspaceId } });
  });
  await waitAtMost(work, 5_000);
}

const cancelFailed = () =>
  new HttpError(
    OUTSIDE_SERVICE_FAILED,
    "We couldn't cancel this workspace's plan with Stripe, so nothing was deleted. Please try again in a moment.",
    'billing_cancel_failed',
  );

// A deleted workspace, on its own or with its owner's account, stops paying at once. This runs
// before the workspace is marked deleted, so if Stripe can't be reached the deletion stops and the
// owner can try again, rather than a card being charged for a workspace that no longer exists.
export async function cancelForDeletedWorkspace(
  workspaceId: string,
  actorUserId: string | null,
): Promise<void> {
  // No customer means checkout was never opened, so there is nothing to cancel.
  const known = await prisma.subscription.findUnique({ where: { workspaceId } });
  if (!known) return;
  if (!stripeAvailable()) {
    if (!known.stripeSubscriptionId || ENDED_STATUSES.includes(known.status ?? '')) return;
    // Billing was set up and later removed from this server. The plan can't be cancelled from
    // here, so nothing is deleted until someone puts the key back or cancels it in Stripe.
    Sentry.captureMessage('Workspace deletion stopped: its plan needs cancelling in Stripe', {
      extra: { workspaceId, subscription: known.stripeSubscriptionId },
    });
    throw new HttpError(
      OUTSIDE_SERVICE_FAILED,
      "We couldn't cancel this workspace's plan, so nothing was deleted. Please contact us and we'll sort it out.",
      'billing_cancel_failed',
    );
  }
  const allCancelled = await customerLock(known.stripeCustomerId, async (tx) => {
    // A checkout left open in another tab could otherwise still be paid once the workspace is gone.
    const row = await tx.subscription.findUnique({ where: { workspaceId } });
    if (row?.checkoutSessionId) await closeCheckout(row.checkoutSessionId);
    // Stripe's own list rather than our copy, which may not have caught up: it includes a plan
    // paid moments ago, or one that replaced the plan we know about. Anything Stripe hasn't ended
    // is cancelled, including a plan left unpaid or paused.
    const subs = await customerSubscriptions(known.stripeCustomerId).catch(() => {
      throw cancelFailed();
    });
    let cancelledAll = true;
    for (const sub of subs) {
      if (!ourItem(sub) || ENDED_STATUSES.includes(sub.status)) continue;
      const canceled = await stripe()
        .subscriptions.cancel(sub.id)
        .catch(async () => {
          // Already cancelled in Stripe since the list was read is fine.
          const current = await currentSubscription(sub.id).catch(() => null);
          return current && ENDED_STATUSES.includes(current.status) ? current : null;
        });
      // The rest are still tried, so each one cancelled is saved and recorded below.
      if (!canceled) {
        cancelledAll = false;
        continue;
      }
      await saveSubscription(tx, canceled);
      await recordAudit(
        {
          action: 'billing.canceled_on_delete',
          workspaceId,
          actorUserId,
          meta: { subscription: canceled.id },
        },
        tx,
      );
    }
    return cancelledAll;
  });
  // Stopped only now, once the plans that were cancelled are saved: Stripe doesn't undo a cancel,
  // so neither should the record of it.
  if (!allCancelled) throw cancelFailed();
}

// Every subscription the customer has, page by page.
async function customerSubscriptions(customer: string): Promise<Stripe.Subscription[]> {
  const all: Stripe.Subscription[] = [];
  for (;;) {
    const last = all.at(-1);
    const page = await stripe().subscriptions.list({
      customer,
      status: 'all',
      limit: 100,
      ...(last ? { starting_after: last.id } : {}),
    });
    all.push(...page.data);
    if (!page.has_more || page.data.length === 0) return all;
  }
}

// Makes sure a checkout can't be paid any more. Stripe won't expire one that was paid or has
// already expired, which is fine: a plan it started is cancelled with the rest. One that may still
// be open stops the deletion, so the owner can try again.
async function closeCheckout(sessionId: string): Promise<void> {
  const closed = await stripe()
    .checkout.sessions.expire(sessionId)
    .then(
      () => true,
      async () => {
        try {
          const session = await stripe().checkout.sessions.retrieve(sessionId);
          return session.status === 'expired' || session.status === 'complete';
        } catch (err) {
          // Stripe has no such checkout, so nobody can pay it.
          return (err as { code?: string }).code === 'resource_missing';
        }
      },
    );
  if (!closed) throw cancelFailed();
}

onWorkspaceDeleted(cancelForDeletedWorkspace);

// Which subscription an invoice belongs to. Events come in the webhook endpoint's Stripe API
// version, which is the account's default unless stripe:setup pinned it. Older versions (before
// 2025) keep it in `subscription`; newer ones under `parent`. Both are read, so an endpoint made
// by hand in the dashboard still works.
export function invoiceSubscription(invoice: Stripe.Invoice): string | null {
  const current = invoice.parent?.subscription_details?.subscription;
  const older = (invoice as unknown as { subscription?: string | { id: string } | null })
    .subscription;
  const found = current ?? older;
  return found ? idOf(found) : null;
}

// The events the webhook acts on. One already handled is skipped, however often Stripe sends it.
// An event is recorded as handled only once the work is done, so one cut short, even by the server
// stopping halfway, is handled when Stripe sends it again. Handling one twice does no harm: each
// reads the latest state from Stripe.
export async function handleEvent(event: Stripe.Event): Promise<void> {
  const seen = await prisma.stripeEvent.findUnique({
    where: { id: event.id },
    select: { id: true },
  });
  if (seen) return;
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      if (session.mode === 'subscription' && session.subscription) {
        await syncSubscription(
          idOf(session.subscription),
          session.customer ? idOf(session.customer) : null,
        );
      }
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
      await syncSubscription(event.data.object.id, idOf(event.data.object.customer));
      break;
    case 'invoice.paid':
    case 'invoice.payment_failed': {
      const invoice = event.data.object;
      const subscription = invoiceSubscription(invoice);
      if (subscription) {
        await syncSubscription(subscription, invoice.customer ? idOf(invoice.customer) : null);
      }
      break;
    }
    default:
      break;
  }
  await prisma.stripeEvent.createMany({
    data: [{ id: event.id, type: event.type }],
    skipDuplicates: true,
  });
}
