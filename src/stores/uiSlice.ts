import { StateCreator } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface Toast {
    id: string;
    type: 'success' | 'error' | 'info';
    message: string;
}

export type ThemeMode = 'dark' | 'light' | 'ocean' | 'cyberpunk' | 'forest';

export interface UISlice {
    sidebarCollapsed: boolean;
    activeView: string;
    theme: ThemeMode;
    toasts: Toast[];

    userName: string;
    profilePicture: string | null;
    visibleSpaces: Record<string, boolean>;
    viewModes: Record<string, string>;

    toggleSidebar: () => void;
    setActiveView: (view: string) => void;
    setTheme: (theme: ThemeMode) => void;
    addToast: (toast: Omit<Toast, 'id'>) => void;
    removeToast: (id: string) => void;
    toggleSpaceVisibility: (spaceId: string) => void;

    fetchUserPreferences: () => Promise<void>;
    updateUserProfile: (name: string, picture: string | null) => Promise<void>;
    loadViewMode: (pageKey: string) => Promise<string>;
    setViewMode: (pageKey: string, mode: string) => Promise<void>;
}

export const createUISlice: StateCreator<
    UISlice,
    [],
    [],
    UISlice
> = (set) => ({
    sidebarCollapsed: false,
    activeView: 'dashboard', // default to dashboard now
    theme: 'dark',
    toasts: [],
    userName: 'Commander',
    profilePicture: null,
    visibleSpaces: {
        academic: true,
        projects: true,
        music: true,
        manga: true,
        anime: true,
        series: true,
        books: true,
        inbox: true,
    },
    viewModes: {},

    toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
    setActiveView: (view) => set({ activeView: view }),
    setTheme: (theme) => set({ theme }),
    addToast: (toast) =>
        set((state) => ({
            toasts: [...state.toasts, { ...toast, id: crypto.randomUUID() }],
        })),
    removeToast: (id) =>
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
    toggleSpaceVisibility: (spaceId) =>
        set((state) => {
            const nextVisible = !state.visibleSpaces[spaceId];
            const nextActiveView = (state.activeView === spaceId && !nextVisible) ? 'dashboard' : state.activeView;
            return {
                visibleSpaces: {
                    ...state.visibleSpaces,
                    [spaceId]: nextVisible,
                },
                activeView: nextActiveView,
            };
        }),

    fetchUserPreferences: async () => {
        try {
            const userName = await invoke<string | null>('get_user_preference', { key: 'userName' });
            const profilePicture = await invoke<string | null>('get_user_preference', { key: 'profilePicture' });
            set({
                userName: userName || 'Commander',
                profilePicture: profilePicture || null,
            });
        } catch (error) {
            console.error('Failed to fetch user preferences:', error);
        }
    },

    updateUserProfile: async (name, picture) => {
        try {
            await invoke('set_user_preference', { key: 'userName', value: name });
            if (picture) {
                await invoke('set_user_preference', { key: 'profilePicture', value: picture });
            } else {
                // If we want to clear it, we could delete it, or set to empty string 
                await invoke('set_user_preference', { key: 'profilePicture', value: '' });
            }
            set({ userName: name, profilePicture: picture || null });
        } catch (error) {
            console.error('Failed to update user profile:', error);
        }
    },

    loadViewMode: async (pageKey) => {
        try {
            const val = await invoke<string | null>('get_user_preference', { key: `view_mode:${pageKey}` });
            const mode = val || 'list';
            set((state) => ({
                viewModes: { ...state.viewModes, [pageKey]: mode }
            }));
            return mode;
        } catch (error) {
            console.error('Failed to load view mode:', error);
            return 'list';
        }
    },
    setViewMode: async (pageKey, mode) => {
        try {
            await invoke('set_user_preference', { key: `view_mode:${pageKey}`, value: mode });
            set((state) => ({
                viewModes: { ...state.viewModes, [pageKey]: mode }
            }));
        } catch (error) {
            console.error('Failed to set view mode:', error);
        }
    },
});
