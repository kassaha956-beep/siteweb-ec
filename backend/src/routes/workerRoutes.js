const express = require('express');
const router = express.Router();
const workerController = require('../controllers/workerController');
const { requireAdminAuth } = require('../middleware/authMiddleware');

router.use(requireAdminAuth);

router.get('/meta', workerController.getWorkerMeta);
router.get('/activity', workerController.getActivityLogs);
router.get('/', workerController.getWorkers);
router.post('/', workerController.createWorker);
router.put('/:id', workerController.updateWorker);
router.delete('/:id', workerController.deleteWorker);

module.exports = router;
