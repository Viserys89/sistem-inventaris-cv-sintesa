import express from 'express';
import { createSupplier, getSuppliers } from '../controllers/masterData.controller.js';
import { authenticateToken, authorizeRoles } from '../middlewares/auth.middleware.js';
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();
router.use(authenticateToken);
router.use(recordActivity);
router.get('/', getSuppliers);
router.post('/', authorizeRoles('admin'), createSupplier);

export default router;
