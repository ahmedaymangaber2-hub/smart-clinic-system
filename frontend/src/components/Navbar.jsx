import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout, liveToast } = useAuth();

  return (
    <>
      <header className="navbar">
        <div className="navbar-brand">
          <span>+ Smart Clinic System</span>
          {user && <span className="badge-role">{user.role}</span>}
        </div>
        {user && (
          <div className="navbar-actions">
            <span>Welcome, {user.full_name}</span>
            <button className="btn btn-secondary btn-sm" onClick={logout}>
              Logout
            </button>
          </div>
        )}
      </header>
      {liveToast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: '1rem',
            right: '1rem',
            background: '#0f766e',
            color: '#fff',
            padding: '0.9rem 1.1rem',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            zIndex: 999,
            maxWidth: '340px',
          }}
        >
          <strong>Live Alert: {liveToast.title}</strong>
          <div style={{ fontSize: '0.88rem', marginTop: '0.2rem' }}>{liveToast.message}</div>
        </div>
      )}
    </>
  );
}
