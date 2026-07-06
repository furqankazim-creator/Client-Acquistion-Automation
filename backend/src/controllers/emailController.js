
const Email = require('../models/Email');
const Lead = require('../models/Lead');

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
    res.status(200).json({
      status: 'success',
      message: 'Email deleted'
    });
  } catch (err) {
    console.error('Delete email error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to delete email' });
  }
};
