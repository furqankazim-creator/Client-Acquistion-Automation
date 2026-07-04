
const mongoose = require('mongoose');

const LeadSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: [true, 'Please add a business name']
  },
  type: {
    type: String,
    required: [true, 'Please add a business type']
  },
  keyword: {
    type: String,
    default: 'Other'
  },
  site: {
    type: String,
    required: [true, 'Please add a website']
  },
  score: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['Hot', 'Warm', 'Cold'],
    default: 'Warm'
  },
  location: {
    type: String,
    required: [true, 'Please add a location']
  },
  phone: {
    type: String
  },
  email: {
    type: String,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  revenue: {
    type: String
  },
  employees: {
    type: String
  },
  response: {
    type: String
  },
  meetingBooked: {
    type: Boolean,
    default: false
  },
  followUpSent: {
    type: Boolean,
    default: false
  },
  country: {
    type: String,
    default: 'Unknown'
  },
  city: {
    type: String,
    default: 'Unknown'
  },
  scrapeDate: {
    type: String
  },
  scrapeTime: {
    type: String
  },
  batchNumber: {
    type: Number,
    default: 1
  },
  // ── Email outreach tracking ──────────────────────────────────────────
  // True only when a genuine email was scraped (not an invented info@... guess).
  // Auto-send only targets leads where this is true, to protect sender reputation.
  emailIsReal: {
    type: Boolean,
    default: false
  },
  emailStatus: {
    type: String,
    enum: ['not_sent', 'sent', 'followed_up', 'replied'],
    default: 'not_sent'
  },
  lastEmailSubject: {
    type: String
  },
  initialEmailSentAt: {
    type: Date
  },
  followUpSentAt: {
    type: Date
  },
  rating: {
    type: Number
  },
  reviews: {
    type: Number
  },
  isInLeads: {
    type: Boolean,
    default: false
  },
  pipelineStage: {
    type: String,
    enum: ['New Lead', 'Contacted', 'Meeting Booked', 'Discovery', 'Proposal Sent', 'Negotiation', 'Closed Won', 'Closed Lost'],
    default: 'New Lead'
  },
  nextAction: {
    type: String,
    default: ''
  },
  lossReason: {
    type: String,
    default: ''
  },
  activityLog: [{
    action: { type: String },
    note:   { type: String },
    by:     { type: String, default: 'user' },
    at:     { type: Date,   default: Date.now }
  }]
}, {
  timestamps: true
});

// Prevent duplicate leads for same user by site only (name can be duplicated for different locations)
LeadSchema.index({ user: 1, site: 1 }, { unique: true, partialFilterExpression: { site: { $ne: 'N/A' } } });

module.exports = mongoose.model('Lead', LeadSchema);
