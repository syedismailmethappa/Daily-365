import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import EmptyState from '../components/common/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/settingsService';
import { formatDateTime } from '../utils/date';

export default function NotificationsPage() {
  const { user, configured, schemaMissing, timezone, refreshUnreadCount } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing || !user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const list = await fetchNotifications(user.id);
      setItems(list);
      await refreshUnreadCount();
    } catch (err) {
      setError(err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, user?.id, refreshUnreadCount]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      toast.success('Notification marked as read.');
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to mark notification as read.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(user.id);
      toast.success('All notifications marked as read.');
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to mark all as read.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      toast.success('Notification deleted.');
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to delete notification.';
      setError(msg);
      toast.error(msg);
    }
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Notifications</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Leave approvals, submissions, and attendance alerts
            {unreadCount > 0 ? (
              <span className="font-medium text-orange-400 tabular-nums">
                {' '}· {unreadCount} unread
              </span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/10 bg-[#0E0E10] px-3.5 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          onClick={handleMarkAll}
          disabled={unreadCount === 0}
        >
          <CheckCheck className="h-4 w-4" /> Mark all as read
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E0E10]">
        {loading ? (
          <div className="divide-y divide-white/[0.06]">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2 p-5">
                <div className="h-4 w-48 animate-pulse rounded bg-white/[0.06]" />
                <div className="h-3.5 w-full max-w-md animate-pulse rounded bg-white/[0.06]" />
                <div className="h-3 w-32 animate-pulse rounded bg-white/[0.06]" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications"
            description="You’re all caught up on attendance and leave updates."
          />
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {items.map((item) => (
              <li
                key={item.id}
                className={`flex flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                  item.is_read ? 'hover:bg-white/[0.03]' : 'bg-orange-500/[0.06] hover:bg-orange-500/[0.09]'
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                      item.is_read
                        ? 'border-white/10 bg-white/[0.04] text-zinc-500'
                        : 'border-orange-500/30 bg-orange-500/15 text-orange-400'
                    }`}
                  >
                    <Bell className="h-4 w-4" strokeWidth={1.8} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span
                        className={`text-sm ${
                          item.is_read ? 'font-medium text-zinc-200' : 'font-semibold text-white'
                        }`}
                      >
                        {item.title}
                      </span>
                      {!item.is_read && (
                        <span className="text-xs font-semibold text-orange-400">· Unread</span>
                      )}
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">{item.message}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500 tabular-nums">
                      <span>{formatDateTime(item.created_at, timezone)}</span>
                      {item.link && (
                        <>
                          <span>·</span>
                          <Link
                            to={item.link}
                            className="inline-flex items-center gap-0.5 font-semibold text-orange-400 hover:text-orange-300"
                          >
                            Open <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 pl-11 sm:pl-0">
                  {!item.is_read && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-white/10 bg-[#08080A] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                      onClick={() => handleMarkRead(item.id)}
                    >
                      <Check className="h-3.5 w-3.5" /> Mark read
                    </button>
                  )}
                  <button
                    type="button"
                    className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-red-500/15 hover:text-red-400"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete notification"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
