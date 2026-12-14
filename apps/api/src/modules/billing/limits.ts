import {
  PLANS,
  SALES_EMAIL,
  TRIAL_PLAN,
  planIdSchema,
  smallestPlanFor,
  type BillingState,
  type PlanId,
  type PlanLimits,
} from '@replypilot/shared';
import type { Prisma } from '@prisma/client';
import { HttpError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';

// The plan whose rules a workspace follows now. Empty when nothing is limited: billing is switched
// off on this server, or ReplyPilot staff own the workspace. A free trial has every Premium feature.
// A plan chosen during the trial applies from the moment it is chosen. A workspace whose plan or
// trial has ended keeps the rules of the plan it had, or the smallest plan's.
export function rulesPlan(state: BillingState, stored: string | null | undefined): PlanId | null {
  if (state === 'free' || state === 'staff') return null;
  if (state === 'trial') return TRIAL_PLAN;
  const parsed = planIdSchema.safeParse(stored);
  if (parsed.success) return parsed.data;
  // A live plan saved before plans were stored is on the early price.
  return state === 'lapsed' ? 'basic' : 'early';
}

export function limitsFor(state: BillingState, stored: string | null | undefined, people: number) {
  const plan = rulesPlan(state, stored);
  const rules = plan ? PLANS[plan] : null;
  return {
    plan,
    trial: state === 'trial',
    users: rules?.users ?? null,
    usersInWorkspace: people,
    voicePerLocation: rules?.voicePerLocation ?? true,
    sentiment: rules?.sentiment ?? true,
    activityLog: rules?.activityLog ?? true,
    reportDownloads: rules?.reportDownloads ?? true,
  } satisfies PlanLimits;
}

// The people a plan's user limit counts: members, the owner included, and invitations still
// waiting, so an invitation sent is a place kept for that person.
export async function peopleInWorkspace(
  workspaceId: string,
  db: Prisma.TransactionClient = prisma,
): Promise<number> {
  const members = await db.workspaceMember.count({ where: { workspaceId, removedAt: null } });
  const waiting = await db.workspaceInvitation.count({
    where: {
      workspaceId,
      acceptedAt: null,
      revokedAt: null,
      declinedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  return members + waiting;
}

// Held, until the caller's transaction ends, by an invitation and by a move to another plan. Each
// counts the people in the workspace against a plan, so they take turns: otherwise an invitation
// could pass on the old plan while the move passes without counting it.
export async function holdPlaces(workspaceId: string, tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`places:${workspaceId}`}, 0))`;
}

const people = (n: number) => (n === 1 ? 'one user' : `up to ${n} people`);

// A plan smaller than the team already in the workspace is refused. Nobody is ever removed by a
// change of plan, so the owner chooses who goes first.
export function assertPlanFits(plan: PlanId, inWorkspace: number): void {
  const users = PLANS[plan].users;
  if (users === null || inWorkspace <= users) return;
  const over = inWorkspace - users;
  throw new HttpError(
    409,
    `${PLANS[plan].name} is for ${people(users)}, and this workspace has ${inWorkspace}, counting invitations still waiting. Remove ${over === 1 ? 'one' : over} under Settings, Team, or choose a bigger plan.`,
    'plan_too_small',
  );
}

// An invitation is refused once every place on the plan is taken.
export function assertRoomToInvite(limits: PlanLimits): void {
  const { plan, users, usersInWorkspace } = limits;
  if (!plan || users === null || usersInWorkspace < users) return;
  const bigger = smallestPlanFor(usersInWorkspace + 1);
  const includes = limits.trial
    ? `The free trial includes ${people(users)}`
    : `The ${PLANS[plan].name} plan includes ${people(users)}`;
  const next = bigger
    ? `Move to ${PLANS[bigger].name} under Settings, Billing, to invite more.`
    : `Write to ${SALES_EMAIL} about the ${PLANS.enterprise.name} plan for a bigger team.`;
  throw new HttpError(
    403,
    `${includes}, counting invitations still waiting. ${next}`,
    'plan_limit',
  );
}
