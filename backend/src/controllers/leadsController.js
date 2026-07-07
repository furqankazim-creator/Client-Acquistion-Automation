
const Lead = require('../models/Lead');
const Audit = require('../models/Audit');
const Email = require('../models/Email');
const emailService = require('../utils/emailService');
const notificationService = require('../utils/notificationService');

// @desc    Get all active leads (isInLeads: true)
// @route   GET /api/leads
// @access  Private
exports.getLeads = async (req, res) => {
  try {
    console.log("Fetching leads for user:", req.user._id);
    const leads = await Lead.find({ user: req.user._id, isInLeads: true }).sort({ createdAt: -1 });
    console.log("Found leads:", leads.length);
    
    // For each lead, check if audit exists and update lead score if needed
    const leadsWithAuditStatus = await Promise.all(
      leads.map(async (lead, index) => {
        const leadObj = lead.toObject();
        console.log(`Lead ${index + 1}:`, { name: lead.name, score: lead.score, status: lead.status });
        const audit = await Audit.findOne({ user: req.user._id, lead: lead._id });
        console.log(`  Audit exists for lead ${index + 1}:`, !!audit);
        leadObj.hasAudit = !!audit;
        
        // If audit exists, update lead score regardless
        if (audit) {
          const overallScore = Math.round(
            (audit.speed + audit.seo + audit.mobile + audit.security) / 4
          );
          const status = overallScore >= 80 ? 'Hot' : overallScore >= 60 ? 'Warm' : 'Cold';
          console.log(`  Updating lead ${index + 1}:`, { score: overallScore, status });
          await Lead.findByIdAndUpdate(lead._id, { score: overallScore, status });
          leadObj.score = overallScore;
          leadObj.status = status;
        }
        
        return leadObj;
      })
    );
    
    console.log("Returning leads with audit status:", leadsWithAuditStatus);
    res.status(200).json({
      status: 'success',
      results: leadsWithAuditStatus.length,
      data: { leads: leadsWithAuditStatus }
    });
  } catch (error) {
    console.error('Get leads error:', error);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
};

// @desc    Get all scraped leads (isInLeads: false)
// @route   GET /api/leads/scraped
// @access  Private
exports.getScrapedLeads = async (req, res) => {
  try {
    console.log("Fetching scraped leads for user:", req.user._id);
    const leads = await Lead.find({ user: req.user._id, isInLeads: false }).sort({ createdAt: -1 });
    console.log("Found scraped leads:", leads.length);
    
    // For each lead, check if audit exists and update lead score if needed
    const leadsWithAuditStatus = await Promise.all(
      leads.map(async (lead, index) => {
        const leadObj = lead.toObject();
        console.log(`Scraped lead ${index + 1}:`, { name: lead.name, score: lead.score, status: lead.status });
        const audit = await Audit.findOne({ user: req.user._id, lead: lead._id });
        console.log(`  Audit exists for scraped lead ${index + 1}:`, !!audit);
        leadObj.hasAudit = !!audit;
        
        // If audit exists, update lead score regardless
        if (audit) {
          const overallScore = Math.round(
            (audit.speed + audit.seo + audit.mobile + audit.security) / 4
          );
          const status = overallScore >= 80 ? 'Hot' : overallScore >= 60 ? 'Warm' : 'Cold';
          console.log(`  Updating scraped lead ${index + 1}:`, { score: overallScore, status });
          await Lead.findByIdAndUpdate(lead._id, { score: overallScore, status });
          leadObj.score = overallScore;
          leadObj.status = status;
        }
        
        return leadObj;
      })
    );
    
    console.log("Returning scraped leads with audit status:", leadsWithAuditStatus);
    res.status(200).json({
      status: 'success',
      results: leadsWithAuditStatus.length,
      data: { leads: leadsWithAuditStatus }
    });
  } catch (error) {
    console.error('Get scraped leads error:', error);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
};

// @desc    Move lead(s) to active leads (set isInLeads: true)
// @route   POST /api/leads/move
// @access  Private
exports.moveToLeads = async (req, res) => {
  try {
    const { leadIds } = req.body; // Array of lead IDs
    if (!leadIds || leadIds.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Please provide lead IDs' });
    }

    const updatedLeads = await Lead.updateMany(
      { _id: { $in: leadIds }, user: req.user._id },
      { isInLeads: true },
      { new: true }
    );

    if (updatedLeads.modifiedCount > 0) {
      const movedLeads = await Lead.find({ _id: { $in: leadIds }, user: req.user._id }).select('name');
      const message = movedLeads.length === 1
        ? `New lead added: ${movedLeads[0].name}`
        : `${updatedLeads.modifiedCount} new leads added to your pipeline`;
      await notificationService.notify(req.user._id, 'new_lead', message, { leadIds });
    }

    res.status(200).json({
      status: 'success',
      message: `Moved ${updatedLeads.modifiedCount} lead(s) to Leads`,
      data: { modifiedCount: updatedLeads.modifiedCount }
    });
  } catch (error) {
    console.error('Move leads error:', error);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
};

// @desc    Create new lead
// @route   POST /api/leads
// @access  Private
exports.createLead = async (req, res) => {
  try {
    const newLead = await Lead.create({
      ...req.body,
      user: req.user._id
    });
    res.status(201).json({
      status: 'success',
      data: { lead: newLead }
    });
  } catch (error) {
    console.error('Create lead error:', error);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
};

// @desc    Update lead
// @route   PUT /api/leads/:id
// @access  Private
exports.updateLead = async (req, res) => {
  try {
    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      {
        new: true,
        runValidators: true
      }
    );
    if (!lead) {
      return res.status(404).json({ status: 'fail', message: 'Lead not found' });
    }
    res.status(200).json({
      status: 'success',
      data: { lead }
    });
  } catch (error) {
    console.error('Update lead error:', error);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
};

// @desc    Delete lead
// @route   DELETE /api/leads/:id
// @access  Private
exports.deleteLead = async (req, res) => {
  try {
    const lead = await Lead.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!lead) {
      return res.status(404).json({ status: 'fail', message: 'Lead not found' });
    }
    res.status(204).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    console.error('Delete lead error:', error);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
};

// @desc    Delete multiple leads at once (select-multiple or delete-all)
// @route   DELETE /api/leads/bulk
// @access  Private
exports.deleteLeads = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ status: 'error', message: 'ids array is required' });
    }

    const result = await Lead.deleteMany({ _id: { $in: ids }, user: req.user._id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ status: 'error', message: 'No matching leads found' });
    }

    res.status(200).json({
      status: 'success',
      message: `${result.deletedCount} lead${result.deletedCount > 1 ? 's' : ''} deleted`,
      data: { deletedCount: result.deletedCount }
    });
  } catch (error) {
    console.error('Bulk delete leads error:', error);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
};

// @desc    Generate AI outreach email for a lead
// @route   POST /api/leads/:id/compose-email
// @access  Private
exports.composeEmail = async (req, res) => {
  try {
    const lead = await Lead.findOne({ _id: req.params.id, user: req.user._id });
    if (!lead) return res.status(404).json({ status: 'fail', message: 'Lead not found' });

    const outreachComposer = require('../utils/outreachComposer');
    const { stage = 'First touch — cold, never contacted' } = req.body;
    const { subject, body } = await outreachComposer.composeInitial(lead, stage);

    res.json({
      status: 'success',
      data: {
        to:      lead.email || '',
        subject,
        body,
        leadName: lead.name,
      }
    });
  } catch (err) {
    console.error('Compose email error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to compose email' });
  }
};

// @desc    Send an outreach email to a lead (via Gmail SMTP)
// @route   POST /api/leads/:id/send-email
// @access  Private
exports.sendEmail = async (req, res) => {
  try {
    if (!emailService.isConfigured()) {
      return res.status(503).json({
        status: 'error',
        message: 'Email is not configured. Add EMAIL_USER and EMAIL_PASS (Gmail App Password) to backend/.env'
      });
    }

    const lead = await Lead.findOne({ _id: req.params.id, user: req.user._id });
    if (!lead) return res.status(404).json({ status: 'fail', message: 'Lead not found' });

    const { subject, body, to, isFollowUp = false } = req.body;
    const recipient = to || lead.email;

    if (!recipient) return res.status(400).json({ status: 'error', message: 'Lead has no email address' });
    if (!subject || !body) return res.status(400).json({ status: 'error', message: 'Subject and body are required' });

    // Attach the lead's website audit report (if one exists) to the email
    const outreachComposer = require('../utils/outreachComposer');
    const audit = await Audit.findOne({ user: req.user._id, lead: lead._id });
    const extraHtml = outreachComposer.buildAuditReportHtml(audit);

    // Send it
    const info = await emailService.sendEmail({ to: recipient, subject, body, extraHtml, userId: req.user._id });

    // Save email to our database (gmailMessageId lets IMAP match the client's reply back to this thread)
    await Email.create({
      user: req.user._id,
      lead: lead._id,
      type: 'sent',
      subject,
      body,
      from: process.env.EMAIL_USER || req.user.email || 'you@example.com',
      to: recipient,
      timestamp: new Date(),
      gmailMessageId: info.messageId
    });

    // Update lead tracking
    const now = new Date();
    if (isFollowUp) {
      lead.emailStatus = 'followed_up';
      lead.followUpSent = true;
      lead.followUpSentAt = now;
    } else {
      lead.emailStatus = 'sent';
      lead.initialEmailSentAt = now;
      // Move to "Contacted" once first email goes out (don't downgrade later stages)
      if (lead.pipelineStage === 'New Lead') lead.pipelineStage = 'Contacted';
    }
    lead.lastEmailSubject = subject;
    lead.activityLog.push({
      action: isFollowUp ? 'follow_up_sent' : 'email_sent',
      note: `Email sent to ${recipient} — "${subject}"`,
      by: 'user',
      at: now,
    });
    await lead.save();

    res.json({
      status: 'success',
      message: `Email sent to ${recipient}`,
      data: { lead }
    });
  } catch (err) {
    console.error('Send email error:', err);
    res.status(err.status || 500).json({ status: 'error', message: err.message || 'Failed to send email' });
  }
};

// @desc    Add activity log entry to a lead
// @route   POST /api/leads/:id/activity
// @access  Private
exports.addActivity = async (req, res) => {
  try {
    const { action, note } = req.body;
    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $push: { activityLog: { action, note, by: 'user', at: new Date() } } },
      { new: true }
    );
    if (!lead) return res.status(404).json({ status: 'fail', message: 'Lead not found' });
    res.json({ status: 'success', data: { lead } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Failed to add activity' });
  }
};
