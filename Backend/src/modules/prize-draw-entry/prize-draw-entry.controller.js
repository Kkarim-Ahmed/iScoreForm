/**
 * Prize Draw Entry controller — HTTP layer only.
 * @module modules/prize-draw-entry/prize-draw-entry.controller
 */

import { sendPaginated, sendSuccess } from '../../utils/responseHelper.js';
import * as entryService from './prize-draw-entry.service.js';

/**
 * POST /api/prize-draws/:id/entries
 */
export async function create(req, res) {
  const entry = await entryService.submitEntry(req.params.id, req.body, req.files || []);
  sendSuccess(res, entry, 'Entry submitted', 201);
}

/**
 * GET /api/prize-draws/:id/entries/check?employeeId=...
 */
export async function checkDuplicate(req, res) {
  const result = await entryService.checkDuplicate(req.params.id, req.query.employeeId);
  sendSuccess(res, result);
}

/**
 * POST /api/prize-draws/:id/entries/manual
 */
export async function createManual(req, res) {
  const entry = await entryService.addManualEntry(req.params.id, req.body);
  sendSuccess(res, entry, 'Entry added to prize draw', 201);
}

/**
 * DELETE /api/prize-draws/:id/entries/:entryId
 */
export async function remove(req, res) {
  const entry = await entryService.deleteEntry(req.params.id, req.params.entryId);
  sendSuccess(res, entry, 'Entry removed from prize draw');
}

/**
 * POST /api/prize-draws/:id/entries/upload-excel
 */
export async function uploadExcel(req, res) {
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({ success: false, message: 'Please upload an Excel file (.xlsx or .xls)', errors: [] });
  }
  const result = await entryService.importEntriesFromExcel(req.params.id, req.file.buffer);
  sendSuccess(res, result, `Successfully imported ${result.addedCount} participants from Excel`, 201);
}

/**
 * GET /api/prize-draws/:id/entries/template
 */
export async function downloadTemplate(_req, res) {
  const { buffer, filename } = await entryService.generateSampleExcelTemplate();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}



/**
 * GET /api/prize-draws/:id/entries
 */
export async function list(req, res) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

  const { search } = req.query;

  const result = await entryService.listEntries(req.params.id, { page, limit, search });
  sendPaginated(res, result.items, result.total, result.page, result.limit);
}

/**
 * PATCH /api/prize-draws/:id/entries/:entryId/toggle-block
 */
export async function toggleBlock(req, res) {
  const entry = await entryService.toggleBlockEntry(
    req.params.id,
    req.params.entryId,
    req.body?.isBlocked,
  );
  sendSuccess(res, entry, entry.isBlocked ? 'Participant excluded from winning' : 'Participant can now win');
}

/**
 * PATCH /api/prize-draws/:id/entries/batch-block
 */
export async function batchBlock(req, res) {
  const { entryIds, isBlocked } = req.body || {};
  const result = await entryService.batchSetBlockStatus(req.params.id, entryIds || [], isBlocked);
  sendSuccess(res, result, 'Participants updated');
}

/**
 * POST /api/prize-draws/:id/entries/bulk-paste
 * Bulk-add names from pasted text (one name per line).
 */
export async function bulkPaste(req, res) {
  const result = await entryService.bulkPasteEntries(req.params.id, req.body.names);
  sendSuccess(res, result, `Successfully added ${result.addedCount} participant(s)`, 201);
}


