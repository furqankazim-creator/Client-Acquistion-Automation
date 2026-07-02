const express = require('express');
const { getClients, getClient } = require('../controllers/crmController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/clients',     protect, getClients);
router.get('/clients/:id', protect, getClient);

module.exports = router;
