
const mongoose = require('mongoose');

const EmailSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lead: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Lead',
    required: true
  },
  type: {
    type: String,
    enum: ['sent', 'received'],
    required: true
  },
  subject: {
    type: String,
    required: true
  },
  body: {
    type: String,
    required: true
  },
  from: {
    type: String,
    required: true
  },
  to: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  // For Gmail integration - store message ID to avoid duplicates
  gmailMessageId: {
    type: String,
    unique: true,
    sparse: true
  },
  // For threading - references another email
  inReplyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Email',
    default: null
  }
}, {
  timestamps: true
});

// Indexes
EmailSchema.index({ user: 1, lead: 1 });
EmailSchema.index({ user: 1, timestamp: -1 });

module.exports = mongoose.model('Email', EmailSchema);
