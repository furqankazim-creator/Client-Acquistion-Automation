const express = require('express');
const {
  getLeads, createLead, updateLead, deleteLead,
  getScrapedLeads, moveToLeads, composeEmail, addActivity
} = require('../controllers/leadsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/')
  .get(protect, getLeads)
  .post(protect, createLead);

router.route('/scraped')
  .get(protect, getScrapedLeads);

router.route('/move')
  .post(protect, moveToLeads);

router.route('/:id')
  .put(protect, updateLead)
  .delete(protect, deleteLead);

router.route('/:id/compose-email')
  .post(protect, composeEmail);

router.route('/:id/activity')
  .post(protect, addActivity);

module.exports = router;
