
const Email = require('../models/Email');
const Lead = require('../models/Lead');
const DeletedMessage = require('../models/DeletedMessage');
const emailService = require('../utils/emailService');
const imapService = require('../utils/imapService');

// @desc Get all emails for a user
// @route GET /api/emails
// @access Private
exports.getEmails = async (req, res) => {
  try {
    const userId = req.user._id;
    const emails = await Email.find({ user: userId })
      .populate('lead', 'name email site')
      .sort({ timestamp: -1 });
    res.status(200).json({
      status: 'success',
      data: { emails }
    });
  } catch (err) {
    console.error('Get emails error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to load emails' });
  }
};

// @desc Get emails for a specific lead
// @route GET /api/emails/lead/:leadId
// @access Private
exports.getEmailsForLead = async (req, res) => {
  try {
    const { leadId } = req.params;
    const userId = req.user._id;
    const emails = await Email.find({ user: userId, lead: leadId })
      .sort({ timestamp: 1 }); // Oldest first for conversation thread
    res.status(200).json({
      status: 'success',
      data: { emails }
    });
  } catch (err) {
    console.error('Get lead emails error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to load emails' });
  }
};

// @desc Save a sent email
// @route POST /api/emails
// @access Private
exports.saveSentEmail = async (req, res) => {
  try {
    const { leadId, subject, body, to } = req.body;
    const userId = req.user._id;
    const from = req.user.email || 'you@example.com';

    const email = await Email.create({
      user: userId,
      lead: leadId,
      type: 'sent',
      subject,
      body,
      from,
      to
    });

    res.status(201).json({
      status: 'success',
      data: { email }
    });
  } catch (err) {
    console.error('Save email error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to save email' });
  }
};

// @desc Save a received email (for Gmail webhook or manual entry)
// @route POST /api/emails/received
// @access Private
exports.saveReceivedEmail = async (req, res) => {
  try {
    const { leadId, subject, body, from, to, timestamp, gmailMessageId } = req.body;
    const userId = req.user._id;

    // Check if email already exists (avoid duplicates)
    if (gmailMessageId) {
      const existing = await Email.findOne({ gmailMessageId });
      if (existing) {
        return res.status(200).json({
          status: 'success',
          message: 'Email already saved',
          data: { email: existing }
        });
      }
    }

    const email = await Email.create({
      user: userId,
      lead: leadId,
      type: 'received',
      subject,
      body,
      from,
      to,
      timestamp: timestamp ? new Date(timestamp) : Date.now(),
      gmailMessageId
    });

    // Update lead status to replied
    await Lead.findByIdAndUpdate(leadId, {
      emailStatus: 'replied',
      $push: {
        activityLog: {
          action: 'reply_received',
          note: `Received reply from ${from} about: ${subject}`,
          at: new Date()
        }
      }
    });

    res.status(201).json({
      status: 'success',
      data: { email }
    });
  } catch (err) {
    console.error('Save received email error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to save email' });
  }
};

// @desc Manually trigger an inbox check for new replies (Gmail IMAP)
// @route POST /api/emails/sync-inbox
// @access Private
exports.syncInbox = async (req, res) => {
  try {
    const { added } = await imapService.checkInbox({ full: true });
    res.status(200).json({
      status: 'success',
      message: added > 0 ? `Found ${added} new repl${added === 1 ? 'y' : 'ies'}` : 'No new replies',
      data: { added }
    });
  } catch (err) {
    console.error('Sync inbox error:', err);
    res.status(500).json({ status: 'error', message: err.message || 'Failed to sync inbox' });
  }
};

// @desc AI-generate a reply body for a received email, based on its content
// @route POST /api/emails/:id/compose-reply
// @access Private
exports.composeReply = async (req, res) => {
  try {
    const original = await Email.findOne({ _id: req.params.id, user: req.user._id }).populate('lead');
    if (!original) return res.status(404).json({ status: 'error', message: 'Original email not found' });

    const outreachComposer = require('../utils/outreachComposer');
    const { body } = await outreachComposer.composeReply(original.lead, original);

    res.json({
      status: 'success',
      data: { body }
    });
  } catch (err) {
    console.error('Compose reply error:', err);
    res.status(err.status || 500).json({ status: 'error', message: err.message || 'Failed to compose reply' });
  }
};

// @desc Reply to a received email (keeps Gmail-side threading via In-Reply-To)
// @route POST /api/emails/:id/reply
// @access Private
exports.replyToEmail = async (req, res) => {
  try {
    if (!emailService.isConfigured()) {
      return res.status(503).json({
        status: 'error',
        message: 'Email is not configured. Add EMAIL_USER and EMAIL_PASS (Gmail App Password) to backend/.env'
      });
    }

    const userId = req.user._id;
    const { body } = req.body;
    if (!body) return res.status(400).json({ status: 'error', message: 'Reply body is required' });

    const original = await Email.findOne({ _id: req.params.id, user: userId }).populate('lead');
    if (!original) return res.status(404).json({ status: 'error', message: 'Original email not found' });

    const subject = /^re:/i.test(original.subject) ? original.subject : `Re: ${original.subject}`;
    const recipient = original.type === 'received' ? original.from : original.to;

    const info = await emailService.sendEmail({
      to: recipient,
      subject,
      body,
      userId,
      inReplyTo: original.gmailMessageId,
      references: original.gmailMessageId,
    });

    const email = await Email.create({
      user: userId,
      lead: original.lead._id,
      type: 'sent',
      subject,
      body,
      from: process.env.EMAIL_USER,
      to: recipient,
      timestamp: new Date(),
      gmailMessageId: info.messageId,
      inReplyTo: original._id,
    });

    await Lead.findByIdAndUpdate(original.lead._id, {
      $push: {
        activityLog: {
          action: 'reply_sent',
          note: `Replied to ${recipient} — "${subject}"`,
          at: new Date(),
        },
      },
    });

    res.status(201).json({
      status: 'success',
      message: `Reply sent to ${recipient}`,
      data: { email }
    });
  } catch (err) {
    console.error('Reply to email error:', err);
    res.status(err.status || 500).json({ status: 'error', message: err.message || 'Failed to send reply' });
  }
};

// @desc Delete multiple emails at once (select-multiple or delete-all)
// @route DELETE /api/emails/bulk
// @access Private
exports.deleteEmails = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ status: 'error', message: 'ids array is required' });
    }

    const emails = await Email.find({ _id: { $in: ids }, user: req.user._id });
    if (emails.length === 0) {
      return res.status(404).json({ status: 'error', message: 'No matching emails found' });
    }

    await Email.deleteMany({ _id: { $in: emails.map(e => e._id) }, user: req.user._id });

    // Tombstone any Gmail messages so a later "Sync Inbox" doesn't re-import them
    const gmailIds = emails.filter(e => e.gmailMessageId).map(e => e.gmailMessageId);
    if (gmailIds.length > 0) {
      await DeletedMessage.bulkWrite(
        gmailIds.map(gmailMessageId => ({
          updateOne: {
            filter: { gmailMessageId },
            update: { $setOnInsert: { user: req.user._id, gmailMessageId } },
            upsert: true
          }
        }))
      );
    }

    res.status(200).json({
      status: 'success',
      message: `${emails.length} email${emails.length > 1 ? 's' : ''} deleted`,
      data: { deletedCount: emails.length }
    });
  } catch (err) {
    console.error('Bulk delete emails error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to delete emails' });
  }
};

// @desc Delete an email
// @route DELETE /api/emails/:id
// @access Private
exports.deleteEmail = async (req, res) => {
  try {
    const email = await Email.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    });
    if (!email) {
      return res.status(404).json({ status: 'error', message: 'Email not found' });
    }

    // Tombstone the Gmail message so a later "Sync Inbox" doesn't re-import it —
    // the message still physically exists in the mailbox, only our copy is gone.
    if (email.gmailMessageId) {
      await DeletedMessage.updateOne(
        { gmailMessageId: email.gmailMessageId },
        { $setOnInsert: { user: req.user._id, gmailMessageId: email.gmailMessageId } },
        { upsert: true }
      );
    }

    res.status(200).json({
      status: 'success',
      message: 'Email deleted'
    });
  } catch (err) {
    console.error('Delete email error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to delete email' });
  }
};
