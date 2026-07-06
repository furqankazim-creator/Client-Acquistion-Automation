const express = require('express');
const router = express.Router();
const { getCountries, getCitiesByCountry } = require('../controllers/locationController');

// Routes
router.get('/countries', getCountries);
router.get('/cities/:country', getCitiesByCountry);

module.exports = router;
