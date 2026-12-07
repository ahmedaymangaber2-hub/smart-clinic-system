import React, { useEffect, useState } from 'react';
import { API_BASE, apiRequest } from '../api/client';
import Navbar from '../components/Navbar';
import NotificationPanel from '../components/NotificationPanel';

export default function PatientDashboard() {
  const [doctors, setDoctors] = useState([]);
  const [specialty, setSpecialty] = useState('All');
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [labs, setLabs] = useState([]);
  const [booking, setBooking] = useState({ doctor_id: '', appointment_date: '', time_slot: '10:00', reason: '' });
  const [labFile, setLabFile] = useState(null);
  const [feedback, setFeedback] = useState('');

  const loadAll = async () => {
    try {
      const [docRes, apptRes, recRes, labRes] = await Promise.all([
        apiRequest(`/doctors?specialty=${specialty}`),
        apiRequest('/appointments?limit=20'),
        apiRequest('/records'),
        apiRequest('/records/labs'),
      ]);
      setDoctors(docRes.data || []);
      setAppointments(apptRes.data || []);
      setRecords(recRes.records || []);
      setLabs(labRes.labs || []);
      if (!booking.doctor_id && docRes.data?.[0]) {
        setBooking((b) => ({ ...b, doctor_id: docRes.data[0].id }));
      }
    } catch (err) {
      setFeedback(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, [specialty]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!booking.doctor_id || !booking.appointment_date) {
      setFeedback('Please choose a doctor and appointment date.');
      return;
    }
    try {
      await apiRequest('/appointments', {
        method: 'POST',
        body: JSON.stringify(booking),
      });
      setFeedback('Appointment booked! Real-time notification sent to the doctor.');
      setBooking({ ...booking, reason: '' });
      loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const cancelAppointment = async (id) => {
    try {
      await apiRequest(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      setFeedback('Appointment cancelled.');
      loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleUploadLab = async (e) => {
    e.preventDefault();
    if (!labFile) return;
    try {
      const formData = new FormData();
      formData.append('labFile', labFile);
      await apiRequest('/records/upload-lab', {
        method: 'POST',
        body: formData,
      });
      setFeedback('Lab report uploaded successfully to cloud storage.');
      setLabFile(null);
      loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <>
      <Navbar />
      <main className="container">
        <h1 style={{ marginBottom: '1rem' }}>Patient Health Portal</h1>
        {feedback && <div className="alert alert-success">{feedback}</div>}

        <NotificationPanel />

        <div className="grid-2">
          <div className="card">
            <h2>Book a Medical Appointment</h2>
            <div className="form-group">
              <label>Filter Doctors by Specialty</label>
              <select className="select" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
                <option value="All">All Specialties</option>
                <option value="Cardiology">Cardiology</option>
                <option value="Dermatology">Dermatology</option>
                <option value="Pediatrics">Pediatrics</option>
              </select>
            </div>
            <form onSubmit={handleBook}>
              <div className="form-group">
                <label>Select Doctor</label>
                <select
                  className="select"
                  value={booking.doctor_id}
                  onChange={(e) => setBooking({ ...booking, doctor_id: e.target.value })}
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} — {d.specialty} ({d.consultation_fee} EGP)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Preferred Date</label>
                  <input
                    type="date"
                    className="input"
                    value={booking.appointment_date}
                    onChange={(e) => setBooking({ ...booking, appointment_date: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Time Slot</label>
                  <select
                    className="select"
                    value={booking.time_slot}
                    onChange={(e) => setBooking({ ...booking, time_slot: e.target.value })}
                  >
                    {['09:30', '10:00', '11:30', '13:00', '14:30', '16:00'].map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Symptoms / Visit Reason</label>
                <input
                  className="input"
                  value={booking.reason}
                  onChange={(e) => setBooking({ ...booking, reason: e.target.value })}
                  placeholder="Describe your symptoms briefly..."
                />
              </div>
              <button className="btn btn-primary">Confirm Appointment</button>
            </form>
          </div>

          <div className="card">
            <h2>Upload Lab Tests & Radiology Reports</h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: '0.8rem' }}>
              Attach blood test PDFs or X-ray images directly to your medical file.
            </p>
            <form onSubmit={handleUploadLab}>
              <div className="form-group">
                <label htmlFor="lab-upload">Select File (PDF, PNG, JPG)</label>
                <input
                  id="lab-upload"
                  type="file"
                  className="input"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setLabFile(e.target.files[0])}
                />
              </div>
              <button className="btn btn-primary" disabled={!labFile}>
                Upload Lab Attachment
              </button>
            </form>

            <div style={{ marginTop: '1rem' }}>
              <h3>Uploaded Lab Files ({labs.length})</h3>
              <ul style={{ listStyle: 'none', display: 'grid', gap: '0.4rem' }}>
                {labs.map((l) => (
                  <li key={l.id}>
                    <a
                      href={l.file_url.startsWith('http') ? l.file_url : `${API_BASE}${l.file_url}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {l.file_name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2>My Appointments</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Specialty</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td>{a.doctor_name}</td>
                    <td>{a.specialty}</td>
                    <td>{new Date(a.appointment_date).toISOString().split('T')[0]} @ {a.time_slot}</td>
                    <td><span className={`status-pill status-${a.status}`}>{a.status}</span></td>
                    <td>
                      {['pending', 'confirmed'].includes(a.status) && (
                        <button className="btn btn-danger btn-sm" onClick={() => cancelAppointment(a.id)}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2>My Medical Records & Prescriptions</h2>
          {records.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>No prescriptions issued yet.</p>
          ) : (
            <div className="grid-2">
              {records.map((r) => (
                <div key={r.id} style={{ padding: '1rem', border: '1px solid var(--border)', borderRadius: '10px' }}>
                  <strong>{r.doctor_name} ({r.specialty})</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                    Visit Date: {new Date(r.appointment_date).toISOString().split('T')[0]}
                  </div>
                  <p style={{ marginTop: '0.5rem' }}><strong>Diagnosis:</strong> {r.diagnosis}</p>
                  <p><strong>Prescription:</strong> {r.prescription}</p>
                  {r.notes && <p><strong>Notes:</strong> {r.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
