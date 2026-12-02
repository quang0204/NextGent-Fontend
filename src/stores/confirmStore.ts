import { create } from 'zustand';

export type ConfirmVariant = 'danger' | 'primary';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
}

interface ConfirmStore {
  isOpen: boolean;
  options: ConfirmOptions | null;
  resolver: ((confirmed: boolean) => void) | null;
  showConfirm: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (confirmed: boolean) => void;
}

export const useConfirmStore = create<ConfirmStore>((set, get) => ({
  isOpen: false,
  options: null,
  resolver: null,

  showConfirm: (options) => {
    const previousResolver = get().resolver;
    if (previousResolver) {
      previousResolver(false);
    }

    return new Promise<boolean>((resolve) => {
      set({
        isOpen: true,
        options: {
          confirmText: 'Xác nhận',
          cancelText: 'Hủy',
          variant: 'primary',
          ...options,
        },
        resolver: resolve,
      });
    });
  },

  resolveConfirm: (confirmed) => {
    const currentResolver = get().resolver;
    set({
      isOpen: false,
      options: null,
      resolver: null,
    });
    if (currentResolver) {
      currentResolver(confirmed);
    }
  },
}));

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  return useConfirmStore.getState().showConfirm(options);
}
