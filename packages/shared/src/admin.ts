import { z } from 'zod';
import { billingStateSchema } from './billing';
import { planIdSchema } from './plans';
import { memberRoleSchema } from './permissions';

// What the hidden super admin page reads. Each schema is also the server's allowlist: a field
// that isn't listed here never leaves the API, so tokens and hashes can't slip out.

const isoDate = z.string();
const ref = z.object({ id: z.string(), name: z.string() });

// The newest rows first, at most a fixed number, and how many there are in all.
const listOf = <T extends z.ZodTypeAny>(row: T) =>
  z.object({ total: z.number(), rows: z.array(row) });

export const adminAccountStatusSchema = z.enum(['active', 'suspended', 'deleted']);
export type AdminAccountStatus = z.infer<typeof adminAccountStatusSchema>;

export const adminAttentionSchema = z.object({
  kind: z.enum(['reconnect', 'access_lost', 'sync_error', 'google_api', 'job_error']),
  title: z.string(),
  detail: z.string().nullable(),
  workspace: ref.nullable(),
  since: isoDate.nullable(),
});
export type AdminAttention = z.infer<typeof adminAttentionSchema>;

export const adminJobSchema = z.object({
  name: z.string(),
  lastStartedAt: isoDate.nullable(),
  lastFinishedAt: isoDate.nullable(),
  lastError: z.string().nullable(),
});
export type AdminJob = z.infer<typeof adminJobSchema>;

export const adminOverviewResponse = z.object({
  users: z.object({
    total: z.number(),
    new7d: z.number(),
    active7d: z.number(),
    superAdmins: z.number(),
  }),
  workspaces: z.object({
    total: z.number(),
    new7d: z.number(),
    plans: z.object({
      free: z.number(),
      trial: z.number(),
      active: z.number(),
      past_due: z.number(),
      lapsed: z.number(),
      staff: z.number(),
    }),
  }),
  connections: z.object({
    total: z.number(),
    healthy: z.number(),
    needsReconnect: z.number(),
    sample: z.number(),
  }),
  locations: z.object({ active: z.number(), available: z.number(), accessLost: z.number() }),
  reviews: z.object({
    total: z.number(),
    last7d: z.number(),
    last30d: z.number(),
    awaitingReply: z.number(),
    averageRating: z.number().nullable(),
  }),
  replies: z.object({
    posted: z.number(),
    postedThroughApp: z.number(),
    aiDrafted: z.number(),
    drafts: z.number(),
    rejected: z.number(),
    failed: z.number(),
  }),
  attention: z.array(adminAttentionSchema),
  jobs: z.array(adminJobSchema),
  settings: z.object({
    environment: z.string(),
    email: z.string(),
    billing: z.string(),
    googleData: z.string(),
    googleSignIn: z.string(),
    postingToGoogle: z.boolean(),
    signupMode: z.string(),
    aiDrafting: z.string(),
  }),
});
export type AdminOverview = z.infer<typeof adminOverviewResponse>;

export const adminPlanSchema = z.object({
  state: billingStateSchema,
  // Which plan the workspace pays for. Empty without a subscription.
  tier: planIdSchema.nullable(),
  subscriptionStatus: z.string().nullable(),
  interval: z.string().nullable(),
  quantity: z.number().nullable(),
  trialEndsAt: isoDate.nullable(),
  currentPeriodEnd: isoDate.nullable(),
  cancelAtPeriodEnd: z.boolean(),
});
export type AdminPlan = z.infer<typeof adminPlanSchema>;

export const adminWorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: adminAccountStatusSchema,
  owner: z.object({ id: z.string(), email: z.string(), name: z.string().nullable() }).nullable(),
  memberCount: z.number(),
  plan: adminPlanSchema,
  connectionCount: z.number(),
  reconnectNeeded: z.number(),
  activeLocationCount: z.number(),
  reviewCount: z.number(),
  postedReplyCount: z.number(),
  lastSyncedAt: isoDate.nullable(),
  createdAt: isoDate,
});
export type AdminWorkspace = z.infer<typeof adminWorkspaceSchema>;
export const adminWorkspaceList = listOf(adminWorkspaceSchema);
export type AdminWorkspaceList = z.infer<typeof adminWorkspaceList>;

export const adminUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  status: adminAccountStatusSchema,
  emailVerified: z.boolean(),
  signIn: z.array(z.enum(['password', 'google'])),
  superAdmin: z.boolean(),
  workspaces: z.array(ref.extend({ role: memberRoleSchema })),
  createdAt: isoDate,
  lastLoginAt: isoDate.nullable(),
  lastSeenAt: isoDate.nullable(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;
export const adminUserList = listOf(adminUserSchema);
export type AdminUserList = z.infer<typeof adminUserList>;

export const adminLocationSchema = z.object({
  id: z.string(),
  title: z.string(),
  address: z.string().nullable(),
  status: z.enum(['available', 'active', 'access_lost']),
  workspace: ref,
  googleEmail: z.string().nullable(),
  connectionStatus: z.enum(['healthy', 'needs_reconnect']),
  sample: z.boolean(),
  reviewCount: z.number(),
  averageRating: z.number().nullable(),
  awaitingReply: z.number(),
  lastSyncedAt: isoDate.nullable(),
  lastSyncError: z.string().nullable(),
  createdAt: isoDate,
});
export type AdminLocation = z.infer<typeof adminLocationSchema>;
export const adminLocationList = listOf(adminLocationSchema);
export type AdminLocationList = z.infer<typeof adminLocationList>;

export const adminConnectionSchema = z.object({
  id: z.string(),
  googleEmail: z.string().nullable(),
  workspace: ref,
  provider: z.enum(['mock', 'live']),
  sample: z.boolean(),
  status: z.enum(['healthy', 'needs_reconnect']),
  apiError: z.string().nullable(),
  activeLocationCount: z.number(),
  locationCount: z.number(),
  connectedBy: z.string().nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
export type AdminConnection = z.infer<typeof adminConnectionSchema>;
export const adminConnectionList = listOf(adminConnectionSchema);
export type AdminConnectionList = z.infer<typeof adminConnectionList>;

export const adminWorkspaceDetail = z.object({
  workspace: adminWorkspaceSchema,
  stripeCustomerId: z.string().nullable(),
  members: z.array(
    z.object({
      userId: z.string(),
      email: z.string(),
      name: z.string().nullable(),
      role: memberRoleSchema,
      allLocations: z.boolean(),
      joinedAt: isoDate,
      lastLoginAt: isoDate.nullable(),
    }),
  ),
  connections: z.array(adminConnectionSchema),
  locations: z.array(adminLocationSchema),
});
export type AdminWorkspaceDetail = z.infer<typeof adminWorkspaceDetail>;

export const adminReviewSchema = z.object({
  id: z.string(),
  createTime: isoDate,
  starRating: z.number(),
  reviewerName: z.string().nullable(),
  comment: z.string().nullable(),
  location: z.object({ id: z.string(), title: z.string() }),
  workspace: ref,
  reply: z
    .object({
      state: z.enum([
        'drafting',
        'draft',
        'posting',
        'pending_google',
        'live',
        'rejected',
        'failed',
      ]),
      source: z.enum(['ai', 'human', 'google']),
      text: z.string(),
      postedAt: isoDate.nullable(),
    })
    .nullable(),
});
export type AdminReview = z.infer<typeof adminReviewSchema>;
export const adminReviewList = listOf(adminReviewSchema);
export type AdminReviewList = z.infer<typeof adminReviewList>;

export const adminActivitySchema = z.object({
  id: z.string(),
  createdAt: isoDate,
  action: z.string(),
  actor: z.string().nullable(),
  workspace: ref.nullable(),
  targetType: z.string().nullable(),
  meta: z.record(z.string(), z.unknown()),
});
export type AdminActivity = z.infer<typeof adminActivitySchema>;
export const adminActivityList = listOf(adminActivitySchema);
export type AdminActivityList = z.infer<typeof adminActivityList>;
