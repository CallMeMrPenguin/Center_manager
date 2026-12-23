import { useEffect, useCallback } from 'react';
import { prefetchTabChunk, CORE_PREMOUNT_TABS } from '../utils/tabPreloader';
import { AuthUser } from '../utils/authUtils';

interface UseTabIdleWarmupOptions {
  currentUser: AuthUser | null;
  allowedTabIds: string[];
  visitedTabIds?: Set<string>;
  setVisitedTabIds?: React.Dispatch<React.SetStateAction<Set<string>>>;
}

/**
 * Pre-downloads JS chunks on hover/idle without pre-mounting hidden Suspense trees
 * (preventing background API waterfalls and hidden-Suspense mount stalls).
 */
export function useTabIdleWarmup({
  currentUser,
  allowedTabIds,
}: UseTabIdleWarmupOptions) {
  const prefetchTab = useCallback((tabId: string) => {
    prefetchTabChunk(tabId);
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    let isCancelled = false;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const idleIds: number[] = [];

    const candidates = CORE_PREMOUNT_TABS.filter((id) => allowedTabIds.includes(id));

    const scheduleNext = (index: number) => {
      if (index >= candidates.length || isCancelled) return;
      const tabId = candidates[index];

      const delayTimer = setTimeout(() => {
        if (isCancelled) return;
        const executePreload = () => {
          if (isCancelled) return;
          prefetchTabChunk(tabId);
          scheduleNext(index + 1);
        };

        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          const idleId = (window as any).requestIdleCallback(executePreload, { timeout: 3000 });
          idleIds.push(idleId);
        } else {
          executePreload();
        }
      }, 600);

      timers.push(delayTimer);
    };

    const initialTimer = setTimeout(() => scheduleNext(0), 1200);
    timers.push(initialTimer);

    return () => {
      isCancelled = true;
      timers.forEach((t) => clearTimeout(t));
      if (typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        idleIds.forEach((id) => (window as any).cancelIdleCallback(id));
      }
    };
  }, [currentUser, allowedTabIds]);

  return { prefetchTab };
}
