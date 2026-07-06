
const express = require('express');
const router = express.Router();
const {
  getEmails,
  getEmailsForLead,
  saveSentEmail,
  saveReceivedEmail,
  deleteEmail
} = require('../controllers/emailController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/', getEmails);
router.get('/lead/:leadId', getEmailsForLead);
router.post('/', saveSentEmail);
router.post('/received', saveReceivedEmail);
router.delete('/:id', deleteEmail);

module.exports = router;
