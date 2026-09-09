/**
 * Dashboard routes.
 * @module modules/dashboard/dashboard.routes
 */

import { Router } from 'express';
import asyncHandler from '../../middlewares/asyncHandler.js';
import requireAuth from '../../middlewares/requireAuth.js';
import * as controller from './dashboard.controller.js';

const router = Router();

router.get('/:formId/dashboard', requireAuth, asyncHandler(controller.getDashboard));

export default router;
