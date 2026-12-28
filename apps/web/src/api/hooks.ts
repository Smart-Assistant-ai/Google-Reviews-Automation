import type {
  ActivityItem,
  AuthConfig,
  BillingStatus,
  GoogleStatus,
  Invitation,
  InvoiceList,
  Member,
  PlanDetails,
  ReviewList,
  ReviewTab,
  Review,
  Stats,
  VoiceResponse,
} from '@replypilot/shared';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useAuth } from '../auth/AuthContext';
import { setBillingTimeZone } from '../components/billingZone';
import { api } from './client';

export function useWorkspaceId(): string {
  const { workspace } = useAuth();
  return workspace?.id ?? '';
}

export const wsPath = (workspaceId: string, path: string) => `/workspaces/${workspaceId}${path}`;

export function useAuthConfig() {
  return useQuery({
    queryKey: ['auth-config'],
    queryFn: () => api.get<AuthConfig>('/auth/config'),
    staleTime: 60_000,
  });
}

// The workspace's plan. Every member sees it, so the app can say why drafting has stopped.
export function useBilling() {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['billing', id],
    queryFn: async () => {
      const status = await api.get<BillingStatus>(wsPath(id, '/billing'));
      // Before anything shows a billing date. The same for every workspace on this server.
      setBillingTimeZone(status.timeZone);
      return status;
    },
    enabled: !!id,
    staleTime: 60_000,
    // During the trial, asks again just after it ends, so the banner and the buttons change with
    // it rather than at the next page load. At most hourly, since timers that long are unreliable.
    refetchInterval: (query) => {
      const { data } = query.state;
      if (data?.state !== 'trial' || !data.trialEndsAt) return false;
      const untilEnd = Date.parse(data.trialEndsAt) - Date.now() + 1000;
      return Math.min(Math.max(untilEnd, 30_000), 60 * 60_000);
    },
  });
}

// The card, the next charge and the invoices, read from Stripe for the owner's Billing tab. They
// sit under the plan's key, so anything that asks for the plan again asks for these too.
export function useBillingDetails(enabled: boolean) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['billing', id, 'details'],
    queryFn: () => api.get<PlanDetails>(wsPath(id, '/billing/details')),
    enabled: enabled && !!id,
    staleTime: 60_000,
  });
}

export function useInvoices(enabled: boolean) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['billing', id, 'invoices'],
    queryFn: () => api.get<InvoiceList>(wsPath(id, '/billing/invoices')),
    enabled: enabled && !!id,
    staleTime: 60_000,
  });
}

export function useGoogleStatus() {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['google-status', id],
    queryFn: () => api.get<GoogleStatus>(wsPath(id, '/google/status')),
    enabled: !!id,
  });
}

export interface ReviewFilters {
  locationId?: string;
  tab: ReviewTab;
  stars?: string;
  q?: string;
  page: number;
  pageSize?: number;
}

// Reviews change without anyone touching this screen: a sync brings in new ones, a colleague posts a
// reply. So what is on screen is read again on coming back to it, and every minute while in view.
const LIVE = { refetchOnWindowFocus: true, refetchInterval: 60_000 } as const;

export function useReviews(filters: ReviewFilters, poll: boolean) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['reviews', id, filters],
    queryFn: () => api.get<ReviewList>(wsPath(id, '/reviews'), filters),
    enabled: !!id,
    placeholderData: keepPreviousData,
    ...LIVE,
    ...(poll ? { refetchInterval: 3000 } : {}),
  });
}

// How many reviews wait for a reply, for the sidebar and the browser tab. It sits under 'reviews'
// so it refreshes whenever the inbox does, and checks again every minute for newly synced reviews.
export function useTodoCount(locationId?: string) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['reviews', id, 'todo-count', locationId],
    queryFn: () =>
      api
        .get<ReviewList>(wsPath(id, '/reviews'), { tab: 'todo', page: 1, pageSize: 1, locationId })
        .then((res) => res.counts.todo),
    enabled: !!id,
    ...LIVE,
  });
}

export function useReview(reviewId: string | null, poll: boolean) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['review', id, reviewId],
    queryFn: () => api.get<Review>(wsPath(id, `/reviews/${reviewId}`)),
    enabled: !!id && !!reviewId,
    ...LIVE,
    ...(poll ? { refetchInterval: 3000 } : {}),
  });
}

export function useStats(days: number, locationId?: string) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['stats', id, days, locationId],
    queryFn: () => api.get<Stats>(wsPath(id, '/stats'), { days, locationId }),
    enabled: !!id,
    ...LIVE,
  });
}

export function useVoice(locationId?: string) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['voice', id, locationId ?? 'default'],
    queryFn: () => api.get<VoiceResponse>(wsPath(id, '/voice'), { locationId }),
    enabled: !!id,
  });
}

export function useMembers() {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['members', id],
    queryFn: () =>
      api.get<{ members: Member[] }>(wsPath(id, '/members')).then((res) => res.members),
    enabled: !!id,
  });
}

export function useInvitations(enabled: boolean) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['invitations', id],
    queryFn: () =>
      api
        .get<{ invitations: Invitation[] }>(wsPath(id, '/invitations'))
        .then((res) => res.invitations),
    enabled: !!id && enabled,
  });
}

export function useActivity(enabled = true) {
  const id = useWorkspaceId();
  return useQuery({
    queryKey: ['activity', id],
    queryFn: () =>
      api.get<{ items: ActivityItem[] }>(wsPath(id, '/activity')).then((res) => res.items),
    enabled: !!id && enabled,
  });
}

export function useRefreshWorkspaceData() {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries(), [queryClient]);
}
