const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/', requireAdminAuth, notificationController.getNotifications);
router.get('/stream', requireAdminAuth, notificationController.streamNotifications);
router.put('/read-all', requireAdminAuth, notificationController.markAllAsRead);
router.put('/:id/read', requireAdminAuth, notificationController.markAsRead);

module.exports = router;
