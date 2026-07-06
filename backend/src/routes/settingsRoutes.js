
const express = require('express');
const router = express.Router();
const { getEmailTemplate, updateEmailTemplate } = require('../controllers/settingsController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/email-template', getEmailTemplate);
router.put('/email-template', updateEmailTemplate);

module.exports = router;
