
const express = require('express');
const router = express.Router();
const {
  getEmails,
  getEmailsForLead,
  saveSentEmail,
  saveReceivedEmail,
  syncInbox,
  replyToEmail,
  composeReply,
  deleteEmail,
  deleteEmails
} = require('../controllers/emailController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/', getEmails);
router.get('/lead/:leadId', getEmailsForLead);
router.post('/', saveSentEmail);
router.post('/received', saveReceivedEmail);
router.post('/sync-inbox', syncInbox);
router.post('/:id/reply', replyToEmail);
router.post('/:id/compose-reply', composeReply);
router.delete('/bulk', deleteEmails);
router.delete('/:id', deleteEmail);

module.exports = router;
