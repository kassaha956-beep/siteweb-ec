const express = require('express');
const router = express.Router();
const expenseController = require('../controllers/expenseController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.get('/', requireAdminAuth, expenseController.getExpenses);
router.post('/', requireAdminAuth, expenseController.createExpense);
router.delete('/:id', requireAdminAuth, expenseController.deleteExpense);

module.exports = router;
