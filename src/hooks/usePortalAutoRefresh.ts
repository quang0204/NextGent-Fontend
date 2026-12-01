import { useEffect, useRef, useState } from 'react';
import { portalRealtime, PortalRealtimeDomain } from '../services/portalRealtime';

interface UsePortalAutoRefreshOptions {
  /** Danh sách domain SSE sẽ kích hoạt làm mới tức thì */
  domains: PortalRealtimeDomain[];
  /** Hàm tải lại dữ liệu (nên chạy ngầm không nháy spinner che màn hình) */
  onRefresh: () => void | Promise<unknown>;
  /** Tạm hoãn tự động làm mới khi đang mở modal/form thao tác */
  paused?: boolean;
  /** Chu kỳ poll dự phòng khi SSE đang kết nối (mặc định 30s) */
  liveFallbackIntervalMs?: number;
  /** Chu kỳ poll dự phòng khi SSE rớt/đang nối lại (mặc định 10s) */
  offlineFallbackIntervalMs?: number;
}

/**
 * Hook kết hợp SSE realtime + Focus/Visibility revalidation + Polling dự phòng cho các tab Portal.
 */
export function usePortalAutoRefresh({
  domains,
  onRefresh,
  paused = false,
  liveFallbackIntervalMs = 30000,
  offlineFallbackIntervalMs = 10000,
}: UsePortalAutoRefreshOptions) {
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const pendingWhilePausedRef = useRef(false);
  const inFlightRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const domainsKey = domains.join('|');

  const executeRefresh = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      await onRefreshRef.current();
      setLastSyncedAt(new Date());
    } catch {
      // keep existing UI state on transient errors
    } finally {
      inFlightRef.current = false;
    }
  };

  const scheduleRefresh = (delayMs = 200) => {
    if (pausedRef.current) {
      pendingWhilePausedRef.current = true;
      return;
    }
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      if (!pausedRef.current) {
        executeRefresh();
      } else {
        pendingWhilePausedRef.current = true;
      }
    }, delayMs);
  };

  // Khi đóng modal (paused chuyển từ true -> false) và có dữ liệu mới chờ sẵn -> đồng bộ ngay
  useEffect(() => {
    if (!paused && pendingWhilePausedRef.current) {
      pendingWhilePausedRef.current = false;
      executeRefresh();
    }
  }, [paused]);

  // 1. Lắng nghe SSE realtime event + nút Làm mới thủ công trên thanh Portal
  useEffect(() => {
    const allowed = new Set(domainsKey.split('|').filter(Boolean));
    const unsubEvent = portalRealtime.subscribeEvents((evt) => {
      if (allowed.size === 0 || allowed.has(evt.domain) || allowed.has('ALL')) {
        scheduleRefresh(250);
      }
    });
    const unsubManual = portalRealtime.subscribeManualRefresh(() => {
      pendingWhilePausedRef.current = false;
      executeRefresh();
    });

    return () => {
      unsubEvent();
      unsubManual();
    };
  }, [domainsKey]);

  // 2. Revalidate khi tab trình duyệt focus/hiển thị trở lại
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh(150);
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  // 3. Fallback polling (chỉ chạy khi tab đang mở và không tạm dừng)
  useEffect(() => {
    let intervalId: number | null = null;
    const setupInterval = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      const isLive = portalRealtime.getState() === 'LIVE';
      const ms = isLive ? liveFallbackIntervalMs : offlineFallbackIntervalMs;
      intervalId = window.setInterval(() => {
        if (document.visibilityState === 'visible' && !pausedRef.current) {
          executeRefresh();
        }
      }, ms);
    };

    setupInterval();
    const unsubState = portalRealtime.subscribeState(() => {
      setupInterval();
    });

    return () => {
      unsubState();
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [liveFallbackIntervalMs, offlineFallbackIntervalMs]);

  return { lastSyncedAt, refreshNow: executeRefresh };
}
