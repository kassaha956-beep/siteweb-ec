const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { requireAdminAuth } = require('../middleware/authMiddleware');
const {
  orderBurstLimiter,
  orderDailyLimiter,
  publicActionLimiter,
  checkoutBotGuard,
} = require('../middleware/securityMiddleware');

// Customer public routes (protected against DDoS, bots, and fake orders)
router.post('/', orderBurstLimiter, orderDailyLimiter, checkoutBotGuard, orderController.createOrder);
router.get('/track', publicActionLimiter, orderController.trackOrder);

// Admin protected routes
router.get('/admin/all', requireAdminAuth, orderController.getAdminOrders);
router.get('/admin/:id', requireAdminAuth, orderController.getAdminOrder);
router.put('/admin/:id/status', requireAdminAuth, orderController.updateOrderStatus);
router.put('/admin/:id/assign', requireAdminAuth, orderController.assignOrder);
router.put('/admin/:id/call', requireAdminAuth, orderController.updateCallStatus);

module.exports = router;
