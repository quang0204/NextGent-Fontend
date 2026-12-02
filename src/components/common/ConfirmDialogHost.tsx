import React, { useId, useRef } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import { useConfirmStore } from '../../stores/confirmStore';
import { AccessibleModal } from './AccessibleModal';

export const ConfirmDialogHost: React.FC = () => {
  const isOpen = useConfirmStore((state) => state.isOpen);
  const options = useConfirmStore((state) => state.options);
  const resolveConfirm = useConfirmStore((state) => state.resolveConfirm);

  const titleId = useId();
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  if (!options) return null;

  const isDanger = options.variant === 'danger';

  return (
    <AccessibleModal
      isOpen={isOpen}
      onClose={() => resolveConfirm(false)}
      labelledBy={titleId}
      backdropClassName="z-[80] bg-slate-950/65 backdrop-blur-sm"
      className="bg-canvas border border-hairline-soft rounded-2xl max-w-md w-full p-6 shadow-sticky space-y-4"
      initialFocusRef={isDanger ? cancelButtonRef : confirmButtonRef}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            isDanger
              ? 'bg-critical/10 text-critical'
              : 'bg-primary/10 text-primary'
          }`}
          aria-hidden="true"
        >
          {isDanger ? <AlertTriangle className="w-5 h-5" /> : <HelpCircle className="w-5 h-5" />}
        </div>
        <div className="space-y-1.5 min-w-0">
          <h3 id={titleId} className="text-base font-semibold text-ink-deep leading-snug">
            {options.title}
          </h3>
          <p className="text-xs text-steel leading-relaxed whitespace-pre-line">
            {options.message}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          ref={cancelButtonRef}
          type="button"
          onClick={() => resolveConfirm(false)}
          className="px-4 py-2 rounded-xl border border-hairline-soft bg-surface-soft hover:bg-surface-muted text-ink text-xs font-semibold transition"
        >
          {options.cancelText ?? 'Hủy'}
        </button>
        <button
          ref={confirmButtonRef}
          type="button"
          onClick={() => resolveConfirm(true)}
          className={`px-4 py-2 rounded-xl text-white text-xs font-semibold transition ${
            isDanger
              ? 'bg-critical hover:bg-critical/90'
              : 'bg-primary hover:bg-primary/90'
          }`}
        >
          {options.confirmText ?? 'Xác nhận'}
        </button>
      </div>
    </AccessibleModal>
  );
};
