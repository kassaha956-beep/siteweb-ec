const express = require('express');
const router = express.Router();
const seoController = require('../controllers/seoController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/settings', seoController.getSeoSettings);
router.put('/settings', requireAdminAuth, seoController.updateSeoSettings);
router.get('/audit', requireAdminAuth, seoController.getSeoAudit);

module.exports = router;
