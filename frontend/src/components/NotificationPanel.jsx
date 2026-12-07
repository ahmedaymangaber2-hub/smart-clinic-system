import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function NotificationPanel() {
  const { notifications, markAllRead } = useAuth();
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="card" style={{ marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <h3 style={{ margin: 0 }}>
          Real-Time Notifications {unreadCount > 0 && <span className="status-pill status-pending">{unreadCount} New</span>}
        </h3>
        {unreadCount > 0 && (
          <button className="btn btn-secondary btn-sm" onClick={markAllRead}>
            Mark All Read
          </button>
        )}
      </div>
      {notifications.length === 0 ? (
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No notifications yet. Live WebSocket updates appear here.</p>
      ) : (
        <ul style={{ listStyle: 'none', display: 'grid', gap: '0.5rem' }}>
          {notifications.slice(0, 5).map((n) => (
            <li
              key={n.id}
              style={{
                padding: '0.6rem 0.8rem',
                borderRadius: '8px',
                background: n.is_read ? '#f8fafc' : '#ecfdf5',
                border: '1px solid var(--border)',
              }}
            >
              <strong>{n.title}:</strong> {n.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
