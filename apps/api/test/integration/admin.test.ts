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
