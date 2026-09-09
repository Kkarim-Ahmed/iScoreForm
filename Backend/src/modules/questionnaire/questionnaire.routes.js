/**
 * Questionnaire routes.
 * @module modules/questionnaire/questionnaire.routes
 */

import { Router } from 'express';
import asyncHandler from '../../middlewares/asyncHandler.js';
import requireAuth from '../../middlewares/requireAuth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { uploadBanner, uploadBackground } from '../../middlewares/upload.js';
import * as controller from './questionnaire.controller.js';
import {
  createQuestionnaireSchema,
  updateQuestionnaireSchema,
} from './questionnaire.validation.js';

const router = Router();

router.post('/', requireAuth, validateRequest(createQuestionnaireSchema), asyncHandler(controller.create));
router.get('/', requireAuth, asyncHandler(controller.list));
// Public: this is how a respondent's form.html loads the form they were sent.
router.get('/:id', asyncHandler(controller.getById));
router.put('/:id', requireAuth, validateRequest(updateQuestionnaireSchema), asyncHandler(controller.update));
router.delete('/:id', requireAuth, asyncHandler(controller.remove));
router.post('/:id/restore', requireAuth, asyncHandler(controller.restore));

// Banner upload
router.post(
  '/:id/banner',
  requireAuth,
  uploadBanner.single('banner'),
  asyncHandler(controller.uploadBanner)
);

// Background upload & removal
router.post(
  '/:id/background',
  requireAuth,
  uploadBackground.single('background'),
  asyncHandler(controller.uploadBackground)
);
router.delete('/:id/background', requireAuth, asyncHandler(controller.deleteBackground));

export default router;
