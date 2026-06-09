import { StateCreator } from 'zustand';
import { CaptureItem, CaptureType } from '../features/capture/capture.types';
import { tauriApi } from '../services/tauriApi';

export interface CaptureSlice {
    // State
    captureItems: CaptureItem[];
    isCaptureOpen: boolean;

    // Actions
    openCapture: () => void;
    closeCapture: () => void;
    fetchCaptureItems: () => Promise<void>;
    addCaptureItem: (text: string, type: CaptureType) => Promise<void>;
    deleteCaptureItem: (id: string) => Promise<void>;

    // Triage an item (removes from inbox and theoretically moves to destination)
    triageItem: (id: string, destination: CaptureType) => Promise<void>;
}

export const createCaptureSlice: StateCreator<CaptureSlice, [], [], CaptureSlice> = (set, get) => ({
    // Initial State
    captureItems: [],
    isCaptureOpen: false,

    // Overlay visibility
    openCapture: () => set({ isCaptureOpen: true }),
    closeCapture: () => set({ isCaptureOpen: false }),

    // Fetch untriaged items from SQLite API
    fetchCaptureItems: async () => {
        try {
            const items = await tauriApi.capture.getItems();
            set({ captureItems: items });
        } catch (e) {
            console.error('Failed to fetch capture items', e);
        }
    },

    // Add new item via Rust backend, then prepend to state
    addCaptureItem: async (text: string, type: CaptureType) => {
        try {
            const newItem = await tauriApi.capture.createItem(text, type);
            set(state => ({ captureItems: [newItem, ...state.captureItems] }));
        } catch (e) {
            console.error('Failed to add capture item', e);
        }
    },

    // Delete item permanently
    deleteCaptureItem: async (id: string) => {
        try {
            await tauriApi.capture.deleteItem(id);
            set(state => ({ captureItems: state.captureItems.filter(i => i.id !== id) }));
        } catch (e) {
            console.error('Failed to delete capture item', e);
        }
    },

    // Mark as triaged in DB, then remove from active list
    // In a full implementation, this could also map the payload to the respective slice
    triageItem: async (id: string, destination: CaptureType) => {
        try {
            // First mark as processed in backend
            await tauriApi.capture.markTriaged(id);

            // Next: route to the right destination based on type
            const item = get().captureItems.find(i => i.id === id);
            if (!item) return;

            // TODO: In a real app we'd dispatch to `addKanbanTask` or `addCalendarEvent` here.
            // But right now we just "archive" it out of the inbox.
            console.log(`Routed capture "${item.text}" to ${destination}`);

            // Finally, remove from local inbox state
            set(state => ({ captureItems: state.captureItems.filter(i => i.id !== id) }));
        } catch (e) {
            console.error('Failed to triage capture item', e);
        }
    }
});
