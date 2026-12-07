import { create } from 'zustand';
import notificationService from '../services/notificationService.js';

const useNotificationStore = create((set, get) => ({
  notifications: [],
  isLoading: false,
  error: null,

  fetchNotifications: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await notificationService.getNotifications();
      set({ notifications: data.notifications, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch notifications', error);
      set({ error: error.response?.data?.message || error.message, isLoading: false });
    }
  },

  markAllAsRead: async () => {
    try {
      await notificationService.markAsRead();
      set({ notifications: get().notifications.map((n) => ({ ...n, isRead: true })) });
    } catch (error) {
      console.error('Failed to mark notifications as read', error);
    }
  },

  markAsRead: async (id) => {
    try {
      await notificationService.markNotificationAsRead(id);
      set({
        notifications: get().notifications.map((n) =>
          n._id === id ? { ...n, isRead: true } : n
        ),
      });
    } catch (error) {
      console.error('Failed to mark notification as read', error);
    }
  },

  deleteNotification: async (id) => {
    try {
      await notificationService.deleteNotification(id);
      set({
        notifications: get().notifications.filter((n) => n._id !== id),
      });
    } catch (error) {
      console.error('Failed to delete notification', error);
    }
  },

  unreadCount: () => get().notifications.filter((n) => !n.isRead).length,

  addNotification: (notification) => {
    set({ notifications: [notification, ...get().notifications] });
  },
}));

export default useNotificationStore;
