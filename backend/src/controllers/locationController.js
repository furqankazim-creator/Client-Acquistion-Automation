const { COUNTRIES_CITIES, COUNTRY_LIST } = require('../data/countriesCities');

// @desc    Get all countries
// @route   GET /api/locations/countries
// @access  Public
exports.getCountries = (req, res) => {
  try {
    res.status(200).json({
      status: 'success',
      data: {
        countries: COUNTRY_LIST
      }
    });
  } catch (error) {
    console.error('Get countries error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to get countries'
    });
  }
};

// @desc    Get cities for a specific country
// @route   GET /api/locations/cities/:country
// @access  Public
exports.getCitiesByCountry = (req, res) => {
  try {
    const country = req.params.country;
    const cities = COUNTRIES_CITIES[country] || [];
    // Sort cities alphabetically A-Z
    const sortedCities = [...cities].sort((a, b) => a.localeCompare(b, 'en'));

    res.status(200).json({
      status: 'success',
      data: {
        country,
        cities: sortedCities
      }
    });
  } catch (error) {
    console.error('Get cities error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to get cities'
    });
  }
};
