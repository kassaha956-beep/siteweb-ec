const express = require('express');
const router = express.Router();
const blacklistController = require('../controllers/blacklistController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/', requireAdminAuth, blacklistController.getBlacklist);
router.post('/', requireAdminAuth, blacklistController.addToBlacklist);
router.delete('/:id', requireAdminAuth, blacklistController.removeFromBlacklist);

module.exports = router;
