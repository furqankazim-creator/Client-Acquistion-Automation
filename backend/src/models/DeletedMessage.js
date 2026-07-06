const mongoose = require('mongoose');

// Tombstone for emails the user deleted from the app. The Gmail message
// itself still physically exists in the inbox, so without this record a
// later "Sync Inbox" would just re-import it. Checked alongside Email's
// gmailMessageId de-dup so a deleted email never comes back.
const DeletedMessageSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  gmailMessageId: {
    type: String,
    required: true,
    unique: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('DeletedMessage', DeletedMessageSchema);
