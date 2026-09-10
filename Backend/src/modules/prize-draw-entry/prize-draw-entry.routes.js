/**
 * Prize Draw Entry routes.
 * Mounted at /api/prize-draws/:id/entries
 * @module modules/prize-draw-entry/prize-draw-entry.routes
 */

import { Router } from 'express';
import asyncHandler from '../../middlewares/asyncHandler.js';
import requireAuth from '../../middlewares/requireAuth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { uploadExcel, uploadResponseFiles } from '../../middlewares/upload.js';
import * as controller from './prize-draw-entry.controller.js';
import { createEntrySchema, createManualEntrySchema, bulkPasteSchema } from './prize-draw-entry.validation.js';

const router = Router({ mergeParams: true });

// Public: an entrant submitting their entry, and checking whether they
// already have. Everything else here is for the draw's owner.
// Questionnaire-gated draws submit the entry and the answers together, which
// may include file uploads — so entries arrive as multipart/form-data.
router.post(
  '/',
  uploadResponseFiles.any(),
  validateRequest(createEntrySchema),
  asyncHandler(controller.create),
);
router.get('/check', asyncHandler(controller.checkDuplicate));

// Manual entry by an administrator (name by name)
router.post(
  '/manual',
  requireAuth,
  validateRequest(createManualEntrySchema),
  asyncHandler(controller.createManual),
);

// Bulk paste names (one name per line)
router.post(
  '/bulk-paste',
  requireAuth,
  validateRequest(bulkPasteSchema),
  asyncHandler(controller.bulkPaste),
);

// Bulk participant upload from Excel spreadsheet (.xlsx / .xls)
router.post(
  '/upload-excel',
  requireAuth,
  uploadExcel.single('file'),
  asyncHandler(controller.uploadExcel),
);

// Download sample Excel template for bulk participants
router.get('/template', requireAuth, asyncHandler(controller.downloadTemplate));

router.get('/', requireAuth, asyncHandler(controller.list));
router.patch('/batch-block', requireAuth, asyncHandler(controller.batchBlock));
router.post('/batch-block', requireAuth, asyncHandler(controller.batchBlock));
router.patch('/:entryId/toggle-block', requireAuth, asyncHandler(controller.toggleBlock));
router.post('/:entryId/toggle-block', requireAuth, asyncHandler(controller.toggleBlock));
router.delete('/:entryId', requireAuth, asyncHandler(controller.remove));

export default router;
