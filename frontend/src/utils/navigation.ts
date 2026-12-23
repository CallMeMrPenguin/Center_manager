import { useEffect } from 'react';

export function getCurrentTabPath(): string {
  if (typeof window === 'undefined') return '';
  return window.location.pathname.replace(/^\//, '').split('/')[0].trim();
}

export function getUrlParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get(key);
}

export function getAllUrlParams(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const result: Record<string, string> = {};
  params.forEach((val, key) => {
    result[key] = val;
  });
  return result;
}

/**
 * Updates URL query parameters without page reload.
 * When `expectedTab` is provided, silently no-ops if another tab is currently active
 * so hidden keep-alive tabs never leak query parameters across routes.
 */
export function setUrlParams(
  updates: Record<string, string | number | null | undefined>,
  options: { replace?: boolean; pathname?: string; expectedTab?: string } = {}
) {
  if (typeof window === 'undefined') return;
  if (options.expectedTab && getCurrentTabPath() !== options.expectedTab) return;

  const currentSearch = new URLSearchParams(window.location.search);

  Object.entries(updates).forEach(([key, val]) => {
    if (val === null || val === undefined || val === '') {
      currentSearch.delete(key);
    } else {
      currentSearch.set(key, String(val));
    }
  });

  const queryString = currentSearch.toString();
  const targetPath = options.pathname || window.location.pathname;
  const newUrl = queryString ? `${targetPath}?${queryString}` : targetPath;
  const currentFullUrl = window.location.pathname + (window.location.search ? window.location.search : '');

  if (currentFullUrl !== newUrl) {
    if (options.replace) {
      window.history.replaceState({ url: newUrl }, '', newUrl);
    } else {
      window.history.pushState({ url: newUrl }, '', newUrl);
    }
    window.dispatchEvent(
      new CustomEvent('app-url-changed', {
        detail: { newUrl, pathname: targetPath, params: Object.fromEntries(currentSearch) },
      })
    );
  }
}

/**
 * Listens to popstate and app-url-changed events.
 * When `expectedTab` is provided, ignores URL events belonging to other tabs.
 */
export function useUrlSync(callback: () => void, expectedTab?: string) {
  useEffect(() => {
    const handleSync = () => {
      if (expectedTab && getCurrentTabPath() !== expectedTab) return;
      callback();
    };

    window.addEventListener('popstate', handleSync);
    window.addEventListener('app-url-changed', handleSync);

    return () => {
      window.removeEventListener('popstate', handleSync);
      window.removeEventListener('app-url-changed', handleSync);
    };
  }, [callback, expectedTab]);
}
