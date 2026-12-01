const express = require('express');
const router = express.Router();
const purchaseController = require('../controllers/purchaseController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/', requireAdminAuth, purchaseController.getPurchases);
router.get('/:id', requireAdminAuth, purchaseController.getPurchase);
router.post('/', requireAdminAuth, purchaseController.createPurchase);
router.put('/:id/payment', requireAdminAuth, purchaseController.updatePurchasePayment);
router.delete('/:id', requireAdminAuth, purchaseController.deletePurchase);

module.exports = router;
