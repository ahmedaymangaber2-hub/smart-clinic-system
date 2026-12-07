import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import Navbar from '../components/Navbar';
import StatCard from '../components/StatCard';
import NotificationPanel from '../components/NotificationPanel';

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [newDoc, setNewDoc] = useState({ full_name: '', email: '', password: '', specialty: 'Cardiology', consultation_fee: 400 });
  const [banner, setBanner] = useState('');

  const loadData = async (page = 1, status = statusFilter) => {
    try {
      const [statsRes, apptRes] = await Promise.all([
        apiRequest('/admin/analytics'),
        apiRequest(`/appointments?page=${page}&limit=5&status=${status}`),
      ]);
      setAnalytics(statsRes);
      setAppointments(apptRes.data || []);
      setPagination(apptRes.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setBanner(err.message);
    }
  };

  useEffect(() => {
    loadData(1, statusFilter);
  }, [statusFilter]);

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/doctors', { method: 'POST', body: JSON.stringify(newDoc) });
      setBanner('New doctor added successfully.');
      setNewDoc({ full_name: '', email: '', password: '', specialty: 'Cardiology', consultation_fee: 400 });
      loadData(1, statusFilter);
    } catch (err) {
      setBanner(err.message);
    }
  };

  const triggerReminders = async () => {
    try {
      const res = await apiRequest('/admin/run-reminders', { method: 'POST' });
      setBanner(res.message);
    } catch (err) {
      setBanner(err.message);
    }
  };

  const maxSpecCount = Math.max(1, ...(analytics?.appointmentsBySpecialty || []).map((s) => s.appointments));

  return (
    <>
      <Navbar />
      <main className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <h1>Clinic Administration & Analytics</h1>
          <button className="btn btn-primary" onClick={triggerReminders}>
            Run 24h Reminder Background Worker
          </button>
        </div>

        {banner && <div className="alert alert-success">{banner}</div>}

        {analytics && (
          <>
            <div className="grid-4">
              <StatCard label="Total Registered Users" value={analytics.kpis.totalUsers} />
              <StatCard label="Active Doctors" value={analytics.kpis.totalDoctors} />
              <StatCard label="Registered Patients" value={analytics.kpis.totalPatients} />
              <StatCard label="Confirmed Revenue" value={`${analytics.kpis.totalRevenue} EGP`} />
            </div>

            <div className="grid-2">
              <div className="card">
                <h2>Appointments by Medical Specialty (Chart)</h2>
                <svg width="100%" height="180" role="img" aria-label="Appointments by specialty bar chart">
                  {analytics.appointmentsBySpecialty.map((item, idx) => {
                    const barWidth = (item.appointments / maxSpecCount) * 260 + 20;
                    const y = idx * 45 + 15;
                    return (
                      <g key={item.specialty}>
                        <text x="0" y={y + 18} fontSize="13" fill="#0f172a" fontWeight="600">
                          {item.specialty}
                        </text>
                        <rect x="120" y={y} width={barWidth} height="26" rx="6" fill="#0f766e" />
                        <text x={128 + barWidth} y={y + 18} fontSize="13" fill="#0f172a" fontWeight="700">
                          {item.appointments}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="card">
                <h2>Appointments Breakdown by Status</h2>
                <div style={{ display: 'grid', gap: '0.65rem' }}>
                  {analytics.appointmentsByStatus.map((s) => (
                    <div key={s.status} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem', background: '#f8fafc', borderRadius: '8px' }}>
                      <span className={`status-pill status-${s.status}`}>{s.status}</span>
                      <strong>{s.count} appointment(s)</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        <div className="grid-2">
          <div className="card">
            <h2>All Clinic Appointments (Filtered & Paginated)</h2>
            <div className="form-group">
              <label htmlFor="admin-status">Filter by Status</label>
              <select id="admin-status" className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Date & Slot</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.patient_name}</td>
                      <td>{a.doctor_name} ({a.specialty})</td>
                      <td>{new Date(a.appointment_date).toISOString().split('T')[0]} @ {a.time_slot}</td>
                      <td><span className={`status-pill status-${a.status}`}>{a.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.9rem', alignItems: 'center' }}>
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => loadData(pagination.page - 1, statusFilter)}
              >
                Prev
              </button>
              <span>Page {pagination.page} of {pagination.totalPages || 1}</span>
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadData(pagination.page + 1, statusFilter)}
              >
                Next
              </button>
            </div>
          </div>

          <div className="card">
            <h2>Onboard New Doctor</h2>
            <form onSubmit={handleAddDoctor}>
              <div className="form-group">
                <label>Doctor Full Name</label>
                <input className="input" value={newDoc.full_name} onChange={(e) => setNewDoc({ ...newDoc, full_name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input type="email" className="input" value={newDoc.email} onChange={(e) => setNewDoc({ ...newDoc, email: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Temporary Password</label>
                <input type="password" className="input" value={newDoc.password} onChange={(e) => setNewDoc({ ...newDoc, password: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Specialty</label>
                <input className="input" value={newDoc.specialty} onChange={(e) => setNewDoc({ ...newDoc, specialty: e.target.value })} required />
              </div>
              <button className="btn btn-primary">Add Doctor to Clinic</button>
            </form>
          </div>
        </div>

        <NotificationPanel />
      </main>
    </>
  );
}
