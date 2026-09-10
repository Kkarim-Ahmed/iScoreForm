import axiosClient from './axiosClient';

/**
 * Creates a new prize draw.
 * @param {Object} payload 
 * @returns {Promise<Object>}
 */
export const createPrizeDraw = (payload) => {
  return axiosClient.post('/prize-draws', payload);
};

/**
 * Gets a single prize draw by ID.
 * @param {string} id 
 * @returns {Promise<Object>}
 */
export const getPrizeDrawById = (id) => {
  return axiosClient.get(`/prize-draws/${id}`);
};

/**
 * Saves changes to an existing prize draw.
 * @param {string} id
 * @param {Object} payload - Only the fields being changed.
 * @returns {Promise<Object>}
 */
export const updatePrizeDraw = (id, payload) => {
  return axiosClient.put(`/prize-draws/${id}`, payload);
};

/**
 * Enters a prize draw.
 * @param {string} id - Prize Draw ID
 * @param {FormData} payload - name, employeeId, email, phone, consent, and
 *   for questionnaire-gated draws a `responses` JSON field plus any files.
 * @returns {Promise<Object>}
 */
export const submitPrizeDrawEntry = (id, payload) => {
  return axiosClient.post(`/prize-draws/${id}/entries`, payload);
};

/**
 * Checks whether an employee has already entered a draw, so the entrant is
 * told before they fill the form in rather than after.
 * @param {string} id - Prize Draw ID
 * @param {string} employeeId
 * @returns {Promise<{ hasEntered: boolean }>}
 */
export const checkPrizeDrawEntry = (id, employeeId) => {
  return axiosClient.get(`/prize-draws/${id}/entries/check`, {
    params: { employeeId },
  });
};

/**
 * Lists the entries received by a prize draw (creator dashboard).
 * @param {string} id - Prize Draw ID
 * @param {Object} params - { page, limit, search }
 * @returns {Promise<Object>}
 */
export const listPrizeDrawEntries = (id, params) => {
  return axiosClient.get(`/prize-draws/${id}/entries`, { params });
};

/**
 * Draws the next winner. The server decides the result and records it before
 * returning, so the wheel is only ever animating a decision already made.
 * @param {string} id - Prize Draw ID
 * @returns {Promise<Object>} { winner, segments, winnerIndex, spinNumber, ... }
 */
export const drawPrizeDrawWinner = (id) => {
  return axiosClient.post(`/prize-draws/${id}/draw`);
};

/**
 * Clears every winner so the draw can be run again.
 * @param {string} id - Prize Draw ID
 * @returns {Promise<Object>}
 */
export const resetPrizeDrawWinners = (id) => {
  return axiosClient.post(`/prize-draws/${id}/draw/reset`);
};

/**
 * The names to show on the wheel before any spin has happened.
 * @param {string} id - Prize Draw ID
 * @returns {Promise<Object>} { segments, eligible, total }
 */
export const getPrizeDrawWheel = (id) => {
  return axiosClient.get(`/prize-draws/${id}/wheel`);
};

/**
 * Manually adds an entry into a prize draw by the admin.
 * @param {string} id - Prize Draw ID
 * @param {Object} payload - { name, employeeId, email, phone }
 * @returns {Promise<Object>}
 */
export const addManualPrizeDrawEntry = (id, payload) => {
  return axiosClient.post(`/prize-draws/${id}/entries/manual`, payload);
};

/**
 * Deletes an entry from a prize draw.
 * @param {string} drawId - Prize Draw ID
 * @param {string} entryId - Entry ID
 * @returns {Promise<Object>}
 */
export const deletePrizeDrawEntry = (drawId, entryId) => {
  return axiosClient.delete(`/prize-draws/${drawId}/entries/${entryId}`);
};

/**
 * Uploads an Excel file to bulk-import participants into a prize draw.
 * @param {string} id - Prize Draw ID
 * @param {File} file
 * @returns {Promise<Object>}
 */
export const uploadPrizeDrawExcel = (id, file) => {
  const formData = new FormData();
  formData.append('file', file);
  return axiosClient.post(`/prize-draws/${id}/entries/upload-excel`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

/**
 * Downloads the sample Excel template for bulk participant import.
 * @param {string} id - Prize Draw ID
 * @returns {Promise<Blob>}
 */
export const downloadPrizeDrawTemplate = (id) => {
  return axiosClient.get(`/prize-draws/${id}/entries/template`, {
    responseType: 'blob',
  });
};

/**
 * Toggles or sets whether an entrant is excluded from winning.
 * @param {string} drawId - Prize Draw ID
 * @param {string} entryId - Entry ID
 * @param {boolean} [isBlocked]
 * @returns {Promise<Object>}
 */
export const togglePrizeDrawEntryBlock = (drawId, entryId, isBlocked) => {
  return axiosClient.post(`/prize-draws/${drawId}/entries/${entryId}/toggle-block`, {
    isBlocked,
  });
};

/**
 * Bulk sets excluded status for multiple entrants.
 * @param {string} drawId - Prize Draw ID
 * @param {string[]} entryIds
 * @param {boolean} isBlocked
 * @returns {Promise<Object>}
 */
export const batchSetPrizeDrawEntryBlock = (drawId, entryIds, isBlocked) => {
  return axiosClient.post(`/prize-draws/${drawId}/entries/batch-block`, {
    entryIds,
    isBlocked,
  });
};

/**
 * Bulk-add names from pasted text (one name per line).
 * @param {string} id - Prize Draw ID
 * @param {string} names - Raw pasted text with names separated by newlines
 * @returns {Promise<Object>} { addedCount, skippedCount, blankCount }
 */
export const bulkPasteNames = (id, names) => {
  return axiosClient.post(`/prize-draws/${id}/entries/bulk-paste`, { names });
};




