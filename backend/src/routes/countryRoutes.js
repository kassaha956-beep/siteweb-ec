const express = require('express');
const router = express.Router();
const countryController = require('../controllers/countryController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/', countryController.getCountries);
router.post('/', requireAdminAuth, countryController.createCountry);
router.put('/:id', requireAdminAuth, countryController.updateCountry);
router.delete('/:id', requireAdminAuth, countryController.deleteCountry);

module.exports = router;
