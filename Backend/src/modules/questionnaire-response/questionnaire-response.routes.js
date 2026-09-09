/**
 * Questionnaire Response routes.
 * Mounted at /api/questionnaires/:id/responses
 * @module modules/questionnaire-response/questionnaire-response.routes
 */

import { Router } from 'express';
import asyncHandler from '../../middlewares/asyncHandler.js';
import requireAuth from '../../middlewares/requireAuth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { uploadResponseFiles } from '../../middlewares/upload.js';
import * as controller from './questionnaire-response.controller.js';
import { createResponseSchema } from './questionnaire-response.validation.js';

const router = Router({ mergeParams: true });

// Public: a respondent submitting the form, and checking whether they
// already have. Everything else here is for the form's owner.
// Responses might contain multiple file fields, so we accept any files.
// Multer puts them in req.files
router.post(
  '/',
  uploadResponseFiles.any(),
  validateRequest(createResponseSchema),
  asyncHandler(controller.create)
);
router.get('/check', asyncHandler(controller.checkDuplicate));

router.get('/', requireAuth, asyncHandler(controller.list));
router.get('/export', requireAuth, asyncHandler(controller.exportResponses));
router.get('/files/download-all', requireAuth, asyncHandler(controller.downloadAllFiles));
router.get('/:responseId/files/:fileId/download', requireAuth, asyncHandler(controller.downloadFile));

export default router;
