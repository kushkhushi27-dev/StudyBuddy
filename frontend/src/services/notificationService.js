import api from './api.js';

const notificationService = {
  getNotifications: () => api.get('/notifications'),
  markAsRead: () => api.put('/notifications/read'),
  markNotificationAsRead: (id) => api.put(`/notifications/${id}/read`),
  deleteNotification: (id) => api.delete(`/notifications/${id}`),
};

export default notificationService;
