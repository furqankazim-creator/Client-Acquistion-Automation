const mongoose = require('mongoose');

// One professional email structure per user — applied to every outgoing
// email regardless of how the body was produced (auto-send after scraping,
// AI-generated, or typed manually). Saved once, reused until changed.
const EmailTemplateSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  companyName: { type: String, default: '', trim: true },
  senderName: { type: String, default: '', trim: true },
  senderTitle: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  website: { type: String, default: '', trim: true },
  signOff: { type: String, default: 'Best regards', trim: true },
  footerNote: { type: String, default: '', trim: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('EmailTemplate', EmailTemplateSchema);
