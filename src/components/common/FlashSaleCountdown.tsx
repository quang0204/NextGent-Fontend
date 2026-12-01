import React, { useEffect, useState } from 'react';
import { getCountdownParts } from '../../services/promotionService';

interface FlashSaleCountdownProps {
  endAt: string | null;
  label?: string;
}

/**
 * Component đếm ngược độc lập nhằm cô lập chu kỳ cập nhật mỗi giây,
 * tránh gây render lại toàn bộ trang chủ hoặc trang chi tiết sản phẩm.
 */
export const FlashSaleCountdown: React.FC<FlashSaleCountdownProps> = React.memo(
  ({ endAt, label = 'Kết thúc trong:' }) => {
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    useEffect(() => {
      const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
      return () => window.clearInterval(timer);
    }, []);

    const countdown = getCountdownParts(endAt, nowMs);

    return (
      <div className="flex items-center gap-2 text-xs bg-amber-400/15 border border-amber-400/35 px-3 py-1.5 rounded-lg">
        <span className="text-amber-300 font-semibold text-[11px] whitespace-nowrap">
          {label}
        </span>
        <div className="flex items-center gap-1 font-mono font-bold text-xs sm:text-sm tabular-nums">
          <span className="bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded">{countdown.hours}</span>
          <span className="text-amber-400">:</span>
          <span className="bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded">{countdown.minutes}</span>
          <span className="text-amber-400">:</span>
          <span className="bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded">{countdown.seconds}</span>
        </div>
      </div>
    );
  }
);

FlashSaleCountdown.displayName = 'FlashSaleCountdown';
