import { dataCache } from '../utils/dataCache';
import { getAuthToken } from '../utils/authUtils';
import { recordUserActivity } from '../utils/activityTracker';

export const API_BASE = import.meta.env.VITE_API_URL ?? '';

export interface RequestOptions extends RequestInit {
  tags?: string[];
  ttlMs?: number;
  forceRefresh?: boolean;
  timeoutMs?: number;
}

const revalidateTracker = new Map<string, number>();
const inFlightGets = new Map<string, Promise<any>>();
const REVALIDATE_THROTTLE_MS = 15000; // 15 seconds revalidation throttle
const DEFAULT_TIMEOUT_MS = 15000; // Prevent infinite hanging fetches

async function fetchWithTimeout(url: string, options?: RequestInit, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = options?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError' && !externalSignal?.aborted) {
      throw new Error('Kết nối máy chủ quá thời gian chờ. Vui lòng thử lại.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function request<T>(path: string, options?: RequestOptions): Promise<T> {
  const isGet = !options?.method || options.method.toUpperCase() === 'GET';
  const cacheKey = path;
  const tags = options?.tags || [];

  const token = getAuthToken();
  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }
  const mergedHeaders = {
    ...defaultHeaders,
    ...((options?.headers as Record<string, string>) || {}),
  };

  // In-memory SWR caching for GET requests
  if (isGet && !options?.forceRefresh) {
    const cached = dataCache.get<T>(cacheKey);
    if (cached) {
      // If stale, revalidate in background with 15s debounce/throttle
      if (cached.isStale) {
        const now = Date.now();
        const lastReval = revalidateTracker.get(cacheKey) || 0;
        if (now - lastReval > REVALIDATE_THROTTLE_MS && !inFlightGets.has(cacheKey)) {
          revalidateTracker.set(cacheKey, now);
          fetchWithTimeout(`${API_BASE}${path}`, {
            ...options,
            headers: mergedHeaders,
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((freshData) => {
              if (freshData) {
                dataCache.set(cacheKey, freshData, tags, options?.ttlMs);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('data-changed', { detail: { tags, key: cacheKey } }));
                }
              }
            })
            .catch(() => {});
        }
      }
      return cached.data;
    }

    // Deduplicate concurrent identical GET requests (e.g. warmup + tab mount)
    const pending = inFlightGets.get(cacheKey);
    if (pending) {
      return pending as Promise<T>;
    }
  }

  recordUserActivity();
  const url = `${API_BASE}${path}`;

  const executeFetch = async (): Promise<T> => {
    const response = await fetchWithTimeout(
      url,
      {
        ...options,
        headers: mergedHeaders,
      },
      options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
    );

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 401) {
        if (typeof window !== 'undefined' && !(window as any).__sessionExpiredNotified) {
          (window as any).__sessionExpiredNotified = true;
          setTimeout(() => {
            (window as any).__sessionExpiredNotified = false;
          }, 3000);
          window.dispatchEvent(new CustomEvent('auth-session-expired', { detail: { message: errText } }));
        }
        throw new Error(errText || 'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
      }

      if (response.status === 403) {
        const isCloudflareBlocked =
          errText.includes('<!DOCTYPE') ||
          errText.includes('<html') ||
          errText.includes('cf-mitigated') ||
          errText.includes('challenge') ||
          errText.includes('Just a moment');

        if (isCloudflareBlocked) {
          if (typeof window !== 'undefined' && !(window as any).__reloading403) {
            (window as any).__reloading403 = true;
            setTimeout(() => {
              window.location.reload();
            }, 1500);
          }
          throw new Error('Phiên kết nối tạm thời gián đoạn do không hoạt động (Mã 403). Đang tự động làm mới để kết nối lại...');
        }
        throw new Error(errText || 'Quyền truy cập bị từ chối (403)');
      }

      if (errText.trim().startsWith('<') || errText.includes('<!DOCTYPE') || errText.includes('<html')) {
        if (response.status === 502 || response.status === 503 || response.status === 504) {
          throw new Error('Máy chủ đang khởi động lại hoặc tạm thời gián đoạn (Mã ' + response.status + '). Vui lòng thử lại sau giây lát.');
        }
        throw new Error(`Lỗi kết nối máy chủ (${response.status}: ${response.statusText || 'Lỗi mạng'})`);
      }
      throw new Error(errText || response.statusText);
    }

    const data: T = await response.json();

    // Save to cache on successful GET
    if (isGet) {
      dataCache.set(cacheKey, data, tags, options?.ttlMs);
    } else if (tags.length > 0) {
      // Invalidate related tags on mutations (POST/PUT/DELETE)
      dataCache.invalidateTags(tags);
    }

    return data;
  };

  if (isGet) {
    const promise = executeFetch().finally(() => {
      if (inFlightGets.get(cacheKey) === promise) {
        inFlightGets.delete(cacheKey);
      }
    });
    inFlightGets.set(cacheKey, promise);
    return promise;
  }

  return executeFetch();
}

export function invalidateCache(tags: string[]): void {
  revalidateTracker.clear();
  dataCache.invalidateTags(tags);
}
