import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

export default function AdminPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [users, setUsers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add Doctor form
  const [docName, setDocName] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [consultationFee, setConsultationFee] = useState('500');

  useEffect(() => {
    async function loadAdminData() {
      setLoading(true);
      setError('');
      try {
        const [docRes, userRes, apptRes] = await Promise.all([
          fetch(`${API_URL}/doctors`),
          fetch(`${API_URL}/auth/users`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/appointments`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (userRes.status === 401 || apptRes.status === 401) {
          logout();
          navigate('/');
          return;
        }

        const docData = await docRes.json();
        const userData = await userRes.json();
        const apptData = await apptRes.json();

        if (!docRes.ok || !userRes.ok || !apptRes.ok) {
          setError(
            userData.message || apptData.message || docData.message || 'Failed to load admin data.'
          );
        }

        setDoctors(docData.doctors || []);
        setUsers(userData.users || []);
        setAppointments(apptData.appointments || []);
      } catch {
        setError('Failed to load admin dashboard data.');
      } finally {
        setLoading(false);
      }
    }
    loadAdminData();
  }, [token, logout, navigate]);

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/doctors`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: docName,
          specialization,
          consultationFee: Number(consultationFee),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.errors ? data.errors.join(', ') : data.message || 'Failed to add doctor.');
        return;
      }
      setDoctors((prev) => [...prev, data.doctor]);
      setDocName('');
      setSpecialization('');
      setConsultationFee('500');
    } catch {
      alert('Network error adding doctor.');
    }
  };

  const handleToggleAvailability = async (doctorId) => {
    try {
      const res = await fetch(`${API_URL}/doctors/${doctorId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Failed to update availability.');
        return;
      }
      setDoctors((prev) => prev.map((d) => (d._id === doctorId ? data.doctor : d)));
    } catch {
      alert('Network error updating availability.');
    }
  };

  const handleDeleteDoctor = async (doctorId) => {
    try {
      const res = await fetch(`${API_URL}/doctors/${doctorId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Failed to delete doctor.');
        return;
      }
      setDoctors((prev) => prev.filter((d) => d._id !== doctorId));
    } catch {
      alert('Network error deleting doctor.');
    }
  };

  const handleDeleteUser = async (userId) => {
    try {
      const res = await fetch(`${API_URL}/auth/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Failed to delete user.');
        return;
      }
      setUsers((prev) => prev.filter((u) => u._id !== userId));
    } catch {
      alert('Network error deleting user.');
    }
  };

  const handleAdvanceStatus = async (apptId) => {
    try {
      const res = await fetch(`${API_URL}/appointments/${apptId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Failed to update status.');
        return;
      }
      setAppointments((prev) =>
        prev.map((a) => (a._id === apptId ? { ...a, status: data.appointment.status } : a))
      );
    } catch {
      alert('Network error updating status.');
    }
  };

  const handleCancelAppointment = async (apptId) => {
    try {
      const res = await fetch(`${API_URL}/appointments/${apptId}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Failed to cancel appointment.');
        return;
      }
      setAppointments((prev) =>
        prev.map((a) => (a._id === apptId ? { ...a, status: data.appointment.status } : a))
      );
    } catch {
      alert('Network error cancelling appointment.');
    }
  };

  return (
    <div className="container">
      <h1>Admin Panel</h1>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p>Loading admin data...</p>}

      {!loading && (
        <>
          <div className="card">
            <h2>Manage Doctors ({doctors.length})</h2>
            <form onSubmit={handleAddDoctor} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <input
                type="text"
                placeholder="Doctor Name"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                required
                style={{ flex: 1, minWidth: '150px', padding: '8px' }}
              />
              <input
                type="text"
                placeholder="Specialization"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                required
                style={{ flex: 1, minWidth: '150px', padding: '8px' }}
              />
              <input
                type="number"
                min="100"
                max="5000"
                placeholder="Fee (100-5000)"
                value={consultationFee}
                onChange={(e) => setConsultationFee(e.target.value)}
                required
                style={{ width: '130px', padding: '8px' }}
              />
              <button type="submit" className="btn">Add Doctor</button>
            </form>

            <div className="appointment-grid">
              {doctors.map((doc) => (
                <div key={doc._id} className="appointment-card">
                  <div className="appointment-details">
                    <strong>{doc.name}</strong> ({doc.specialization}) — ₹{doc.consultationFee} —{' '}
                    <span>{doc.isAvailable ? 'Available' : 'Unavailable'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleToggleAvailability(doc._id)}
                    >
                      Toggle Availability
                    </button>
                    <button
                      className="btn btn-danger"
                      onClick={() => handleDeleteDoctor(doc._id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>All Appointments ({appointments.length})</h2>
            {appointments.length === 0 ? (
              <p>No appointments booked yet.</p>
            ) : (
              <div className="appointment-grid">
                {appointments.map((appt) => {
                  const nextStatus = NEXT_STATUS[appt.status];
                  return (
                    <div key={appt._id} className="appointment-card">
                      <div className="appointment-details">
                        <div className="appointment-header">
                          <span className="appointment-no">{appt.appointmentNo}</span>
                          <span className="pill-badge">
                            {appt.status}
                          </span>
                          {appt.visitType === 'video' && <span className="video-tag">VIDEO</span>}
                        </div>
                        <p>
                          <strong>Patient:</strong> {appt.patientId?.name || '-'} |{' '}
                          <strong>Doctor:</strong> {appt.doctorId?.name || '-'}
                        </p>
                        <p>
                          <strong>Date:</strong> {new Date(appt.date).toLocaleDateString('en-GB')} |{' '}
                          <strong>Slot:</strong> {appt.timeSlot} | <strong>Fee:</strong> ₹{appt.fee}
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        {nextStatus && (
                          <button className="btn" onClick={() => handleAdvanceStatus(appt._id)}>
                            Move to {nextStatus}
                          </button>
                        )}
                        {appt.status === 'booked' && (
                          <button
                            className="btn btn-danger"
                            onClick={() => handleCancelAppointment(appt._id)}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <h2>Registered Users & Patients ({users.length})</h2>
            <div className="appointment-grid">
              {users.map((u) => (
                <div key={u._id} className="appointment-card">
                  <div className="appointment-details">
                    <strong>{u.name}</strong> ({u.role}) — {u.email} — {u.phone}
                  </div>
                  {u.role !== 'admin' && (
                    <button
                      className="btn btn-danger"
                      onClick={() => handleDeleteUser(u._id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
