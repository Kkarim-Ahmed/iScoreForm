import { create } from 'zustand';
import * as api from '../api/prizeDraw.api';

export const usePrizeDrawStore = create((set) => ({
  activeItem: null,
  entriesData: null,
  isDrawing: false,
  isLoading: false,
  error: null,

  // UI Actions
  clearError: () => set({ error: null }),
  clearEntries: () => set({ entriesData: null }),

  // Async Actions
  fetchPrizeDrawById: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.getPrizeDrawById(id);
      set({ activeItem: data, isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  createPrizeDraw: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.createPrizeDraw(payload);
      set({ isLoading: false });
      return data; 
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  updatePrizeDraw: async (id, payload) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.updatePrizeDraw(id, payload);
      set({ activeItem: data, isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  submitEntry: async (id, payload) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.submitPrizeDrawEntry(id, payload);
      set({ isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  // Deliberately leaves isLoading and error alone: this runs in the background
  // while the entrant is still filling the form, and flipping either would
  // flash the error banner and disable the submit button. The server-side
  // 409 is the real guard, so a failed check is treated as "not a duplicate".
  checkDuplicate: async (id, employeeId) => {
    try {
      const data = await api.checkPrizeDrawEntry(id, employeeId);
      return Boolean(data?.hasEntered);
    } catch {
      return false;
    }
  },

  listEntries: async (id, params) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.listPrizeDrawEntries(id, params);
      set({ entriesData: data, isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  addManualEntry: async (id, payload) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.addManualPrizeDrawEntry(id, payload);
      set({ isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  bulkPasteNames: async (id, names) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.bulkPasteNames(id, names);
      set({ isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  deleteEntry: async (drawId, entryId) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.deletePrizeDrawEntry(drawId, entryId);
      set({ isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  toggleEntryBlock: async (drawId, entryId, isBlocked) => {
    try {
      const data = await api.togglePrizeDrawEntryBlock(drawId, entryId, isBlocked);
      set((state) => {
        if (!state.entries?.items) return state;
        const updatedItems = state.entries.items.map((item) =>
          item._id === entryId ? { ...item, isBlocked: data?.isBlocked ?? !item.isBlocked } : item
        );
        return {
          entries: {
            ...state.entries,
            items: updatedItems,
          },
        };
      });
      return data;
    } catch (error) {
      throw error;
    }
  },



  uploadExcelEntries: async (id, file) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.uploadPrizeDrawExcel(id, file);
      set({ isLoading: false });
      return data;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  downloadTemplate: async (id) => {
    try {
      const blob = await api.downloadPrizeDrawTemplate(id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample_prize_draw_participants.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },


  fetchWheel: async (id) => {
    const data = await api.getPrizeDrawWheel(id);
    return data;
  },

  drawWinner: async (id) => {
    set({ isDrawing: true, error: null });
    try {
      const data = await api.drawPrizeDrawWinner(id);
      // Keep the draw in sync so the winners list and lock state follow along.
      set((state) => ({
        isDrawing: false,
        activeItem: state.activeItem ? { ...state.activeItem, winners: data.winners } : state.activeItem,
      }));
      return data;
    } catch (error) {
      set({ error: error.message, isDrawing: false });
      throw error;
    }
  },

  resetWinners: async (id) => {
    set({ isDrawing: true, error: null });
    try {
      const data = await api.resetPrizeDrawWinners(id);
      set((state) => ({
        isDrawing: false,
        activeItem: state.activeItem ? { ...state.activeItem, winners: [] } : state.activeItem,
      }));
      return data;
    } catch (error) {
      set({ error: error.message, isDrawing: false });
      throw error;
    }
  },
}));

