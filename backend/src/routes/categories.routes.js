import express from 'express';
import { createCategory, deleteCategory, getCategories, updateCategory } from '../controllers/categories.controller.js';
import { authenticateToken, authorizeRoles } from '../middlewares/auth.middleware.js';
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();
router.use(authenticateToken);
router.use(recordActivity);
router.get('/', getCategories);
router.post('/', authorizeRoles('admin'), createCategory);
router.put('/:id', authorizeRoles('admin'), updateCategory);
router.delete('/:id', authorizeRoles('admin'), deleteCategory);

export default router;
