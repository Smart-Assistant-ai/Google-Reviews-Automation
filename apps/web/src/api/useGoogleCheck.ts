import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { api } from './client';
import { useWorkspaceId, wsPath } from './hooks';
import { keepChecking } from './keepChecking';

// j and k can pass over many reviews on the way to one, so only a review that stays open counts.
const SETTLED_ON = 800;

// Keeps a screen that shows reviews in step with Google while someone is looking at it. It works in
// the background: what is already here shows at once, and changes when Google says otherwise.
export function useGoogleCheck({
  enabled,
  locationId,
  reviewId,
}: {
  enabled: boolean;
  locationId?: string;
  reviewId?: string | null;
}): void {
  const workspaceId = useWorkspaceId();
  const queryClient = useQueryClient();
  const open = useRef(reviewId);
  open.current = reviewId;

  const check = useCallback(async () => {
    try {
      const { created, updated } = await api.post<{ created: number; updated: number }>(
        wsPath(workspaceId, '/google/check'),
        { locationId, reviewId: open.current ?? undefined },
      );
      // When it was last checked.
      void queryClient.invalidateQueries({ queryKey: ['google-status', workspaceId] });
      if (created + updated === 0) return;
      for (const key of ['reviews', 'review', 'stats'])
        void queryClient.invalidateQueries({ queryKey: [key, workspaceId] });
    } catch {
      // Nobody asked for this, so nobody is told it failed. The next look tries again.
    }
  }, [workspaceId, locationId, queryClient]);

  const on = enabled && !!workspaceId;
  useEffect(() => (on ? keepChecking(() => void check()) : undefined), [on, check]);
  useEffect(() => {
    if (!on || !reviewId) return;
    const timer = setTimeout(() => void check(), SETTLED_ON);
    return () => clearTimeout(timer);
  }, [on, reviewId, check]);
}
