const appointmentEvents = require('../events/appointmentEvents');

appointmentEvents.on('appointment-booked', (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    console.log(
      `[REMINDER] start at ${new Date().toISOString()} - Scheduling SMS for ${appointmentNo} (${doctorName}, ${new Date(date).toISOString().slice(0, 10)} ${timeSlot})`
    );

    setTimeout(() => {
      try {
        console.log(
          `[REMINDER] done at ${new Date().toISOString()} - SMS reminder sent for ${appointmentNo}`
        );
      } catch (innerErr) {
        console.error('[REMINDER] error during async send:', innerErr.message);
      }
    }, 2000);
  } catch (err) {
    console.error('[REMINDER] listener error:', err.message);
  }
});
