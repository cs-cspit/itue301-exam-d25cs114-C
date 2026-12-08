import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

export default function DoctorPanel() {
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError('');
      try {
        const [apptRes, docRes] = await Promise.all([
          fetch(`${API_URL}/appointments`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/doctors`),
        ]);

        if (apptRes.status === 401) {
          logout();
          navigate('/');
          return;
        }

        const apptData = await apptRes.json();
        const docData = await docRes.json();

        if (!apptRes.ok) {
          setError(apptData.message || 'Failed to load appointments.');
          return;
        }

        setAppointments(apptData.appointments || []);
        setDoctors(docData.doctors || []);
      } catch {
        setError('Network error while loading doctor panel.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [token, logout, navigate]);

  const handleAdvanceStatus = async (id) => {
    try {
      const res = await fetch(`${API_URL}/appointments/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Could not update status.');
        return;
      }
      setAppointments((prev) =>
        prev.map((a) => (a._id === id ? { ...a, status: data.appointment.status } : a))
      );
    } catch {
      alert('Network error updating status.');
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
        alert(data.message || 'Could not update availability.');
        return;
      }
      setDoctors((prev) =>
        prev.map((d) => (d._id === doctorId ? data.doctor : d))
      );
    } catch {
      alert('Network error updating availability.');
    }
  };

  const myDoctorProfile = doctors.find((d) => d.name === user?.name);
  const visibleAppointments = myDoctorProfile
    ? appointments.filter((a) => a.doctorId?._id === myDoctorProfile._id)
    : appointments;

  return (
    <div className="container">
      <h1>Doctor Panel</h1>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p>Loading doctor workspace...</p>}

      {!loading && myDoctorProfile && (
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2>{myDoctorProfile.name}</h2>
            <p>
              {myDoctorProfile.specialization} | Fee: ₹{myDoctorProfile.consultationFee} | Status:{' '}
              <strong>{myDoctorProfile.isAvailable ? 'Available' : 'Unavailable'}</strong>
            </p>
          </div>
          <button
            className="btn"
            onClick={() => handleToggleAvailability(myDoctorProfile._id)}
          >
            {myDoctorProfile.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
          </button>
        </div>
      )}

      {!loading && (
        <div className="card">
          <h2>Patient Visit Queue</h2>
          {visibleAppointments.length === 0 ? (
            <p>No appointments scheduled.</p>
          ) : (
            <div className="appointment-grid">
              {visibleAppointments.map((appt) => {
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
                        <strong>Patient:</strong> {appt.patientId?.name || 'Patient'} ({appt.patientId?.phone || '-'})
                      </p>
                      <p>
                        <strong>Doctor:</strong> {appt.doctorId?.name || '-'} |{' '}
                        <strong>Date:</strong> {new Date(appt.date).toLocaleDateString('en-GB')} |{' '}
                        <strong>Slot:</strong> {appt.timeSlot}
                      </p>
                    </div>

                    {nextStatus && (
                      <button
                        className="btn"
                        onClick={() => handleAdvanceStatus(appt._id)}
                      >
                        Move to {nextStatus}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
