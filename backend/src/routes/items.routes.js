import express from 'express';

import {
    getItems,
    getItemSummary,
    getItemCategories,
    createItem,
    updateItem,
    updateItemStatus,
} from '../controllers/items.controller.js';

import { authenticateToken, authorizeRoles } from '../middlewares/auth.middleware.js';
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();

// Semua endpoint inventaris wajib login.
router.use(authenticateToken);
router.use(recordActivity);

// Ringkasan dan kategori
router.get('/summary', getItemSummary);
router.get('/categories', getItemCategories);

// Data barang
router.get('/', getItems);
router.post('/', authorizeRoles('admin'), createItem);
router.put('/:id', authorizeRoles('admin'), updateItem);
router.patch('/:id/status', authorizeRoles('admin'), updateItemStatus);

export default router;
