import {
  adminActivityList,
  adminConnectionList,
  adminLocationList,
  adminOverviewResponse,
  adminReviewList,
  adminUserList,
  adminWorkspaceDetail,
  adminWorkspaceList,
  uuidSchema,
} from '@replypilot/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import * as admin from './service';

// The hidden super admin page. Every route here is read-only and marked super_admin, which the
// access plugin insists on for anything under /api/v1/admin.
export async function adminRoutes(instance: FastifyInstance): Promise<void> {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const config = { access: 'super_admin' as const };

  app.get('/overview', { config, schema: { response: { 200: adminOverviewResponse } } }, async () =>
    admin.overview(),
  );
  app.get('/workspaces', { config, schema: { response: { 200: adminWorkspaceList } } }, async () =>
    admin.listWorkspaces(),
  );
  app.get(
    '/workspaces/:id',
    {
      config,
      schema: { params: z.object({ id: uuidSchema }), response: { 200: adminWorkspaceDetail } },
    },
    async (request) => admin.workspaceDetail(request.params.id),
  );
  app.get('/users', { config, schema: { response: { 200: adminUserList } } }, async () =>
    admin.listUsers(),
  );
  app.get('/locations', { config, schema: { response: { 200: adminLocationList } } }, async () =>
    admin.listLocations(),
  );
  app.get(
    '/connections',
    { config, schema: { response: { 200: adminConnectionList } } },
    async () => admin.listConnections(),
  );
  app.get('/reviews', { config, schema: { response: { 200: adminReviewList } } }, async () =>
    admin.listReviews(),
  );
  app.get('/activity', { config, schema: { response: { 200: adminActivityList } } }, async () =>
    admin.listActivity(),
  );
}
