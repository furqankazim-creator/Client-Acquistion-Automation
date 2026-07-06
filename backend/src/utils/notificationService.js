const Notification = require('../models/Notification');

// Fire-and-forget notification creation — used by whichever part of the app
// generates a real event (reply received, lead moved in, meeting booked).
// Never throws into the caller's flow; a failed notification shouldn't break
// the actual feature (sending an email, booking a meeting, etc).
async function notify(userId, type, message, meta = {}) {
  if (!userId) return;
  try {
    await Notification.create({ user: userId, type, message, meta });
  } catch (err) {
    console.warn('⚠️  Failed to create notification:', err.message);
  }
}

module.exports = { notify };
