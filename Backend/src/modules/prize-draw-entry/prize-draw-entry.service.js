/**
 * Prize Draw Entry service — business logic layer.
 * @module modules/prize-draw-entry/prize-draw-entry.service
 */

import { Types } from 'mongoose';
import ExcelJS from 'exceljs';
import ApiError from '../../utils/ApiError.js';
import * as prizeDrawRepo from '../prize-draw/prize-draw.repository.js';
import * as responseRepo from '../questionnaire-response/questionnaire-response.repository.js';
import * as responseService from '../questionnaire-response/questionnaire-response.service.js';
import * as entryRepo from './prize-draw-entry.repository.js';


/** Shown whenever an employee tries to enter the same draw twice. */
const DUPLICATE_ENTRY_MESSAGE =
  'You have already entered this prize draw with this employee ID. Each employee can only enter once.';

/**
 * Reports whether an employee has already entered a prize draw.
 * Backs the pre-submit check on the public entry form.
 * @param {string} prizeDrawId
 * @param {string} [employeeId]
 * @returns {Promise<{ hasEntered: boolean }>}
 * @throws {ApiError} 404 if the draw does not exist.
 */
export async function checkDuplicate(prizeDrawId, employeeId) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);
  if (!draw) {
    throw ApiError.notFound('This prize draw could not be found. The link may be out of date.');
  }

  const trimmed = employeeId?.trim();
  if (!trimmed) return { hasEntered: false };

  const existing = await entryRepo.findByEmployeeId(prizeDrawId, trimmed);
  return { hasEntered: Boolean(existing) };
}

/**
 * Submits an entry into a prize draw.
 *
 * When the draw is questionnaire-gated, the entrant answers the linked
 * questionnaire on the same screen: those answers are saved as a normal
 * questionnaire response and the entry keeps a reference to it.
 *
 * @param {string} prizeDrawId
 * @param {object} data - { name, employeeId, email, phone, consent, responses }
 * @param {Array} [files] - Uploaded files from multer, for file-type questions.
 * @returns {Promise<object>}
 * @throws {ApiError} If draw not found, not active, outside date window, or duplicate employee.
 */
export async function submitEntry(prizeDrawId, data, files = []) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);

  if (!draw) {
    throw ApiError.notFound('This prize draw could not be found. The link may be out of date.');
  }

  if (draw.deletedAt) {
    throw ApiError.badRequest('This prize draw has been deleted and is no longer accepting entries.');
  }

  if (draw.status !== 'active') {
    throw ApiError.badRequest('This prize draw is closed and is no longer accepting entries.');
  }

  // Business rule: current date must be within the draw's date window
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (startOfDay < new Date(draw.startDate).setHours(0, 0, 0, 0)) {
    throw ApiError.badRequest(
      `This prize draw has not opened yet. Entries open on ${draw.startDate.toLocaleDateString('en-GB')}.`,
    );
  }

  if (startOfDay >= new Date(draw.endDate).setHours(0, 0, 0, 0)) {
    throw ApiError.badRequest(
      `This prize draw has ended. Entries closed on ${draw.endDate.toLocaleDateString('en-GB')}.`,
    );
  }

  // Business rule: consent must be true
  if (!data.consent) {
    throw ApiError.badRequest('Please accept the prize draw terms before entering.');
  }

  const { responses, ...entryData } = data;

  // Check for a duplicate up front so a gated entrant does not leave a stray
  // questionnaire response behind when they have already entered.
  const duplicate = await entryRepo.findByEmployeeId(prizeDrawId, entryData.employeeId);
  if (duplicate) {
    throw ApiError.conflict(DUPLICATE_ENTRY_MESSAGE);
  }

  // Questionnaire-gated draws: save the answers first, then link them.
  let questionnaireResponseId = null;
  if (draw.entryMethod === 'questionnaire') {
    if (!draw.questionnaireId) {
      throw ApiError.badRequest('This prize draw is not configured correctly. Please contact the organiser.');
    }
    if (!responses || responses.length === 0) {
      throw ApiError.badRequest('Please answer the questions below before entering the draw.');
    }

    // The entry collects one full name, but a response stores the two halves
    // separately and requires both — they also form the uploaded files' names.
    const [firstName, ...rest] = entryData.name.trim().split(/\s+/);
    const lastName = rest.join(' ') || '-';

    let response;
    try {
      response = await responseService.submitResponse(
        String(draw.questionnaireId),
        { employeeId: entryData.employeeId, firstName, lastName, responses },
        files,
      );
    } catch (error) {
      // The draw's own duplicate check passed, so a conflict here means this
      // employee answered the gating questionnaire through its own link.
      if (error.statusCode === 409) {
        throw ApiError.conflict(
          'You have already answered the questionnaire this prize draw is based on, ' +
            'so you cannot enter again with this employee ID.',
        );
      }
      throw error;
    }
    questionnaireResponseId = response._id;
  }

  try {
    return await entryRepo.create({ prizeDrawId, ...entryData, questionnaireResponseId });
  } catch (error) {
    // The entry failed after the answers were stored — drop the orphan so the
    // entrant can try again without a half-finished record in the way.
    if (questionnaireResponseId) {
      await responseRepo.deleteById(questionnaireResponseId).catch(() => {});
    }
    // Mongoose duplicate key error. Older deployments may still carry the
    // legacy unique index on email, so report whichever key actually clashed.
    if (error.code === 11000) {
      const clashedOnEmail = Object.keys(error.keyPattern || {}).includes('email');
      throw ApiError.conflict(
        clashedOnEmail
          ? 'This email address has already been entered into this prize draw. Each person can only enter once.'
          : DUPLICATE_ENTRY_MESSAGE,
      );
    }
    throw error;
  }
}

/**
 * Manually adds an entry to a prize draw by an administrator.
 *
 * @param {string} prizeDrawId
 * @param {object} data - { name, employeeId, email, phone }
 * @returns {Promise<object>}
 * @throws {ApiError} If draw not found, closed, or duplicate employee ID.
 */
export async function addManualEntry(prizeDrawId, data) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);

  if (!draw) {
    throw ApiError.notFound('Prize draw not found');
  }

  if (draw.status === 'closed') {
    throw ApiError.badRequest('Cannot add entries to a closed prize draw');
  }

  const name = (data.name || '').trim();
  if (!name) {
    throw ApiError.badRequest('Name is required');
  }

  let employeeId = (data.employeeId || '').trim();

  // If a custom employee ID was given, check for duplicate within this draw
  if (employeeId) {
    const duplicate = await entryRepo.findByEmployeeId(prizeDrawId, employeeId);
    if (duplicate) {
      throw ApiError.conflict('This employee ID has already been entered into this prize draw');
    }
  } else {
    // Generate a unique internal employee ID so the unique compound index does not clash
    employeeId = `__manual_${new Types.ObjectId()}`;
  }

  try {
    return await entryRepo.create({
      prizeDrawId,
      name,
      employeeId,
      email: (data.email || '').trim(),
      phone: (data.phone || '').trim(),
      consent: true,
      isManual: true,
      questionnaireResponseId: null,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw ApiError.conflict('This employee ID has already been entered into this prize draw');
    }
    throw error;
  }
}

/**
 * Deletes an entry from a prize draw.
 *
 * @param {string} prizeDrawId
 * @param {string} entryId
 * @returns {Promise<object>}
 * @throws {ApiError} If entry not found or has already won without draw reset.
 */
export async function deleteEntry(prizeDrawId, entryId) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);
  if (!draw) {
    throw ApiError.notFound('Prize draw not found');
  }

  const entry = await entryRepo.findById(entryId);
  if (!entry || String(entry.prizeDrawId) !== String(prizeDrawId)) {
    throw ApiError.notFound('Entry not found');
  }

  // Prevent removing an entrant who has already won in the current draw
  const isWinner = (draw.winners || []).some((w) => String(w.entryId) === String(entryId));
  if (isWinner) {
    throw ApiError.badRequest('Cannot remove an entrant who has already won. Reset the draw first.');
  }

  const deleted = await entryRepo.deleteByIdAndDraw(prizeDrawId, entryId);

  if (entry.questionnaireResponseId) {
    await responseRepo.deleteById(entry.questionnaireResponseId).catch(() => {});
  }

  return deleted;
}

/**
 * Lists entries for a prize draw.
 * @param {string} prizeDrawId
 * @param {object} options - { page, limit, search }
 * @returns {Promise<{ items: Array, total: number, page: number, limit: number }>}
 * @throws {ApiError} 404 if draw not found.
 */
export async function listEntries(prizeDrawId, { page = 1, limit = 10, search }) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);
  if (!draw) {
    throw ApiError.notFound('This prize draw could not be found. The link may be out of date.');
  }

  const { items, total } = await entryRepo.findByPrizeDrawId(prizeDrawId, page, limit, search);
  return { items, total, page, limit };
}

/**
 * Imports participants from an uploaded Excel (.xlsx/.xls) file into a prize draw.
 * Supports flexible English & Arabic headers.
 *
 * @param {string} prizeDrawId
 * @param {Buffer} fileBuffer
 * @returns {Promise<{ totalProcessed: number, addedCount: number, skippedCount: number, errors: Array<string> }>}
 */
export async function importEntriesFromExcel(prizeDrawId, fileBuffer) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);
  if (!draw) {
    throw ApiError.notFound('This prize draw could not be found. The link may be out of date.');
  }
  if (draw.status === 'closed') {
    throw ApiError.badRequest('This prize draw is closed, so entries can no longer be added.');
  }
  if (draw.deletedAt) {
    throw ApiError.badRequest('This prize draw has been deleted.');
  }

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(fileBuffer);
  } catch {
    throw ApiError.badRequest('The uploaded file is not a valid Excel (.xlsx) file.');
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount === 0) {
    throw ApiError.badRequest('The Excel file is empty.');
  }

  // Detect column mapping from header row (row 1)
  const headerRow = worksheet.getRow(1);
  let nameCol = -1;
  let employeeIdCol = -1;
  let emailCol = -1;
  let phoneCol = -1;

  const normalizeHeader = (val) =>
    String(val || '')
      .toLowerCase()
      .trim()
      .replace(/[\s_-]+/g, '');

  headerRow.eachCell((cell, colNumber) => {
    let rawVal = '';
    if (cell.value != null) {
      if (typeof cell.value === 'object' && cell.value.text) {
        rawVal = String(cell.value.text);
      } else {
        rawVal = String(cell.value);
      }
    }
    const norm = normalizeHeader(rawVal);

    if (['name', 'fullname', 'participantname', 'employeename', 'الاسم', 'اسمالموظف', 'اسمالمشارك'].includes(norm)) {
      nameCol = colNumber;
    } else if (['employeeid', 'empid', 'id', 'الرقمالوظيفي', 'كودالموظف', 'رقمموظف'].includes(norm)) {
      employeeIdCol = colNumber;
    } else if (['email', 'emailaddress', 'e-mail', 'البريدالإلكتروني', 'ايميل'].includes(norm)) {
      emailCol = colNumber;
    } else if (
      ['phone', 'phonenumber', 'mobile', 'mobilenumber', 'telephone', 'رقمالهاتف', 'الموبايل', 'تليفون'].includes(norm)
    ) {
      phoneCol = colNumber;
    }
  });

  let startRow = 2;
  if (nameCol === -1) {
    // If no header matches, assume Column 1 is Name, Column 2 is ID, Column 3 is Email, Column 4 is Phone
    nameCol = 1;
    employeeIdCol = 2;
    emailCol = 3;
    phoneCol = 4;

    const firstCellVal = String(headerRow.getCell(1).value || '').trim();
    if (normalizeHeader(firstCellVal) === 'name' || normalizeHeader(firstCellVal) === 'الاسم') {
      startRow = 2;
    } else {
      startRow = 1;
    }
  }

  // Read existing employee IDs in this draw to avoid duplicates
  const existingEntries = await entryRepo.findAllForPrizeDraw(prizeDrawId);
  const existingEmpIds = new Set(
    existingEntries
      .map((e) => e.employeeId)
      .filter((id) => id && !id.startsWith('__manual_')),
  );

  const seenInFileEmpIds = new Set();
  const entriesToInsert = [];
  let skippedCount = 0;
  const errors = [];

  for (let r = startRow; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    if (!row || !row.hasValues) continue;

    const getCellStr = (colIdx) => {
      if (colIdx <= 0) return '';
      const cell = row.getCell(colIdx);
      if (cell.value == null) return '';
      if (typeof cell.value === 'object' && cell.value.text) return String(cell.value.text).trim();
      return String(cell.value).trim();
    };

    const rawName = getCellStr(nameCol);
    if (!rawName) continue; // Skip blank name rows

    const name = rawName.substring(0, 120);
    const rawEmpId = getCellStr(employeeIdCol);
    const email = getCellStr(emailCol).substring(0, 160);
    const phone = getCellStr(phoneCol).substring(0, 40);

    let employeeId = '';
    if (rawEmpId) {
      const trimmedEmpId = rawEmpId.substring(0, 60);
      if (existingEmpIds.has(trimmedEmpId) || seenInFileEmpIds.has(trimmedEmpId)) {
        skippedCount++;
        errors.push(`Row ${r}: Employee ID "${trimmedEmpId}" already entered, skipped.`);
        continue;
      }
      employeeId = trimmedEmpId;
      seenInFileEmpIds.add(trimmedEmpId);
    } else {
      employeeId = `__manual_${new Types.ObjectId()}`;
    }

    entriesToInsert.push({
      prizeDrawId,
      name,
      employeeId,
      email: email || '',
      phone: phone || '',
      consent: true,
      isManual: true,
      questionnaireResponseId: null,
    });
  }

  if (entriesToInsert.length === 0) {
    if (skippedCount > 0) {
      throw ApiError.badRequest('All entries in the Excel file were duplicates and have already been entered.');
    }
    throw ApiError.badRequest('No valid names found in the Excel file.');
  }

  const created = await entryRepo.insertMany(entriesToInsert);

  return {
    totalProcessed: entriesToInsert.length + skippedCount,
    addedCount: created.length,
    skippedCount,
    errors,
  };
}

/**
 * Generates a downloadable sample Excel template for bulk participant import.
 * @returns {Promise<{ buffer: Buffer, filename: string }>}
 */
export async function generateSampleExcelTemplate() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'iScore';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Participants');

  worksheet.columns = [
    { header: 'Full Name', key: 'name', width: 25 },
    { header: 'Employee ID (Optional)', key: 'employeeId', width: 25 },
    { header: 'Email (Optional)', key: 'email', width: 28 },
    { header: 'Phone (Optional)', key: 'phone', width: 20 },
  ];

  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF503996' },
  };

  worksheet.addRow({
    name: 'Sara Ahmed',
    employeeId: 'EMP-1001',
    email: 'sara@example.com',
    phone: '01012345678',
  });
  worksheet.addRow({
    name: 'Omar Farouk',
    employeeId: 'EMP-1002',
    email: 'omar@example.com',
    phone: '01198765432',
  });
  worksheet.addRow({
    name: 'Mariam Khaled',
    employeeId: '',
    email: '',
    phone: '',
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(buffer),
    filename: 'sample_prize_draw_participants.xlsx',
  };
}

/**
 * Toggles or updates the blocked/excluded status of an entrant.
 * @param {string} prizeDrawId
 * @param {string} entryId
 * @param {boolean} [isBlocked] - Optional explicit boolean, or toggles current if omitted.
 * @returns {Promise<object>}
 * @throws {ApiError} 404 if draw or entry not found.
 */
export async function toggleBlockEntry(prizeDrawId, entryId, isBlocked) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);
  if (!draw) {
    throw ApiError.notFound('This prize draw could not be found.');
  }

  const entry = await entryRepo.findById(entryId);
  if (!entry || String(entry.prizeDrawId) !== String(prizeDrawId)) {
    throw ApiError.notFound('This entry could not be found in this prize draw.');
  }

  const newBlockedStatus = typeof isBlocked === 'boolean' ? isBlocked : !entry.isBlocked;
  return entryRepo.updateById(entryId, { isBlocked: newBlockedStatus });
}

/**
 * Bulk updates the blocked/excluded status of multiple entries in a draw.
 * @param {string} prizeDrawId
 * @param {string[]} entryIds
 * @param {boolean} isBlocked
 * @returns {Promise<{ updatedCount: number }>}
 * @throws {ApiError} 404 if draw not found.
 */
export async function batchSetBlockStatus(prizeDrawId, entryIds, isBlocked) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);
  if (!draw) {
    throw ApiError.notFound('This prize draw could not be found.');
  }

  const result = await entryRepo.updateMany(
    { prizeDrawId, _id: { $in: entryIds } },
    { $set: { isBlocked: Boolean(isBlocked) } },
  );

  return { updatedCount: result.modifiedCount || 0 };
}

/**
 * Bulk-adds entries from pasted text (one name per line).
 *
 * @param {string} prizeDrawId
 * @param {string} rawText - The pasted text, with names separated by newlines.
 * @returns {Promise<{ addedCount: number, skippedCount: number, blankCount: number }>}
 * @throws {ApiError} If draw not found or closed.
 */
export async function bulkPasteEntries(prizeDrawId, rawText) {
  const draw = await prizeDrawRepo.findById(prizeDrawId);
  if (!draw) {
    throw ApiError.notFound('Prize draw not found');
  }
  if (draw.status === 'closed') {
    throw ApiError.badRequest('Cannot add entries to a closed prize draw');
  }
  if (draw.deletedAt) {
    throw ApiError.badRequest('This prize draw has been deleted.');
  }

  // Split by newlines (handle \r\n, \n, \r) and trim each line
  const lines = rawText.split(/\r?\n|\r/).map((line) => line.trim());

  const entriesToInsert = [];
  let blankCount = 0;
  const seenNames = new Set();
  let skippedCount = 0;

  for (const line of lines) {
    if (!line) {
      blankCount++;
      continue;
    }

    const name = line.substring(0, 120);

    // Skip exact-duplicate names within this paste batch
    const normalizedName = name.toLowerCase();
    if (seenNames.has(normalizedName)) {
      skippedCount++;
      continue;
    }
    seenNames.add(normalizedName);

    entriesToInsert.push({
      prizeDrawId,
      name,
      employeeId: `__manual_${new Types.ObjectId()}`,
      email: '',
      phone: '',
      consent: true,
      isManual: true,
      questionnaireResponseId: null,
    });
  }

  if (entriesToInsert.length === 0) {
    throw ApiError.badRequest('No valid names found in the pasted text.');
  }

  const created = await entryRepo.insertMany(entriesToInsert);

  return {
    addedCount: created.length,
    skippedCount,
    blankCount,
  };
}


