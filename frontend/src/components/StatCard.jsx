import React from 'react';

export default function StatCard({ label, value, subtitle }) {
  return (
    <div className="card">
      <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>{label}</div>
      <div className="stat-value">{value}</div>
      {subtitle && <div style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '0.25rem' }}>{subtitle}</div>}
    </div>
  );
}
