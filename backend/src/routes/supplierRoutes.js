const express = require('express');
const router = express.Router();
const supplierController = require('../controllers/supplierController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/', requireAdminAuth, supplierController.getSuppliers);
router.post('/', requireAdminAuth, supplierController.createSupplier);
router.put('/:id', requireAdminAuth, supplierController.updateSupplier);
router.delete('/:id', requireAdminAuth, supplierController.deleteSupplier);

module.exports = router;
