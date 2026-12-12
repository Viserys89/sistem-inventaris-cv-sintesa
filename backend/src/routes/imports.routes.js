import express from 'express';
import { importOpeningBalance } from '../controllers/imports.controller.js';
import { authenticateToken, authorizeRoles } from '../middlewares/auth.middleware.js';
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();
router.use(authenticateToken, authorizeRoles('admin'));
router.use(recordActivity);
router.post('/opening-balance', importOpeningBalance);

export default router;
