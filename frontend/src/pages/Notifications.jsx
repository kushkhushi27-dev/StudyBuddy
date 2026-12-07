import { useEffect } from 'react';
import { Bell, CheckCheck, Trash2, ArrowLeft, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useNotificationStore from '../store/notificationStore.js';
import { formatDistanceToNow } from 'date-fns';

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, fetchNotifications, markAllAsRead, markAsRead, deleteNotification, unreadCount } = useNotificationStore();

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const unread = unreadCount();

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-xl hover:bg-white/60 transition-colors text-stone-600"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-display font-bold text-stone-800">Notifications</h1>
            <p className="text-sm text-stone-500">
              {notifications.length} total{unread > 0 && ` • ${unread} unread`}
            </p>
          </div>
        </div>
        {notifications.some((n) => !n.isRead) && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-xl transition-colors"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-violet-100 flex items-center justify-center">
            <Bell className="w-8 h-8 text-violet-500" />
          </div>
          <h2 className="text-lg font-semibold text-stone-800 mb-1">No notifications yet</h2>
          <p className="text-stone-500 text-sm">We'll notify you about exams, schedules, and updates.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <div
              key={notification._id}
              onClick={() => !notification.isRead && markAsRead(notification._id)}
              className={`glass-card rounded-2xl p-4 transition-all cursor-pointer hover:shadow-md ${
                !notification.isRead ? 'bg-violet-50/60 border-violet-200' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {!notification.isRead && (
                      <span className="w-2 h-2 rounded-full bg-violet-500 shrink-0" />
                    )}
                    <h3 className="font-semibold text-stone-800 break-words">{notification.title}</h3>
                  </div>
                  <p className="text-sm text-stone-600 break-words whitespace-normal leading-relaxed">
                    {notification.message}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-stone-400">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                    <span className="text-stone-300">•</span>
                    {new Date(notification.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteNotification(notification._id);
                  }}
                  className="p-2 rounded-xl text-stone-400 hover:text-rose-500 hover:bg-rose-50 transition-colors shrink-0"
                  title="Delete notification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
