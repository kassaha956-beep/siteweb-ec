const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAdminAuth } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/securityMiddleware');

router.post('/login', authLimiter, authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAdminAuth, authController.getMe);
router.put('/profile', requireAdminAuth, authController.updateProfile);
router.get('/admins', requireAdminAuth, authController.listAdmins);
router.post('/admins', requireAdminAuth, authController.createAdminAccount);
router.put('/admins/:id', requireAdminAuth, authController.updateAdminAccount);
router.delete('/admins/:id', requireAdminAuth, authController.deleteAdminAccount);

module.exports = router;
