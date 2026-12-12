import express from 'express';
import { getReport } from '../controllers/reports.controller.js';
import { authenticateToken } from '../middlewares/auth.middleware.js';

const router = express.Router();
router.use(authenticateToken);
router.get('/:type', getReport);

export default router;
