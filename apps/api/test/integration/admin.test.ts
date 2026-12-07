import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import {
  grantSuperAdmin,
  listSuperAdmins,
  removeSuperAdmin,
  SuperAdminError,
} from '../../src/modules/admin/super-admins';
import { signup, testApp, type TestUser } from '../helpers/app';
import { resetDb } from '../helpers/db';
import { addLocation } from '../helpers/seed-location';

let app: FastifyInstance;

beforeAll(async () => {
  app = await testApp();
});
afterAll(() => app.close());
beforeEach(() => resetDb());

const me = (user: TestUser) =>
  app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: user.headers });

describe('super admin flag', () => {
  it('is granted and removed only by email, and is audited without a workspace', async () => {
    const user = await signup(app);
    const upper = user.email.toUpperCase();

    expect((await grantSuperAdmin(` ${upper} `)).changed).toBe(true);
    expect((await grantSuperAdmin(user.email)).changed).toBe(false);
    expect((await listSuperAdmins()).map((row) => row.email)).toEqual([user.email]);

    expect((await removeSuperAdmin(upper)).changed).toBe(true);
    expect(await listSuperAdmins()).toEqual([]);

    const audit = await prisma.auditLog.findMany({
      where: { targetId: user.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(audit.map((row) => [row.action, row.workspaceId])).toEqual([
      ['platform.super_admin_granted', null],
      ['platform.super_admin_removed', null],
    ]);
  });

  it('refuses an email with no account, so a typo is noticed', async () => {
    await expect(grantSuperAdmin('nobody@business.test')).rejects.toBeInstanceOf(SuperAdminError);
  });

  it('shows in /me only for a super admin, and is absent rather than false for everyone else', async () => {
    const staff = await signup(app);
    const customer = await signup(app);
    await grantSuperAdmin(staff.email);

    expect((await me(staff)).json().user.superAdmin).toBe(true);
    const body = (await me(customer)).body;
    expect(body).not.toContain('superAdmin');
  });
});

const ACCESS_TOKEN = 'ya29.secret-access-token-for-the-test';
const REFRESH_TOKEN = '1//secret-refresh-token-for-the-test';

const adminRoutes = () =>
  app.routeAccess.filter((route) => route.access === 'super_admin' && route.method !== 'HEAD');
const urlOf = (url: string, workspaceId: string) => url.replace(':id', workspaceId);
// Every answer carries its own request id, so that is the one part that may differ.
const withoutRequestId = (body: { error: Record<string, unknown> }) => {
  const { requestId: _id, ...error } = body.error;
  return error;
};
const get = (url: string, user?: TestUser) =>
  app.inject({ method: 'GET', url, headers: user?.headers ?? {} });

// A business with a profile, three reviews (one answered on Google through the app, one with an
// AI draft, one untouched) and a live Google account that Google has stopped accepting.
async function businessWithData(owner: TestUser) {
  const location = await addLocation(owner.workspaceId, 'Corner Shop');
  await prisma.googleConnection.create({
    data: {
      workspaceId: owner.workspaceId,
      provider: 'live',
      googleUserId: 'google-user-1',
      googleEmail: 'owner-google@business.test',
      accessToken: ACCESS_TOKEN,
      refreshToken: REFRESH_TOKEN,
      status: 'needs_reconnect',
    },
  });
  const review = (n: number, stars: number) =>
    prisma.review.create({
      data: {
        workspaceId: owner.workspaceId,
        locationId: location.id,
        googleReviewId: `review-${n}`,
        reviewerName: `Reviewer ${n}`,
        starRating: stars,
        comment: `Comment ${n}`,
        createTime: new Date(),
      },
    });
  const [posted, drafted] = await Promise.all([review(1, 5), review(2, 2), review(3, 4)]);
  await prisma.reply.create({
    data: {
      workspaceId: owner.workspaceId,
      reviewId: posted.id,
      text: 'Thank you!',
      source: 'ai',
      state: 'live',
      postedAt: new Date(),
      postedById: owner.id,
    },
  });
  await prisma.reply.create({
    data: {
      workspaceId: owner.workspaceId,
      reviewId: drafted.id,
      text: 'Sorry to hear that.',
      source: 'ai',
      state: 'draft',
    },
  });
  return location;
}

describe('admin routes', () => {
  it('exist for every tab of the admin page', () => {
    expect(
      adminRoutes()
        .map((route) => route.url)
        .sort(),
    ).toEqual(
      [
        '/api/v1/admin/activity',
        '/api/v1/admin/connections',
        '/api/v1/admin/locations',
        '/api/v1/admin/overview',
        '/api/v1/admin/reviews',
        '/api/v1/admin/users',
        '/api/v1/admin/workspaces',
        '/api/v1/admin/workspaces/:id',
      ].sort(),
    );
  });

  it('look exactly like a missing address to a logged-in user who is not a super admin', async () => {
    const owner = await signup(app);
    const unknown = await get('/api/v1/admin/no-such-page', owner);
    expect(unknown.statusCode).toBe(404);
    for (const route of adminRoutes()) {
      const res = await get(urlOf(route.url, owner.workspaceId), owner);
      expect(res.statusCode, route.url).toBe(404);
      expect(withoutRequestId(res.json()), route.url).toEqual(withoutRequestId(unknown.json()));
    }
  });

  it('ask anonymous visitors to log in, like every other private route', async () => {
    const owner = await signup(app);
    for (const route of adminRoutes()) {
      expect((await get(urlOf(route.url, owner.workspaceId))).statusCode, route.url).toBe(401);
    }
  });

  it('show a super admin the data of every workspace', async () => {
    const staff = await signup(app, { businessName: 'ReplyPilot HQ' });
    const owner = await signup(app, { businessName: 'Corner Shop Ltd' });
    await grantSuperAdmin(staff.email);
    const location = await businessWithData(owner);

    const overview = (await get('/api/v1/admin/overview', staff)).json();
    expect(overview.users).toMatchObject({ total: 2, new7d: 2, superAdmins: 1 });
    expect(overview.workspaces.total).toBe(2);
    expect(overview.connections).toMatchObject({ total: 2, needsReconnect: 1, sample: 1 });
    expect(overview.locations).toMatchObject({ active: 1, accessLost: 0 });
    expect(overview.reviews).toMatchObject({ total: 3, last7d: 3, awaitingReply: 2 });
    expect(overview.reviews.averageRating).toBeCloseTo(3.7, 1);
    expect(overview.replies).toMatchObject({
      posted: 1,
      postedThroughApp: 1,
      aiDrafted: 2,
      drafts: 1,
    });
    expect(overview.attention).toEqual([
      expect.objectContaining({
        kind: 'reconnect',
        title: 'owner-google@business.test needs reconnecting',
        workspace: { id: owner.workspaceId, name: 'Corner Shop Ltd' },
      }),
    ]);

    const workspaces = (await get('/api/v1/admin/workspaces', staff)).json();
    expect(workspaces.total).toBe(2);
    const shop = workspaces.rows.find((row: { id: string }) => row.id === owner.workspaceId);
    expect(shop).toMatchObject({
      name: 'Corner Shop Ltd',
      status: 'active',
      owner: { email: owner.email },
      memberCount: 1,
      connectionCount: 2,
      reconnectNeeded: 1,
      activeLocationCount: 1,
      reviewCount: 3,
      postedReplyCount: 1,
    });

    const detail = (await get(`/api/v1/admin/workspaces/${owner.workspaceId}`, staff)).json();
    expect(detail.members).toEqual([
      expect.objectContaining({ email: owner.email, role: 'owner' }),
    ]);
    expect(detail.locations.map((l: { title: string }) => l.title)).toEqual(['Corner Shop']);
    expect(detail.connections).toHaveLength(2);

    const users = (await get('/api/v1/admin/users', staff)).json();
    expect(users.total).toBe(2);
    expect(
      users.rows.map((u: { email: string; superAdmin: boolean }) => [u.email, u.superAdmin]),
    ).toEqual(
      expect.arrayContaining([
        [staff.email, true],
        [owner.email, false],
      ]),
    );

    const locations = (await get('/api/v1/admin/locations', staff)).json();
    expect(locations.rows).toEqual([
      expect.objectContaining({
        id: location.id,
        reviewCount: 3,
        awaitingReply: 2,
        workspace: { id: owner.workspaceId, name: 'Corner Shop Ltd' },
      }),
    ]);

    const connections = (await get('/api/v1/admin/connections', staff)).json();
    expect(
      connections.rows.map((c: { googleEmail: string; status: string }) => [
        c.googleEmail,
        c.status,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ['owner-google@business.test', 'needs_reconnect'],
        ['seed@example.test', 'healthy'],
      ]),
    );

    const reviews = (await get('/api/v1/admin/reviews', staff)).json();
    expect(reviews.total).toBe(3);
    expect(
      reviews.rows.find((r: { comment: string }) => r.comment === 'Comment 1').reply,
    ).toMatchObject({ state: 'live', source: 'ai', text: 'Thank you!' });

    const activity = (await get('/api/v1/admin/activity', staff)).json();
    expect(activity.total).toBeGreaterThan(0);
    expect(
      activity.rows.some(
        (row: { action: string }) => row.action === 'platform.super_admin_granted',
      ),
    ).toBe(true);
  });

  it('never send a token, a hash or a secret, even to a super admin', async () => {
    const staff = await signup(app);
    const owner = await signup(app);
    await grantSuperAdmin(staff.email);
    await businessWithData(owner);
    const forbidden = [
      ACCESS_TOKEN,
      REFRESH_TOKEN,
      'accessToken',
      'refreshToken',
      'passwordHash',
      'tokenHash',
      'refreshTokenHash',
      '$2a$',
      '$2b$',
    ];
    for (const route of adminRoutes()) {
      const res = await get(urlOf(route.url, owner.workspaceId), staff);
      expect(res.statusCode, route.url).toBe(200);
      for (const secret of forbidden)
        expect(res.body, `${route.url} ${secret}`).not.toContain(secret);
    }
  });

  it('stop working on the very next request once the flag is removed', async () => {
    const staff = await signup(app);
    await grantSuperAdmin(staff.email);
    expect((await get('/api/v1/admin/overview', staff)).statusCode).toBe(200);
    await removeSuperAdmin(staff.email);
    expect((await get('/api/v1/admin/overview', staff)).statusCode).toBe(404);
  });

  it('answer 404 for a workspace that does not exist', async () => {
    const staff = await signup(app);
    await grantSuperAdmin(staff.email);
    const res = await get('/api/v1/admin/workspaces/00000000-0000-4000-8000-000000000000', staff);
    expect(res.statusCode).toBe(404);
  });
});
