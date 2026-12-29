import type { Prisma, ReplyState } from '@prisma/client';
import type {
  AdminAccountStatus,
  AdminActivityList,
  AdminAttention,
  AdminConnection,
  AdminConnectionList,
  AdminLocation,
  AdminLocationList,
  AdminOverview,
  AdminReviewList,
  AdminUserList,
  AdminWorkspace,
  AdminWorkspaceDetail,
  AdminWorkspaceList,
} from '@replypilot/shared';
import { planIdSchema } from '@replypilot/shared';
import { env } from '../../config';
import { notFound } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { isStaffOwned, staffOwnerSelect, stateOf } from '../billing/service';
import { needsReconnect, usesFakeData } from '../google/connection.service';
import { usingAi } from '../reviews/draft.service';

// Read-only views across every workspace, for the hidden super admin page. Nothing here writes.
// Lists return the newest rows first, up to a cap, with the full count beside them. That is plenty
// while ReplyPilot is small. Real paging can replace the cap once a list outgrows it.

export const LIST_LIMIT = 500;
export const FEED_LIMIT = 200;
const ATTENTION_LIMIT = 100;
const DAY = 86_400_000;

const iso = (date: Date | null | undefined) => date?.toISOString() ?? null;
const average = (value: number | null | undefined) =>
  value === null || value === undefined ? null : Math.round(value * 10) / 10;

const statusOf = (row: {
  deletedAt: Date | null;
  status: 'active' | 'suspended';
}): AdminAccountStatus => (row.deletedAt ? 'deleted' : row.status);

// The same states the inbox's Posted tab shows, so the numbers match what owners see.
const POSTED: ReplyState[] = ['posting', 'pending_google', 'live'];
const postedReply: Prisma.ReplyWhereInput = { state: { in: POSTED } };
// The inbox's To reply and Backlog tabs together: every review still on Google without a posted reply.
const awaitingReply: Prisma.ReviewWhereInput = {
  removedOnGoogleAt: null,
  NOT: { reply: { is: postedReply } },
};
// Counts cover workspaces still in use. Lists show deleted ones too, marked as deleted.
const inUse = { workspace: { deletedAt: null } };

const connectionStatus = (connection: Parameters<typeof needsReconnect>[0]) =>
  needsReconnect(connection) ? ('needs_reconnect' as const) : ('healthy' as const);

export async function overview(now = new Date()): Promise<AdminOverview> {
  const week = new Date(now.getTime() - 7 * DAY);
  const month = new Date(now.getTime() - 30 * DAY);
  const liveUser = { deletedAt: null };
  const reviewCount = (where: Prisma.ReviewWhereInput = {}) =>
    prisma.review.count({ where: { ...inUse, ...where } });
  const replyCount = (where: Prisma.ReplyWhereInput) =>
    prisma.reply.count({ where: { ...inUse, ...where } });

  const [
    users,
    newUsers,
    activeUsers,
    superAdmins,
    workspaces,
    connections,
    locations,
    reviews,
    rating,
    replies,
    jobs,
  ] = await Promise.all([
    prisma.user.count({ where: liveUser }),
    prisma.user.count({ where: { ...liveUser, createdAt: { gte: week } } }),
    prisma.session.findMany({
      where: { lastUsedAt: { gte: week }, user: liveUser },
      distinct: ['userId'],
      select: { userId: true },
    }),
    prisma.user.count({ where: { ...liveUser, isSuperAdmin: true } }),
    prisma.workspace.findMany({
      where: { deletedAt: null },
      select: {
        createdAt: true,
        trialEndsAt: true,
        subscription: { select: { status: true } },
        ...staffOwnerSelect,
      },
    }),
    prisma.googleConnection.findMany({
      where: inUse,
      select: {
        googleEmail: true,
        provider: true,
        dataSource: true,
        status: true,
        apiError: true,
        updatedAt: true,
        workspace: { select: { id: true, name: true } },
      },
    }),
    prisma.location.findMany({
      where: inUse,
      select: {
        title: true,
        status: true,
        lastSyncError: true,
        lastSyncAttemptAt: true,
        updatedAt: true,
        workspace: { select: { id: true, name: true } },
      },
    }),
    Promise.all([
      reviewCount(),
      reviewCount({ createTime: { gte: week } }),
      reviewCount({ createTime: { gte: month } }),
      reviewCount(awaitingReply),
    ]),
    prisma.review.aggregate({ where: inUse, _avg: { starRating: true } }),
    Promise.all([
      replyCount(postedReply),
      replyCount({ postedById: { not: null } }),
      replyCount({ source: 'ai' }),
      replyCount({ state: 'draft' }),
      replyCount({ state: 'rejected' }),
      replyCount({ state: 'failed' }),
    ]),
    prisma.jobRun.findMany({ orderBy: { name: 'asc' } }),
  ]);

  const plans = { free: 0, trial: 0, active: 0, past_due: 0, lapsed: 0, staff: 0 };
  for (const workspace of workspaces) {
    plans[stateOf({ ...workspace, staffOwned: isStaffOwned(workspace) }, now)] += 1;
  }

  const attention: AdminAttention[] = [];
  for (const c of connections) {
    if (needsReconnect(c)) {
      attention.push({
        kind: 'reconnect',
        title: `${c.googleEmail ?? 'A Google account'} needs reconnecting`,
        detail:
          'Google refused its token, so reviews stopped syncing and replies cannot be posted.',
        workspace: c.workspace,
        since: iso(c.updatedAt),
      });
    } else if (c.apiError && !usesFakeData(c)) {
      attention.push({
        kind: 'google_api',
        title: `Google API problem for ${c.googleEmail ?? 'a Google account'}`,
        detail: c.apiError,
        workspace: c.workspace,
        since: iso(c.updatedAt),
      });
    }
  }
  for (const l of locations) {
    if (l.status === 'access_lost') {
      attention.push({
        kind: 'access_lost',
        title: `${l.title} lost access`,
        detail: l.lastSyncError,
        workspace: l.workspace,
        since: iso(l.updatedAt),
      });
    } else if (l.status === 'active' && l.lastSyncError) {
      attention.push({
        kind: 'sync_error',
        title: `${l.title} failed to sync`,
        detail: l.lastSyncError,
        workspace: l.workspace,
        since: iso(l.lastSyncAttemptAt),
      });
    }
  }
  for (const job of jobs) {
    if (job.lastError) {
      attention.push({
        kind: 'job_error',
        title: `Background job ${job.name} failed`,
        detail: job.lastError,
        workspace: null,
        since: iso(job.lastFinishedAt),
      });
    }
  }
  attention.sort((a, b) => (b.since ?? '').localeCompare(a.since ?? ''));

  const [reviewTotal, reviews7d, reviews30d, waiting] = reviews;
  const [posted, postedThroughApp, aiDrafted, drafts, rejected, failed] = replies;
  return {
    users: {
      total: users,
      new7d: newUsers,
      active7d: activeUsers.length,
      superAdmins,
    },
    workspaces: {
      total: workspaces.length,
      new7d: workspaces.filter((w) => w.createdAt >= week).length,
      plans,
    },
    connections: {
      total: connections.length,
      healthy: connections.filter((c) => !usesFakeData(c) && !needsReconnect(c)).length,
      needsReconnect: connections.filter((c) => needsReconnect(c)).length,
      sample: connections.filter((c) => usesFakeData(c)).length,
    },
    locations: {
      active: locations.filter((l) => l.status === 'active').length,
      available: locations.filter((l) => l.status === 'available').length,
      accessLost: locations.filter((l) => l.status === 'access_lost').length,
    },
    reviews: {
      total: reviewTotal,
      last7d: reviews7d,
      last30d: reviews30d,
      awaitingReply: waiting,
      averageRating: average(rating._avg.starRating),
    },
    replies: { posted, postedThroughApp, aiDrafted, drafts, rejected, failed },
    attention: attention.slice(0, ATTENTION_LIMIT),
    jobs: jobs.map((job) => ({
      name: job.name,
      lastStartedAt: iso(job.lastStartedAt),
      lastFinishedAt: iso(job.lastFinishedAt),
      lastError: job.lastError,
    })),
    settings: {
      environment: env.NODE_ENV,
      email: env.EMAIL_PROVIDER,
      billing: env.BILLING_PROVIDER,
      googleData: env.GBP_PROVIDER,
      googleSignIn: env.GOOGLE_SIGNIN_PROVIDER,
      postingToGoogle: env.GOOGLE_POSTING_ENABLED,
      signupMode: env.SIGNUP_MODE,
      aiDrafting: usingAi() ? `OpenAI (${env.OPENAI_MODEL})` : 'off: no OpenAI key',
    },
  };
}

const workspaceInclude = {
  subscription: true,
  members: {
    where: { removedAt: null },
    select: {
      role: true,
      user: { select: { id: true, email: true, name: true, isSuperAdmin: true, deletedAt: true } },
    },
  },
  connections: { select: { provider: true, dataSource: true, status: true } },
  locations: { select: { status: true, lastSyncedAt: true } },
  _count: { select: { reviews: true, replies: { where: postedReply } } },
} satisfies Prisma.WorkspaceInclude;

type WorkspaceRow = Prisma.WorkspaceGetPayload<{ include: typeof workspaceInclude }>;

function toWorkspace(ws: WorkspaceRow, now: Date): AdminWorkspace {
  const ownerUser = ws.members.find((member) => member.role === 'owner')?.user;
  const owner = ownerUser
    ? { id: ownerUser.id, email: ownerUser.email, name: ownerUser.name }
    : null;
  const staffOwned = !!ownerUser?.isSuperAdmin && !ownerUser.deletedAt;
  const synced = ws.locations
    .map((l) => l.lastSyncedAt?.getTime() ?? 0)
    .reduce((latest, time) => Math.max(latest, time), 0);
  const sub = ws.subscription;
  return {
    id: ws.id,
    name: ws.name,
    status: statusOf(ws),
    owner,
    memberCount: ws.members.length,
    plan: {
      state: stateOf({ ...ws, staffOwned }, now),
      tier: sub?.status ? (planIdSchema.safeParse(sub.plan).data ?? null) : null,
      subscriptionStatus: sub?.status ?? null,
      interval: sub?.interval ?? null,
      quantity: sub?.quantity ?? null,
      trialEndsAt: iso(ws.trialEndsAt),
      currentPeriodEnd: iso(sub?.currentPeriodEnd),
      cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
    },
    connectionCount: ws.connections.length,
    reconnectNeeded: ws.connections.filter((c) => needsReconnect(c)).length,
    activeLocationCount: ws.locations.filter((l) => l.status === 'active').length,
    reviewCount: ws._count.reviews,
    postedReplyCount: ws._count.replies,
    lastSyncedAt: synced ? new Date(synced).toISOString() : null,
    createdAt: ws.createdAt.toISOString(),
  };
}

export async function listWorkspaces(now = new Date()): Promise<AdminWorkspaceList> {
  const [total, rows] = await Promise.all([
    prisma.workspace.count(),
    prisma.workspace.findMany({
      include: workspaceInclude,
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
    }),
  ]);
  return { total, rows: rows.map((ws) => toWorkspace(ws, now)) };
}

export async function workspaceDetail(
  workspaceId: string,
  now = new Date(),
): Promise<AdminWorkspaceDetail> {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      ...workspaceInclude,
      members: {
        where: { removedAt: null },
        orderBy: { createdAt: 'asc' },
        select: {
          role: true,
          scopeAllLocations: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              lastLoginAt: true,
              isSuperAdmin: true,
              deletedAt: true,
            },
          },
        },
      },
    },
  });
  if (!ws) throw notFound();
  const [connections, locations] = await Promise.all([
    connectionRows({ workspaceId }),
    locationRows({ workspaceId }),
  ]);
  return {
    workspace: toWorkspace(ws, now),
    stripeCustomerId: ws.subscription?.stripeCustomerId ?? null,
    members: ws.members.map((member) => ({
      userId: member.user.id,
      email: member.user.email,
      name: member.user.name,
      role: member.role,
      allLocations: member.scopeAllLocations,
      joinedAt: member.createdAt.toISOString(),
      lastLoginAt: iso(member.user.lastLoginAt),
    })),
    connections,
    locations,
  };
}

export async function listUsers(): Promise<AdminUserList> {
  const [total, users] = await Promise.all([
    prisma.user.count(),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        deletedAt: true,
        emailVerifiedAt: true,
        isSuperAdmin: true,
        createdAt: true,
        lastLoginAt: true,
        identities: { select: { provider: true } },
        memberships: {
          where: { removedAt: null, workspace: { deletedAt: null } },
          orderBy: { createdAt: 'asc' },
          select: { role: true, workspace: { select: { id: true, name: true } } },
        },
      },
    }),
  ]);
  const seen = await prisma.session.groupBy({
    by: ['userId'],
    where: { userId: { in: users.map((u) => u.id) } },
    _max: { lastUsedAt: true },
  });
  const lastSeen = new Map(seen.map((row) => [row.userId, row._max.lastUsedAt]));
  return {
    total,
    rows: users.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      status: statusOf(user),
      emailVerified: user.emailVerifiedAt !== null,
      signIn: user.identities.map((identity) => identity.provider).sort(),
      superAdmin: user.isSuperAdmin,
      workspaces: user.memberships.map((m) => ({ ...m.workspace, role: m.role })),
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: iso(user.lastLoginAt),
      lastSeenAt: iso(lastSeen.get(user.id)),
    })),
  };
}

async function locationRows(
  where: Prisma.LocationWhereInput,
  take?: number,
): Promise<AdminLocation[]> {
  const rows = await prisma.location.findMany({
    where,
    take,
    orderBy: { createdAt: 'desc' },
    include: {
      workspace: { select: { id: true, name: true } },
      connection: { select: { googleEmail: true, provider: true, dataSource: true, status: true } },
      _count: { select: { reviews: true } },
    },
  });
  const ids = rows.map((row) => row.id);
  const [ratings, waiting] = await Promise.all([
    prisma.review.groupBy({
      by: ['locationId'],
      where: { locationId: { in: ids } },
      _avg: { starRating: true },
    }),
    prisma.review.groupBy({
      by: ['locationId'],
      where: { locationId: { in: ids }, ...awaitingReply },
      _count: { _all: true },
    }),
  ]);
  const ratingOf = new Map(ratings.map((r) => [r.locationId, r._avg.starRating]));
  const waitingOf = new Map(waiting.map((r) => [r.locationId, r._count._all]));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    address: row.address,
    status: row.status,
    workspace: row.workspace,
    googleEmail: row.connection.googleEmail,
    connectionStatus: connectionStatus(row.connection),
    sample: usesFakeData(row.connection),
    reviewCount: row._count.reviews,
    averageRating: average(ratingOf.get(row.id)),
    awaitingReply: waitingOf.get(row.id) ?? 0,
    lastSyncedAt: iso(row.lastSyncedAt),
    lastSyncError: row.lastSyncError,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function listLocations(): Promise<AdminLocationList> {
  const [total, rows] = await Promise.all([prisma.location.count(), locationRows({}, LIST_LIMIT)]);
  return { total, rows };
}

async function connectionRows(
  where: Prisma.GoogleConnectionWhereInput,
  take?: number,
): Promise<AdminConnection[]> {
  // Tokens are left out of the query itself, not just the answer.
  const rows = await prisma.googleConnection.findMany({
    where,
    take,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      googleEmail: true,
      provider: true,
      dataSource: true,
      status: true,
      apiError: true,
      createdById: true,
      createdAt: true,
      updatedAt: true,
      workspace: { select: { id: true, name: true } },
      servedLocations: { select: { status: true } },
    },
  });
  const creatorIds = [...new Set(rows.map((row) => row.createdById).filter((id) => id !== null))];
  const creators = await prisma.user.findMany({
    where: { id: { in: creatorIds } },
    select: { id: true, email: true },
  });
  const emailOf = new Map(creators.map((user) => [user.id, user.email]));
  return rows.map((row) => ({
    id: row.id,
    googleEmail: row.googleEmail,
    workspace: row.workspace,
    provider: row.provider,
    sample: usesFakeData(row),
    status: connectionStatus(row),
    apiError: row.apiError,
    activeLocationCount: row.servedLocations.filter((l) => l.status === 'active').length,
    locationCount: row.servedLocations.length,
    connectedBy: row.createdById ? (emailOf.get(row.createdById) ?? null) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function listConnections(): Promise<AdminConnectionList> {
  const [total, rows] = await Promise.all([
    prisma.googleConnection.count(),
    connectionRows({}, LIST_LIMIT),
  ]);
  return { total, rows };
}

export async function listReviews(): Promise<AdminReviewList> {
  const [total, rows] = await Promise.all([
    prisma.review.count(),
    prisma.review.findMany({
      orderBy: { createTime: 'desc' },
      take: FEED_LIMIT,
      select: {
        id: true,
        createTime: true,
        starRating: true,
        reviewerName: true,
        comment: true,
        location: { select: { id: true, title: true } },
        workspace: { select: { id: true, name: true } },
        reply: { select: { state: true, source: true, text: true, postedAt: true } },
      },
    }),
  ]);
  return {
    total,
    rows: rows.map((row) => ({
      ...row,
      createTime: row.createTime.toISOString(),
      reply: row.reply && { ...row.reply, postedAt: iso(row.reply.postedAt) },
    })),
  };
}

export async function listActivity(): Promise<AdminActivityList> {
  const [total, rows] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: FEED_LIMIT,
      include: {
        actor: { select: { email: true } },
        workspace: { select: { id: true, name: true } },
      },
    }),
  ]);
  return {
    total,
    rows: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      action: row.action,
      actor: row.actor?.email ?? null,
      workspace: row.workspace,
      targetType: row.targetType,
      meta:
        row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta)
          ? (row.meta as Record<string, unknown>)
          : {},
    })),
  };
}
