import express from 'express';
import { createUser, getUsers, resetUserPassword, updateUser } from '../controllers/users.controller.js';
import { authenticateToken, authorizeRoles } from '../middlewares/auth.middleware.js';
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();

router.use(authenticateToken, authorizeRoles('admin'), recordActivity);
router.get('/', getUsers);
router.post('/', createUser);
router.patch('/:id', updateUser);
router.post('/:id/reset-password', resetUserPassword);

export default router;
