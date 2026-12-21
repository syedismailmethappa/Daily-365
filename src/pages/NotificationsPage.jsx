import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import EmptyState from '../components/common/EmptyState';
import { useAuth } from '../context/AuthContext';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/settingsService';
import { formatDateTime } from '../utils/date';

export default function NotificationsPage() {
  const { user, configured, schemaMissing, timezone, refreshUnreadCount } = useAuth();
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
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to mark notification as read.');
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(user.id);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to mark all as read.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to delete notification.');
    }
  };

  const hasUnread = items.some((n) => !n.is_read);

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Leave approvals, submissions, and attendance alerts</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={handleMarkAll} disabled={!hasUnread}>
            <CheckCheck size={15} /> Mark all as read
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        {loading ? (
          <div><div className="skeleton-row" /><div className="skeleton-row" /></div>
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications" description="You’re all caught up on attendance and leave updates." />
        ) : (
          <div className="notification-list">
            {items.map((item) => (
              <div key={item.id} className={`notification-item ${item.is_read ? '' : 'unread'}`}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    {item.title}
                    {!item.is_read && <span className="meta-inline" style={{ color: '#2563eb', marginLeft: 8 }}>· Unread</span>}
                  </div>
                  <p style={{ margin: '4px 0 6px', fontSize: 13, color: '#475569' }}>{item.message}</p>
                  <div className="meta-inline">
                    {formatDateTime(item.created_at, timezone)}
                    {item.link && (
                      <>
                        {' · '}
                        <Link to={item.link} style={{ color: '#2563eb', fontWeight: 600 }}>Open</Link>
                      </>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {!item.is_read && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleMarkRead(item.id)}>
                      Mark read
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDelete(item.id)} aria-label="Delete notification">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
