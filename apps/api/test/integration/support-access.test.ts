import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { grantSuperAdmin, removeSuperAdmin } from '../../src/modules/admin/super-admins';
import { signup, testApp, type TestUser } from '../helpers/app';
import { resetDb } from '../helpers/db';
import { connectGoogle, verifyEmail } from '../helpers/google';

let app: FastifyInstance;

beforeAll(async () => {
  app = await testApp();
});
afterAll(() => app.close());
beforeEach(() => resetDb());

const call = (method: 'GET' | 'POST' | 'PATCH', path: string, user: TestUser, payload?: object) =>
  app.inject({ method, url: `/api/v1${path}`, headers: user.headers, payload });

// A customer's workspace, and a member of ReplyPilot's staff who isn't in it.
async function customerAndStaff() {
  const customer = await signup(app, { businessName: 'Corner Shop' });
  const staff = await signup(app);
  await grantSuperAdmin(staff.email);
  return { customer, staff, ws: `/workspaces/${customer.workspaceId}` };
}

describe('support access', () => {
  it('lets a super admin work in any workspace as its owner, without joining it', async () => {
    const { customer, staff, ws } = await customerAndStaff();

    expect((await call('GET', ws, staff)).statusCode).toBe(200);
    const renamed = await call('PATCH', ws, staff, { name: 'Corner Shop Ltd' });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json().name).toBe('Corner Shop Ltd');

    // Nothing was joined, so the customer's team is still just them.
    const members = (await call('GET', `${ws}/members`, customer)).json().members;
    expect(members.map((m: { email: string }) => m.email)).toEqual([customer.email]);
    expect(await prisma.workspaceMember.count({ where: { userId: staff.id } })).toBe(1);
  });

  it('is refused to everyone else, as if the workspace did not exist', async () => {
    const { ws } = await customerAndStaff();
    const stranger = await signup(app);
    expect((await call('GET', ws, stranger)).statusCode).toBe(404);
  });

  it('ends on the next request once super admin is taken away', async () => {
    const { staff, ws } = await customerAndStaff();
    expect((await call('GET', ws, staff)).statusCode).toBe(200);
    await removeSuperAdmin(staff.email);
    expect((await call('GET', ws, staff)).statusCode).toBe(404);
  });

  it('does not reach a deleted workspace', async () => {
    const { customer, staff, ws } = await customerAndStaff();
    await prisma.workspace.update({
      where: { id: customer.workspaceId },
      data: { deletedAt: new Date() },
    });
    expect((await call('GET', ws, staff)).statusCode).toBe(404);
  });

  it('refuses leaving and handing over ownership, which need a real membership', async () => {
    const { customer, staff, ws } = await customerAndStaff();
    const leave = await call('POST', `${ws}/leave`, staff);
    expect(leave.statusCode).toBe(409);
    expect(leave.json().error.code).toBe('support_access');

    const ownerRow = await prisma.workspaceMember.findFirstOrThrow({
      where: { workspaceId: customer.workspaceId, userId: customer.id },
    });
    const transfer = await call('POST', `${ws}/transfer-ownership`, staff, {
      memberId: ownerRow.id,
    });
    expect(transfer.statusCode).toBe(409);
    expect(
      (await prisma.workspaceMember.findUniqueOrThrow({ where: { id: ownerRow.id } })).role,
    ).toBe('owner');
  });

  it("shows the customer the work as ReplyPilot support, never the staff member's details", async () => {
    const { customer, staff, ws } = await customerAndStaff();
    await call('PATCH', ws, staff, { name: 'Corner Shop Ltd' });
    await call('PATCH', ws, customer, { name: 'Corner Shop' });

    const res = await call('GET', `${ws}/activity`, customer);
    expect(res.body).not.toContain(staff.email);
    const names = res.json().items.map((item: { actorName: string | null }) => item.actorName);
    expect(names.slice(0, 2)).toEqual(['Test Owner', 'AI Review Expert support']);
  });

  it("leaves out the Google account a support person connects, but not the customer's", async () => {
    const { customer, staff, ws } = await customerAndStaff();
    await verifyEmail(app, staff);
    await verifyEmail(app, customer);
    const staffGoogle = 'staff-google@sample.test';
    const customerGoogle = 'shop-google@sample.test';
    const viaSupport = await connectGoogle(app, staff, {
      email: staffGoogle,
      workspaceId: customer.workspaceId,
    });
    expect(viaSupport.redirect.searchParams.get('google_connected')).toBe('true');
    await connectGoogle(app, customer, { email: customerGoogle, scenario: 'multi' });

    const res = await call('GET', `${ws}/activity`, customer);
    expect(res.body).not.toContain(staffGoogle);
    const connected = res
      .json()
      .items.filter((item: { action: string }) => item.action === 'google.connected');
    expect(connected).toEqual([
      expect.objectContaining({ actorName: 'Test Owner', meta: { email: customerGoogle } }),
      expect.objectContaining({ actorName: 'AI Review Expert support', meta: {} }),
    ]);
  });

  it('keeps the real role of a super admin who is a member', async () => {
    const { customer, staff, ws } = await customerAndStaff();
    await prisma.workspaceMember.create({
      data: { workspaceId: customer.workspaceId, userId: staff.id, role: 'member' },
    });
    expect((await call('GET', ws, staff)).statusCode).toBe(200);
    expect((await call('PATCH', ws, staff, { name: 'Renamed' })).statusCode).toBe(403);
  });
});
