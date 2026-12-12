import express from 'express';
import { createStockOpname } from '../controllers/stockOpnames.controller.js';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();
router.use(authenticateToken);
router.use(recordActivity);
router.post('/', createStockOpname);

export default router;
