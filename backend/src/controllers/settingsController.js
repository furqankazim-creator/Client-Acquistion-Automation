const emailTemplateService = require('../utils/emailTemplateService');

// @desc    Get the user's saved email template/signature structure
// @route   GET /api/settings/email-template
// @access  Private
exports.getEmailTemplate = async (req, res) => {
  try {
    const template = await emailTemplateService.getTemplate(req.user._id);
    res.status(200).json({ status: 'success', data: { template } });
  } catch (err) {
    console.error('Get email template error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to load email template' });
  }
};

// @desc    Save the user's email template/signature structure — persists
//          until they change it again, and applies to every email the app
//          sends (auto-send after scraping, AI-generated, manual).
// @route   PUT /api/settings/email-template
// @access  Private
exports.updateEmailTemplate = async (req, res) => {
  try {
    const template = await emailTemplateService.saveTemplate(req.user._id, req.body);
    res.status(200).json({ status: 'success', message: 'Email template saved', data: { template } });
  } catch (err) {
    console.error('Update email template error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to save email template' });
  }
};
