import { create } from 'zustand';
import { wishlistService } from '../services/wishlistService';
import { useToastStore } from './toastStore';

interface WishlistStore {
  productIds: number[];
  currentUserId: number | null;
  switchUser: (userId: number | null) => void;
  toggleWishlist: (productId: number) => boolean; // returns true if added, false if removed
  isInWishlist: (productId: number) => boolean;
  getCount: () => number;
  syncWithBackend: () => Promise<void>;
}

const getWishlistKey = (userId?: number | null): string => {
  if (!userId) {
    return 'nextpick_wishlist_guest';
  }
  return `nextpick_wishlist_user_${userId}`;
};

const getInitialWishlist = (): { productIds: number[]; userId: number | null } => {
  try {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    const rawUser = localStorage.getItem('nextpick_user_v2');
    const user = rawUser ? JSON.parse(rawUser) : null;
    const userId = token && user?.userId ? Number(user.userId) : null;
    if (!userId) {
      return { productIds: [], userId: null };
    }

    const key = getWishlistKey(userId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { productIds: Array.isArray(parsed) ? parsed : [], userId };
    }
    return { productIds: [], userId };
  } catch {
    return { productIds: [], userId: null };
  }
};

const initial = getInitialWishlist();
const wishlistPendingMap: Record<number, boolean> = {};

export const useWishlistStore = create<WishlistStore>((set, get) => ({
  productIds: initial.productIds,
  currentUserId: initial.userId,

  switchUser: (newUserId: number | null) => {
    if (!newUserId) {
      set({ currentUserId: null, productIds: [] });
      return;
    }
    const key = getWishlistKey(newUserId);
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      set({ currentUserId: newUserId, productIds: Array.isArray(parsed) ? parsed : [] });
    } catch {
      set({ currentUserId: newUserId, productIds: [] });
    }
    if (typeof window !== 'undefined' && localStorage.getItem('access_token')) {
      void get().syncWithBackend();
    }
  },

  toggleWishlist: (productId: number) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!token) {
      useToastStore.getState().showToast('Vui lòng đăng nhập để lưu sản phẩm yêu thích.', 'warning');
      return get().productIds.includes(productId);
    }

    if (wishlistPendingMap[productId]) {
      return get().productIds.includes(productId);
    }

    const current = get().productIds;
    const wasInWishlist = current.includes(productId);
    const updated = wasInWishlist
      ? current.filter(id => id !== productId)
      : [...current, productId];

    const key = getWishlistKey(get().currentUserId);
    localStorage.setItem(key, JSON.stringify(updated));
    set({ productIds: updated });

    wishlistPendingMap[productId] = true;
    wishlistService.toggleWishlist(productId)
      .then((res) => {
        if (typeof res?.isFavorite === 'boolean') {
          const latest = get().productIds;
          const synced = res.isFavorite
            ? (latest.includes(productId) ? latest : [...latest, productId])
            : latest.filter(id => id !== productId);
          localStorage.setItem(getWishlistKey(get().currentUserId), JSON.stringify(synced));
          set({ productIds: synced });
        }
      })
      .catch((err: any) => {
        // Hoàn tác optimistic state + localStorage khi BE từ chối hoặc mất kết nối
        const latest = get().productIds;
        const rolledBack = wasInWishlist
          ? (latest.includes(productId) ? latest : [...latest, productId])
          : latest.filter(id => id !== productId);
        localStorage.setItem(getWishlistKey(get().currentUserId), JSON.stringify(rolledBack));
        set({ productIds: rolledBack });

        const msg =
          err?.response?.data?.message ||
          err?.message ||
          'Không thể cập nhật danh sách yêu thích. Vui lòng thử lại.';
        useToastStore.getState().showToast(msg, 'error');
      })
      .finally(() => {
        delete wishlistPendingMap[productId];
      });

    return !wasInWishlist;
  },

  isInWishlist: (productId: number) => {
    return get().productIds.includes(productId);
  },

  getCount: () => {
    return get().productIds.length;
  },

  syncWithBackend: async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!token) {
      set({ productIds: [] });
      return;
    }
    try {
      const allIds: number[] = [];
      let page = 1;
      const MAX_PAGES = 10;
      while (page <= MAX_PAGES) {
        const res = await wishlistService.getWishlist({ page, size: 100 });
        if (res?.items) {
          allIds.push(...res.items.map(it => it.productId));
        }
        if (!res?.pageInfo?.hasNext) break;
        page += 1;
      }
      const uniqueIds = Array.from(new Set(allIds));
      const key = getWishlistKey(get().currentUserId);
      localStorage.setItem(key, JSON.stringify(uniqueIds));
      set({ productIds: uniqueIds });
    } catch (err) {
      console.warn('[wishlistStore] syncWithBackend failed', err);
    }
  }
}));
