import { StateCreator } from 'zustand';
import { tauriApi } from '../services/tauriApi';
import { Canvas, CanvasInput } from '../features/system/system.types';

export interface CanvasSlice {
    canvases: Canvas[];
    activeCanvas: Canvas | null;
    isLoadingCanvases: boolean;
    
    loadCanvases: (parentType?: string, parentId?: string) => Promise<void>;
    createCanvas: (input: CanvasInput) => Promise<Canvas>;
    updateCanvas: (id: string, name: string, canvasData: string) => Promise<void>;
    deleteCanvas: (id: string) => Promise<void>;
    setActiveCanvas: (canvas: Canvas | null) => void;
}

export const createCanvasSlice: StateCreator<CanvasSlice, [], [], CanvasSlice> = (set) => ({
    canvases: [],
    activeCanvas: null,
    isLoadingCanvases: false,

    loadCanvases: async (parentType, parentId) => {
        set({ isLoadingCanvases: true });
        try {
            const list = await tauriApi.canvas.getAll(parentType, parentId);
            set({ canvases: list });
        } catch (e) {
            console.error('Failed to load canvases:', e);
        } finally {
            set({ isLoadingCanvases: false });
        }
    },

    createCanvas: async (input) => {
        try {
            const canvas = await tauriApi.canvas.create(input);
            set((s) => ({ canvases: [canvas, ...s.canvases], activeCanvas: canvas }));
            return canvas;
        } catch (e) {
            console.error('Failed to create canvas:', e);
            throw e;
        }
    },

    updateCanvas: async (id, name, canvasData) => {
        try {
            await tauriApi.canvas.update(id, name, canvasData);
            set((s) => ({
                canvases: s.canvases.map((c) => (c.id === id ? { ...c, name, canvasData } : c)),
                activeCanvas: s.activeCanvas?.id === id ? { ...s.activeCanvas, name, canvasData } : s.activeCanvas,
            }));
        } catch (e) {
            console.error('Failed to update canvas:', e);
        }
    },

    deleteCanvas: async (id) => {
        try {
            await tauriApi.canvas.delete(id);
            set((s) => ({
                canvases: s.canvases.filter((c) => c.id !== id),
                activeCanvas: s.activeCanvas?.id === id ? null : s.activeCanvas,
            }));
        } catch (e) {
            console.error('Failed to delete canvas:', e);
        }
    },

    setActiveCanvas: (canvas) => set({ activeCanvas: canvas }),
});
