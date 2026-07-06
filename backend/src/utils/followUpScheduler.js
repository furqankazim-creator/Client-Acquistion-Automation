const Lead = require('../models/Lead');
const emailService = require('./emailService');
const outreachComposer = require('./outreachComposer');

// ---------------------------------------------------------------------------
// Auto follow-up scheduler.
// Periodically finds leads that were emailed but haven't replied, and — once
// FOLLOWUP_DELAY_DAYS have passed — composes + sends a follow-up automatically.
// ---------------------------------------------------------------------------

const DELAY_DAYS = Number(process.env.FOLLOWUP_DELAY_DAYS || 2);
const CHECK_INTERVAL_MIN = Number(process.env.FOLLOWUP_CHECK_INTERVAL_MIN || 30);

// Run one pass: find due leads and follow up.
async function runOnce() {
  if (!emailService.isConfigured()) return; // silently skip until email is set up

  const cutoff = new Date(Date.now() - DELAY_DAYS * 24 * 60 * 60 * 1000);

  const dueLeads = await Lead.find({
    emailStatus: 'sent',              // initial email sent, no follow-up yet
    followUpSent: { $ne: true },
    initialEmailSentAt: { $lte: cutoff },
    emailIsReal: true,               // ONLY leads with a genuine email — never guessed ones
    email: { $exists: true, $ne: '' },
  }).limit(25); // cap per pass to stay well under Gmail rate limits

  if (dueLeads.length === 0) return;
  console.log(`⏰ Follow-up scheduler: ${dueLeads.length} lead(s) due for follow-up`);

  for (const lead of dueLeads) {
    try {
      const { subject, body } = await outreachComposer.composeFollowUp(lead);

      await emailService.sendEmail({ to: lead.email, subject, body, userId: lead.user });

      const now = new Date();
      lead.emailStatus = 'followed_up';
      lead.followUpSent = true;
      lead.followUpSentAt = now;
      lead.lastEmailSubject = subject;
      lead.activityLog.push({
        action: 'follow_up_sent',
        note: `Auto follow-up sent to ${lead.email} — "${subject}"`,
        by: 'system',
        at: now,
      });
      await lead.save();
      console.log(`✅ Auto follow-up sent to ${lead.name} (${lead.email})`);

      // Gentle spacing so Gmail doesn't flag a burst
      await new Promise((r) => setTimeout(r, 2000));
    } catch (err) {
      console.warn(`⚠️  Auto follow-up failed for ${lead.name}:`, err.message);
    }
  }
}

// Start the recurring scheduler.
function start() {
  if (!emailService.isConfigured()) {
    console.log('⏰ Follow-up scheduler idle — email not configured (set EMAIL_USER/EMAIL_PASS to enable).');
    return;
  }
  console.log(`⏰ Follow-up scheduler started — every ${CHECK_INTERVAL_MIN} min, delay ${DELAY_DAYS} day(s).`);
  // Kick one pass shortly after boot, then on the interval.
  setTimeout(() => runOnce().catch((e) => console.warn('Follow-up pass error:', e.message)), 15000);
  setInterval(() => runOnce().catch((e) => console.warn('Follow-up pass error:', e.message)),
    CHECK_INTERVAL_MIN * 60 * 1000);
}

module.exports = { start, runOnce };
