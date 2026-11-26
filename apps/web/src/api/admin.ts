import type {
  AdminActivityList,
  AdminConnectionList,
  AdminLocationList,
  AdminOverview,
  AdminReviewList,
  AdminUserList,
  AdminWorkspaceDetail,
  AdminWorkspaceList,
} from '@replypilot/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from './client';

// The hidden super admin page's data. Every key starts with 'admin', so one refresh reloads it all.
const useAdmin = <T>(path: string, enabled = true) =>
  useQuery({
    queryKey: ['admin', path],
    queryFn: () => api.get<T>(`/admin${path}`),
    staleTime: 30_000,
    enabled,
  });

export const useAdminOverview = () => useAdmin<AdminOverview>('/overview');
export const useAdminWorkspaces = () => useAdmin<AdminWorkspaceList>('/workspaces');
export const useAdminWorkspace = (id: string | null) =>
  useAdmin<AdminWorkspaceDetail>(`/workspaces/${id}`, id !== null);
export const useAdminUsers = () => useAdmin<AdminUserList>('/users');
export const useAdminLocations = () => useAdmin<AdminLocationList>('/locations');
export const useAdminConnections = () => useAdmin<AdminConnectionList>('/connections');
export const useAdminReviews = () => useAdmin<AdminReviewList>('/reviews');
export const useAdminActivity = () => useAdmin<AdminActivityList>('/activity');
