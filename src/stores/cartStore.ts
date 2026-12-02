import { create } from 'zustand';
import { getVietnameseErrorMessage } from '../utils/errorMessage';
import {
  CartItem,
  getEffectiveCartStock,
  isCartItemOutOfStock,
  isCartItemPurchasable,
  mapBackendCartItemToCartItem,
} from '../types/cart';
import { cartService } from '../services/cartService';
import { useToastStore } from './toastStore';

export { isCartItemOutOfStock };
export const isCartItemSelectable = isCartItemPurchasable;

interface CartStore {
  items: CartItem[];
  isLoading: boolean;
  currentUserId: number | null;
  selectedItemIds: string[];
  buyNowItem: CartItem | null;

  fetchCart: () => Promise<void>;
  switchUser: (userId: number | null) => void;
  syncOnLogin: (userId: number) => Promise<void>;
  addItem: (item: CartItem) => Promise<{ success: boolean; message: string }>;
  removeItem: (id: string) => Promise<void>;
  removeItems: (ids: string[]) => Promise<void>;
  updateQuantity: (id: string, delta: number) => Promise<{ success: boolean; message?: string }>;
  flushPendingQuantityUpdates: () => Promise<void>;
  clearCart: () => Promise<void>;
  getTotalCount: () => number;
  getTotalAmount: () => number;
  
  // Selection in cart
  toggleSelectItem: (id: string) => void;
  selectAllItems: () => void;
  deselectAllItems: () => void;
  setSelectedItemIds: (ids: string[]) => void;
  getSelectedItems: () => CartItem[];
  getSelectedCount: () => number;
  getSelectedTotalAmount: () => number;

  // Buy Now direct item
  setBuyNowItem: (item: CartItem | null) => void;
  clearBuyNowItem: () => void;
}

const isUserAuthenticated = (): boolean => {
  return typeof window !== 'undefined' && !!localStorage.getItem('access_token');
};

const getInitialItems = (): { items: CartItem[]; userId: number | null } => {
  try {
    const rawUser = localStorage.getItem('nextpick_user_v2');
    const user = rawUser ? JSON.parse(rawUser) : null;
    const userId = user?.userId || null;
    const items = cartService.getLocalCartItems(userId);
    return { items, userId };
  } catch {
    return { items: [], userId: null };
  }
};

const getInitialBuyNow = (): CartItem | null => {
  try {
    const raw = sessionStorage.getItem('nextpick_buynow_item');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const getSelectedStorageKey = (userId: number | null) =>
  `nextpick_selected_cart_ids_${userId ?? 'guest'}`;

const loadSelectedItemIds = (userId: number | null, items: CartItem[]): string[] => {
  try {
    const raw = sessionStorage.getItem(getSelectedStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const selectableIds = new Set(items.filter(isCartItemPurchasable).map((i) => i.id));
    return parsed.filter((id): id is string => typeof id === 'string' && selectableIds.has(id));
  } catch {
    return [];
  }
};

const saveSelectedItemIds = (userId: number | null, ids: string[]) => {
  try {
    const key = getSelectedStorageKey(userId);
    if (ids.length > 0) {
      sessionStorage.setItem(key, JSON.stringify(ids));
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {}
};

const initial = getInitialItems();
const initialBuyNow = getInitialBuyNow();

// Debounce timers per item for optimistic quantity sync
const qtyDebounceTimers: Record<string, ReturnType<typeof setTimeout>> = {};
const qtyPendingFlush: Record<string, () => Promise<void>> = {};
const qtyInFlightPromises: Record<string, Promise<void>> = {};
const confirmedQtyByItemId: Record<number, number> = {};
let syncInFlightPromise: Promise<void> | null = null;
let syncInFlightUserId: number | null = null;

const cancelAllQtyDebounceTimers = () => {
  Object.keys(qtyDebounceTimers).forEach((key) => {
    clearTimeout(qtyDebounceTimers[key]);
    delete qtyDebounceTimers[key];
  });
  Object.keys(qtyPendingFlush).forEach((key) => {
    delete qtyPendingFlush[key];
  });
};

const resetConfirmedQtyMap = () => {
  Object.keys(confirmedQtyByItemId).forEach((key) => {
    delete confirmedQtyByItemId[Number(key)];
  });
};

const syncConfirmedQtyFromItems = (items: CartItem[]) => {
  resetConfirmedQtyMap();
  items.forEach((item) => {
    const cid = item.cartItemId || (Number(item.id) > 0 ? Number(item.id) : null);
    if (cid) {
      confirmedQtyByItemId[cid] = item.quantity;
    }
  });
};

export const useCartStore = create<CartStore>((set, get) => ({
  items: initial.items,
  isLoading: false,
  currentUserId: initial.userId,
  selectedItemIds: loadSelectedItemIds(initial.userId, initial.items),
  buyNowItem: initialBuyNow,

  fetchCart: async () => {
    const userId = get().currentUserId;
    if (!isUserAuthenticated()) {
      const local = cartService.getLocalCartItems(userId);
      const selectableIds = new Set(local.filter(isCartItemPurchasable).map((i) => i.id));
      const retained = get().selectedItemIds.filter((id) => selectableIds.has(id));
      saveSelectedItemIds(userId, retained);
      set({ items: local, selectedItemIds: retained });
      return;
    }

    set({ isLoading: true });
    try {
      const data = await cartService.getCart();
      if (data && Array.isArray(data.items)) {
        const mapped = data.items.map(mapBackendCartItemToCartItem);
        syncConfirmedQtyFromItems(mapped);
        const selectableIds = new Set(mapped.filter(isCartItemPurchasable).map((m) => m.id));
        const currentSelected = get().selectedItemIds;
        const sourceSelected =
          currentSelected.length > 0 ? currentSelected : loadSelectedItemIds(userId, mapped);
        const retainedSelected = sourceSelected.filter((id) => selectableIds.has(id));

        saveSelectedItemIds(userId, retainedSelected);
        set({
          items: mapped,
          selectedItemIds: retainedSelected,
          isLoading: false
        });
        return;
      }
    } catch (err: any) {
      console.warn('API getCart error, falling back to local cart:', err);
    }
    set({ isLoading: false });
  },

  switchUser: (newUserId: number | null) => {
    cancelAllQtyDebounceTimers();
    resetConfirmedQtyMap();
    if (newUserId && isUserAuthenticated()) {
      set({ currentUserId: newUserId, selectedItemIds: [] });
      get().fetchCart();
    } else {
      const items = cartService.getLocalCartItems(newUserId);
      const selected = loadSelectedItemIds(newUserId, items);
      set({ currentUserId: newUserId, items, selectedItemIds: selected });
    }
  },

  syncOnLogin: async (userId: number) => {
    if (syncInFlightPromise && syncInFlightUserId === userId) {
      return syncInFlightPromise;
    }

    const run = (async () => {
      set({ currentUserId: userId });
      const guestItems = cartService.getLocalCartItems(null);

      if (guestItems.length > 0) {
        try {
          const payload = guestItems.map(g => ({
            variantId: g.variantId,
            quantity: g.quantity
          }));
          const syncRes = await cartService.syncCart(payload);

          // Cảnh báo nếu có mặt hàng bị skipped do hết hàng/ngừng kinh doanh
          if (syncRes?.skippedItems && syncRes.skippedItems.length > 0) {
            const reasons = syncRes.skippedItems.map(s => s.reason).filter(Boolean).join(', ');
            useToastStore.getState().showToast(
              `Một số sản phẩm vãng lai không thể đưa vào giỏ: ${reasons}`,
              'warning'
            );
          }

          cartService.clearLocalCart(null);
        } catch (err: any) {
          console.warn('API syncCart err, falling back to local merge:', err);
          const localMerged = cartService.mergeGuestCartLocally(userId);
          set({ items: localMerged });
        }
      }

      await get().fetchCart();
    })();

    syncInFlightUserId = userId;
    syncInFlightPromise = run;
    try {
      await run;
    } finally {
      if (syncInFlightPromise === run) {
        syncInFlightPromise = null;
        syncInFlightUserId = null;
      }
    }
  },

  addItem: async (newItem) => {
    // 1. Nếu đã đăng nhập: Gọi API 7.2 POST /api/v1/cart/items
    if (isUserAuthenticated()) {
      try {
        await cartService.addItem(newItem.variantId, newItem.quantity);
        await get().fetchCart();
        return { 
          success: true, 
          message: `Đã thêm "${newItem.productName}" vào giỏ hàng thành công!` 
        };
      } catch (err: any) {
        const errCode = err.response?.data?.error;
        const errMsg = getVietnameseErrorMessage(err, 'Không thể thêm sản phẩm vào giỏ hàng.');

        if (errCode === 'INSUFFICIENT_STOCK') {
          return { success: false, message: errMsg || 'Số lượng yêu cầu vượt quá tồn kho khả dụng!' };
        }
        if (errCode === 'VARIANT_NOT_FOUND') {
          return { success: false, message: errMsg || 'Biến thể sản phẩm không tồn tại.' };
        }
        return { success: false, message: errMsg };
      }
    }

    // 2. Chế độ khách vãng lai (Guest Mode) lưu trữ localStorage
    let result = { success: true, message: `Đã thêm "${newItem.productName}" vào giỏ hàng!` };

    const state = get();
    const existingIdx = state.items.findIndex((i) => i.variantId === newItem.variantId);
    let updated: CartItem[];

    if (existingIdx > -1) {
      const currentItem = state.items[existingIdx];
      const newTotalQty = currentItem.quantity + newItem.quantity;

      if (newTotalQty > currentItem.availableQty) {
        return {
          success: false,
          message: `Rất tiếc! Phiên bản này chỉ còn tối đa ${currentItem.availableQty} sản phẩm khả dụng trong kho.`
        };
      }

      updated = [...state.items];
      updated[existingIdx] = {
        ...currentItem,
        quantity: newTotalQty
      };
    } else {
      if (newItem.quantity > newItem.availableQty) {
        return {
          success: false,
          message: `Rất tiếc! Số lượng tồn kho khả dụng chỉ còn ${newItem.availableQty} sản phẩm.`
        };
      }
      updated = [...state.items, newItem];
    }

    cartService.saveLocalCartItems(updated, state.currentUserId);
    set({ items: updated });
    return result;
  },

  removeItem: async (id) => {
    if (qtyDebounceTimers[id]) {
      clearTimeout(qtyDebounceTimers[id]);
      delete qtyDebounceTimers[id];
    }
    delete qtyPendingFlush[id];
    const item = get().items.find(i => i.id === id);
    const cartItemId = item?.cartItemId || (Number(id) > 0 ? Number(id) : null);

    if (isUserAuthenticated() && cartItemId) {
      try {
        await cartService.removeItem(cartItemId);
        await get().fetchCart();
        return;
      } catch (err) {
        console.warn('API removeItem error, fallback local:', err);
      }
    }

    // Local fallback
    const updated = get().items.filter((i) => i.id !== id);
    const newSelected = get().selectedItemIds.filter((itemId) => itemId !== id);
    cartService.saveLocalCartItems(updated, get().currentUserId);
    saveSelectedItemIds(get().currentUserId, newSelected);
    set({ items: updated, selectedItemIds: newSelected });
  },

  removeItems: async (idsToRemove: string[]) => {
    if (!idsToRemove.length) return;
    const idSet = new Set(idsToRemove);
    const items = get().items;

    if (isUserAuthenticated()) {
      const cartItemIds = items
        .filter((i) => idSet.has(i.id))
        .map((i) => i.cartItemId || (Number(i.id) > 0 ? Number(i.id) : null))
        .filter((cid): cid is number => Boolean(cid));

      if (cartItemIds.length > 0) {
        await Promise.allSettled(cartItemIds.map((cid) => cartService.removeItem(cid)));
        await get().fetchCart();
        return;
      }
    }

    const updated = items.filter((i) => !idSet.has(i.id));
    const newSelected = get().selectedItemIds.filter((itemId) => !idSet.has(itemId));
    cartService.saveLocalCartItems(updated, get().currentUserId);
    set({ items: updated, selectedItemIds: newSelected });
  },

  updateQuantity: async (id, delta) => {
    const itemToUpdate = get().items.find((i) => i.id === id);
    if (!itemToUpdate) return { success: false, message: 'Sản phẩm không có trong giỏ hàng' };

    if (delta > 0 && itemToUpdate.isAvailable === false) {
      return {
        success: false,
        message: itemToUpdate.unavailableReason || 'Sản phẩm hoặc danh mục hiện tạm ẩn!'
      };
    }

    const oldQty = itemToUpdate.quantity;
    const effectiveStock = getEffectiveCartStock(itemToUpdate);
    // Khi giảm số lượng mà giỏ đang vượt quá tồn kho còn lại (> 0), hạ thẳng về mức tồn kho hợp lệ
    const newQty =
      delta < 0 && effectiveStock > 0 && oldQty > effectiveStock
        ? Math.min(oldQty + delta, effectiveStock)
        : oldQty + delta;
    if (newQty < 1) return { success: false };

    if (delta > 0 && newQty > effectiveStock) {
      return {
        success: false,
        message:
          effectiveStock <= 0
            ? 'Sản phẩm này hiện tạm thời hết hàng!'
            : `Kho hiện chỉ còn tối đa ${effectiveStock} sản phẩm cho phiên bản này!`
      };
    }

    // 1. Phản hồi tức thì 0ms trên giao diện (Optimistic UI)
    const updated = get().items.map((item) => {
      if (item.id === id) {
        const stock = getEffectiveCartStock(item);
        return { ...item, quantity: newQty, inStock: stock > 0 && newQty <= stock };
      }
      return item;
    });
    cartService.saveLocalCartItems(updated, get().currentUserId);
    set({ items: updated });

    // 2. Nếu đã đăng nhập: Debounce 350ms trước khi gửi API lên server, loại bỏ 100% race conditions khi click nhanh
    const cartItemId = itemToUpdate.cartItemId || (Number(id) > 0 ? Number(id) : null);
    if (isUserAuthenticated() && cartItemId) {
      if (confirmedQtyByItemId[cartItemId] === undefined) {
        confirmedQtyByItemId[cartItemId] = oldQty;
      }

      if (qtyDebounceTimers[id]) {
        clearTimeout(qtyDebounceTimers[id]);
      }

      const runUpdate = async () => {
        delete qtyDebounceTimers[id];
        delete qtyPendingFlush[id];
        const promise = (async () => {
          try {
            await cartService.updateQuantity(cartItemId, newQty);
            confirmedQtyByItemId[cartItemId] = newQty;
          } catch (err: any) {
            // Rollback về số lượng server xác nhận gần nhất (tránh rollback về giá trị lạc quan trung gian)
            const rollbackQty = confirmedQtyByItemId[cartItemId] ?? oldQty;
            const fallback = get().items.map((item) => {
              if (item.id === id) {
                const stock = getEffectiveCartStock(item);
                return { ...item, quantity: rollbackQty, inStock: stock > 0 && rollbackQty <= stock };
              }
              return item;
            });
            cartService.saveLocalCartItems(fallback, get().currentUserId);
            set({ items: fallback });
            const errMsg = err.response?.data?.message || 'Kho không đủ hàng khả dụng!';
            useToastStore.getState().showToast(errMsg, 'error');
          } finally {
            delete qtyInFlightPromises[id];
          }
        })();
        qtyInFlightPromises[id] = promise;
        await promise;
      };

      qtyPendingFlush[id] = runUpdate;
      qtyDebounceTimers[id] = setTimeout(() => {
        void runUpdate();
      }, 350);
    }

    return { success: true };
  },

  flushPendingQuantityUpdates: async () => {
    const pendingFlushes = Object.keys(qtyPendingFlush).map((id) => {
      if (qtyDebounceTimers[id]) {
        clearTimeout(qtyDebounceTimers[id]);
        delete qtyDebounceTimers[id];
      }
      const fn = qtyPendingFlush[id];
      delete qtyPendingFlush[id];
      return fn ? fn() : Promise.resolve();
    });
    const inFlight = Object.values(qtyInFlightPromises);
    await Promise.allSettled([...pendingFlushes, ...inFlight]);
  },

  clearCart: async () => {
    cancelAllQtyDebounceTimers();
    resetConfirmedQtyMap();
    if (isUserAuthenticated()) {
      try {
        await cartService.clearCart();
      } catch (err) {
        console.warn('API clearCart error:', err);
      }
    }
    cartService.clearLocalCart(get().currentUserId);
    saveSelectedItemIds(get().currentUserId, []);
    set({ items: [], selectedItemIds: [] });
  },

  getTotalCount: () => {
    return get().items.reduce((sum, item) => sum + item.quantity, 0);
  },

  getTotalAmount: () => {
    return get().items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  },

  // Selection logic for cart checkout
  toggleSelectItem: (id: string) => {
    set((state) => {
      const target = state.items.find((i) => i.id === id);
      const isSelected = state.selectedItemIds.includes(id);
      if (!isSelected && (!target || !isCartItemPurchasable(target))) {
        return { selectedItemIds: state.selectedItemIds };
      }
      const newSelected = isSelected
        ? state.selectedItemIds.filter((itemId) => itemId !== id)
        : [...state.selectedItemIds, id];
      saveSelectedItemIds(state.currentUserId, newSelected);
      return { selectedItemIds: newSelected };
    });
  },

  selectAllItems: () => {
    set((state) => {
      const allIds = state.items.filter(isCartItemPurchasable).map((i) => i.id);
      saveSelectedItemIds(state.currentUserId, allIds);
      return { selectedItemIds: allIds };
    });
  },

  deselectAllItems: () => {
    saveSelectedItemIds(get().currentUserId, []);
    set({ selectedItemIds: [] });
  },

  setSelectedItemIds: (ids: string[]) => {
    saveSelectedItemIds(get().currentUserId, ids);
    set({ selectedItemIds: ids });
  },

  getSelectedItems: () => {
    const { items, selectedItemIds } = get();
    return items.filter((i) => selectedItemIds.includes(i.id));
  },

  getSelectedCount: () => {
    const { items, selectedItemIds } = get();
    return items
      .filter((i) => selectedItemIds.includes(i.id) && isCartItemPurchasable(i))
      .reduce((sum, item) => sum + item.quantity, 0);
  },

  getSelectedTotalAmount: () => {
    const { items, selectedItemIds } = get();
    return items
      .filter((i) => selectedItemIds.includes(i.id) && isCartItemPurchasable(i))
      .reduce((sum, item) => sum + item.price * item.quantity, 0);
  },

  // Buy Now direct checkout logic
  setBuyNowItem: (item: CartItem | null) => {
    try {
      if (item) {
        sessionStorage.setItem('nextpick_buynow_item', JSON.stringify(item));
      } else {
        sessionStorage.removeItem('nextpick_buynow_item');
      }
    } catch {}
    set({ buyNowItem: item });
  },

  clearBuyNowItem: () => {
    try {
      sessionStorage.removeItem('nextpick_buynow_item');
    } catch {}
    set({ buyNowItem: null });
  }
}));
