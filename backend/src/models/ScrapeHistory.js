const mongoose = require('mongoose');

const ScrapeHistorySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  keyword: {
    type: String,
    required: true
  },
  location: {
    type: String,
    required: true
  },
  country: {
    type: String,
    required: true,
    default: 'Unknown'
  },
  city: {
    type: String,
    required: true,
    default: 'Unknown'
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  scrapeDate: {
    type: String
  },
  scrapeTime: {
    type: String
  },
  batchNumber: {
    type: Number,
    required: true,
    default: 1
  },
  leadCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('ScrapeHistory', ScrapeHistorySchema);
