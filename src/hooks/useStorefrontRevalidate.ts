import { useEffect, useRef } from 'react';

interface UseStorefrontRevalidateOptions {
  /** Hàm tải lại dữ liệu ngầm */
  onRevalidate: () => void | Promise<unknown>;
  /** Bật/tắt hook (ví dụ chỉ chạy khi đã đăng nhập hoặc có ID hợp lệ) */
  enabled?: boolean;
  /** Tạm hoãn khi người dùng đang mở modal/nhập form */
  paused?: boolean;
  /** Khoảng thời gian tối thiểu giữa 2 lần tự đồng bộ khi đổi tab (ms) */
  cooldownMs?: number;
  /** Tùy chọn poll định kỳ chỉ khi tab đang hiển thị (visible) */
  intervalMs?: number;
}

/**
 * Hook nhẹ cho trang khách hàng (Storefront Production):
 * - Tự đồng bộ lại dữ liệu khi khách chuyển tab/ứng dụng quay lại (focus/visibilitychange) với cooldown chống spam.
 * - Tùy chọn poll chỉ khi tab đang active để không lãng phí tài nguyên server.
 */
export function useStorefrontRevalidate({
  onRevalidate,
  enabled = true,
  paused = false,
  cooldownMs = 5000,
  intervalMs,
}: UseStorefrontRevalidateOptions): void {
  const onRevalidateRef = useRef(onRevalidate);
  onRevalidateRef.current = onRevalidate;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const lastRunAtRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);

  const runSafely = async (respectCooldown: boolean) => {
    if (!enabled || pausedRef.current || inFlightRef.current) return;
    const now = Date.now();
    if (respectCooldown && now - lastRunAtRef.current < cooldownMs) return;
    lastRunAtRef.current = now;
    inFlightRef.current = true;
    try {
      await onRevalidateRef.current();
    } catch {
      // ignore transient background refresh errors
    } finally {
      inFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!enabled) return;
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void runSafely(true);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [enabled, cooldownMs]);

  useEffect(() => {
    if (!enabled || !intervalMs || intervalMs <= 0) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runSafely(false);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [enabled, intervalMs]);
}
