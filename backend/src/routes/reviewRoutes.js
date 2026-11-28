const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

// Public routes
router.get('/product/:productId', reviewController.getProductReviews);
router.post('/product/:productId', reviewController.submitProductReview);

// Admin routes
router.get('/admin/all', requireAdminAuth, reviewController.getAdminReviews);
router.put('/admin/:id/approval', requireAdminAuth, reviewController.toggleReviewApproval);
router.delete('/admin/:id', requireAdminAuth, reviewController.deleteReview);

module.exports = router;
