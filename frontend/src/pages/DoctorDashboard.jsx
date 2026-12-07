import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import NotificationPanel from '../components/NotificationPanel';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [schedForm, setSchedForm] = useState({ day_of_week: 'Sunday', start_time: '09:00', end_time: '17:00' });
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [recordForm, setRecordForm] = useState({ diagnosis: '', prescription: '', notes: '' });
  const [message, setMessage] = useState('');

  const loadDoctorData = async () => {
    try {
      const [apptRes, schedRes] = await Promise.all([
        apiRequest('/appointments?limit=20'),
        user?.profileId ? apiRequest(`/doctors/${user.profileId}/schedules`) : Promise.resolve({ schedules: [] }),
      ]);
      setAppointments(apptRes.data || []);
      setSchedules(schedRes.schedules || []);
    } catch (err) {
      setMessage(err.message);
    }
  };

  useEffect(() => {
    loadDoctorData();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      await apiRequest(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessage(`Appointment #${id} marked as ${status}.`);
      loadDoctorData();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const saveSchedule = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/doctors/schedules', {
        method: 'POST',
        body: JSON.stringify(schedForm),
      });
      setMessage(`Schedule saved for ${schedForm.day_of_week}.`);
      loadDoctorData();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const submitPrescription = async (e) => {
    e.preventDefault();
    if (!selectedAppt) return;
    try {
      await apiRequest('/records', {
        method: 'POST',
        body: JSON.stringify({ appointment_id: selectedAppt.id, ...recordForm }),
      });
      setMessage(`Medical record & prescription saved for ${selectedAppt.patient_name}.`);
      setSelectedAppt(null);
      setRecordForm({ diagnosis: '', prescription: '', notes: '' });
      loadDoctorData();
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <>
      <Navbar />
      <main className="container">
        <h1 style={{ marginBottom: '1rem' }}>Doctor Clinical Workspace</h1>
        {message && <div className="alert alert-success">{message}</div>}

        <NotificationPanel />

        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2>Patient Appointments Queue</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Blood Type</th>
                  <th>Date & Time</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td>{a.patient_name}</td>
                    <td>{a.blood_type || 'N/A'}</td>
                    <td>{new Date(a.appointment_date).toISOString().split('T')[0]} @ {a.time_slot}</td>
                    <td>{a.reason}</td>
                    <td><span className={`status-pill status-${a.status}`}>{a.status}</span></td>
                    <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {a.status === 'pending' && (
                        <button className="btn btn-primary btn-sm" onClick={() => updateStatus(a.id, 'confirmed')}>
                          Confirm
                        </button>
                      )}
                      {a.status !== 'cancelled' && (
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => {
                            setSelectedAppt(a);
                            setRecordForm({ diagnosis: a.diagnosis || '', prescription: a.prescription || '', notes: a.notes || '' });
                          }}
                        >
                          Write Rx
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid-2">
          {selectedAppt && (
            <div className="card">
              <h2>Medical Diagnosis & Prescription ({selectedAppt.patient_name})</h2>
              <form onSubmit={submitPrescription}>
                <div className="form-group">
                  <label>Clinical Diagnosis</label>
                  <input
                    className="input"
                    value={recordForm.diagnosis}
                    onChange={(e) => setRecordForm({ ...recordForm, diagnosis: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Prescription (Medications & Dosage)</label>
                  <textarea
                    className="textarea"
                    rows="3"
                    value={recordForm.prescription}
                    onChange={(e) => setRecordForm({ ...recordForm, prescription: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Doctor Notes</label>
                  <input
                    className="input"
                    value={recordForm.notes}
                    onChange={(e) => setRecordForm({ ...recordForm, notes: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-primary">Save & Complete Visit</button>
                  <button type="button" className="btn btn-secondary" onClick={() => setSelectedAppt(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="card">
            <h2>Manage Weekly Availability</h2>
            <form onSubmit={saveSchedule}>
              <div className="form-group">
                <label>Day of Week</label>
                <select
                  className="select"
                  value={schedForm.day_of_week}
                  onChange={(e) => setSchedForm({ ...schedForm, day_of_week: e.target.value })}
                >
                  {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Start Time</label>
                  <input
                    type="time"
                    className="input"
                    value={schedForm.start_time}
                    onChange={(e) => setSchedForm({ ...schedForm, start_time: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>End Time</label>
                  <input
                    type="time"
                    className="input"
                    value={schedForm.end_time}
                    onChange={(e) => setSchedForm({ ...schedForm, end_time: e.target.value })}
                  />
                </div>
              </div>
              <button className="btn btn-primary">Save Working Hours</button>
            </form>
            <div style={{ marginTop: '1rem' }}>
              <strong>Active Days:</strong>{' '}
              {schedules.map((s) => `${s.day_of_week} (${s.start_time}-${s.end_time})`).join(', ') || 'None configured'}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
