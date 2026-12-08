const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');

const router = express.Router();

const STATUS_TRANSITIONS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

function normalizeDateToUtcMidnight(dateInput) {
  const d = new Date(dateInput);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function generateAppointmentNo() {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
}

// POST /api/v1/appointments (Patient)
router.post('/', authGuard, authorize('patient'), validateAppointment, async (req, res, next) => {
  try {
    const { doctorId, date, timeSlot, visitType = 'in-person' } = req.body;
    const normalizedDate = normalizeDateToUtcMidnight(date);

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist or is currently unavailable.',
      });
    }

    const existingClash = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existingClash) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.',
      });
    }

    // Compute fee on server, ignoring any fee sent by client
    const computedFee =
      visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee;

    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId,
      date: normalizedDate,
      timeSlot,
      visitType,
      fee: computedFee,
      status: 'booked',
    });

    // Emit async reminder event without blocking the 201 response
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: normalizedDate,
      timeSlot,
    });

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      appointment,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/appointments (Doctor & Admin - list all appointments)
router.get('/', authGuard, authorize('doctor', 'admin'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find()
      .sort({ date: -1, timeSlot: 1 })
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization');

    res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/appointments/my (Patient)
router.get('/my', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/appointments/:id/cancel (Owner only)
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id).populate(
      'doctorId',
      'name specialization'
    );

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    if (appointment.patientId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${appointment.status}'.`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled.',
      appointment,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/appointments/:id/status (Doctor or Admin)
router.patch('/:id/status', authGuard, authorize('doctor', 'admin'), async (req, res, next) => {
  try {
    const { status: requestedStatus } = req.body;
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const expectedNext = STATUS_TRANSITIONS[appointment.status];
    if (!expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Appointment in status '${appointment.status}' cannot be advanced further.`,
      });
    }

    if (requestedStatus && requestedStatus !== expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${requestedStatus}'. Expected '${expectedNext}'.`,
      });
    }

    appointment.status = expectedNext;
    await appointment.save();

    res.status(200).json({
      success: true,
      message: `Appointment moved to '${expectedNext}'.`,
      appointment,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
