/**
 * Auth routes.
 * @module modules/auth/auth.routes
 */

import { Router } from 'express';
import asyncHandler from '../../middlewares/asyncHandler.js';
import validateRequest from '../../middlewares/validateRequest.js';
import * as controller from './auth.controller.js';
import { loginSchema } from './auth.validation.js';

const router = Router();

router.post('/login', validateRequest(loginSchema), asyncHandler(controller.login));

export default router;
