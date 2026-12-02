import { create } from 'zustand';
import { NotificationItem } from '../types/notification';
import { notificationService } from '../services/notificationService';
import { useToastStore } from './toastStore';

interface NotificationStore {
  notifications: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  activeUserId: number | null;
  loadNotifications: (userId: number) => Promise<void>;
  markAsRead: (notificationId: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (notificationId: number) => Promise<void>;
  clearOnLogout: () => void;
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  activeUserId: null,

  loadNotifications: async (userId: number) => {
    set({ isLoading: true, activeUserId: userId });
    try {
      const [res, remoteUnreadCount] = await Promise.all([
        notificationService.getNotifications(userId),
        notificationService.getUnreadCount(),
      ]);
      const items = Array.isArray(res) ? res : res.items;
      const listUnread =
        typeof res === 'object' && 'unreadCount' in res
          ? res.unreadCount
          : items.filter(n => !n.isRead).length;
      const unread = typeof remoteUnreadCount === 'number' ? remoteUnreadCount : listUnread;
      set({ notifications: items, unreadCount: unread, isLoading: false });
    } catch (err) {
      console.error('Failed to load notifications', err);
      set({ isLoading: false });
    }
  },

  markAsRead: async (notificationId: number) => {
    const ok = await notificationService.markAsRead(notificationId);
    if (!ok) {
      useToastStore.getState().showToast('Không thể đánh dấu thông báo đã đọc. Vui lòng thử lại.', 'warning');
      return;
    }
    set(state => {
      const target = state.notifications.find(n => n.notificationId === notificationId);
      const wasUnread = target ? !target.isRead : false;
      const updated = state.notifications.map(n =>
        n.notificationId === notificationId ? { ...n, isRead: true } : n
      );
      return {
        notifications: updated,
        unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
      };
    });
  },

  markAllAsRead: async () => {
    const userId = get().activeUserId;
    if (!userId) return;
    const ok = await notificationService.markAllAsRead(userId);
    if (!ok) {
      useToastStore.getState().showToast('Không thể đánh dấu tất cả thông báo đã đọc. Vui lòng thử lại.', 'warning');
      return;
    }
    set(state => ({
      notifications: state.notifications.map(n => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));
  },

  deleteNotification: async (notificationId: number) => {
    const ok = await notificationService.deleteNotification(notificationId);
    if (!ok) {
      useToastStore.getState().showToast('Không thể xóa thông báo. Vui lòng thử lại.', 'warning');
      return;
    }
    set(state => {
      const target = state.notifications.find(n => n.notificationId === notificationId);
      const wasUnread = target ? !target.isRead : false;
      const updated = state.notifications.filter(n => n.notificationId !== notificationId);
      return {
        notifications: updated,
        unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
      };
    });
  },

  clearOnLogout: () => {
    set({
      notifications: [],
      unreadCount: 0,
      activeUserId: null,
      isLoading: false,
    });
  }
}));
