import express from 'express';
import { createProject, deleteProject, getProjects, updateProject, updateProjectStatus } from '../controllers/masterData.controller.js';
import { authenticateToken, authorizeRoles } from '../middlewares/auth.middleware.js';
import { recordActivity } from '../middlewares/activityLog.middleware.js';

const router = express.Router();
router.use(authenticateToken);
router.use(recordActivity);
router.get('/', getProjects);
router.post('/', authorizeRoles('admin'), createProject);
router.put('/:id', authorizeRoles('admin'), updateProject);
router.patch('/:id/status', authorizeRoles('admin'), updateProjectStatus);
router.delete('/:id', authorizeRoles('admin'), deleteProject);

export default router;
