import { create } from 'zustand';

const STORAGE_KEY = 'nextgen_noel_theme';

const getInitialNoelState = (): boolean => {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'false') return false;
    return true; // Mặc định bật giao diện Noel theo mùa lễ hội
  } catch {
    return true;
  }
};

interface NoelStoreState {
  isNoel: boolean;
  toggleNoel: () => void;
  setNoel: (enabled: boolean) => void;
}

export const useNoelStore = create<NoelStoreState>((set) => ({
  isNoel: getInitialNoelState(),
  toggleNoel: () =>
    set((state) => {
      const next = !state.isNoel;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Bỏ qua lỗi storage ở chế độ ẩn danh
      }
      return { isNoel: next };
    }),
  setNoel: (enabled: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // Bỏ qua lỗi storage
    }
    set({ isNoel: enabled });
  },
}));
