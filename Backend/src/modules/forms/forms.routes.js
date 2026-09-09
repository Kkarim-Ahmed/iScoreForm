/**
 * Forms routes.
 * @module modules/forms/forms.routes
 */

import { Router } from 'express';
import asyncHandler from '../../middlewares/asyncHandler.js';
import requireAuth from '../../middlewares/requireAuth.js';
import * as controller from './forms.controller.js';

const router = Router();

router.get('/', requireAuth, asyncHandler(controller.list));
// Ahead of the dashboard module's '/:formId/dashboard', which is mounted
// on this same path and would otherwise swallow 'deleted' as an id.
router.get('/deleted', requireAuth, asyncHandler(controller.listDeleted));

export default router;
