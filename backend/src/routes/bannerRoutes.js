const express = require('express');
const router = express.Router();
const bannerController = require('../controllers/bannerController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/', bannerController.getBanners);
router.post('/', requireAdminAuth, bannerController.createBanner);
router.put('/:id', requireAdminAuth, bannerController.updateBanner);
router.delete('/:id', requireAdminAuth, bannerController.deleteBanner);

module.exports = router;
