import { StateCreator } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface DashboardStats {
    active_projects: number;
    upcoming_exams: number;
    active_manga: number;
    today_events: number;
}

export interface DashboardSlice {
    dashboardStats: DashboardStats | null;
    isLoadingDashboard: boolean;

    fetchDashboardStats: () => Promise<void>;
}

export const createDashboardSlice: StateCreator<
    DashboardSlice,
    [],
    [],
    DashboardSlice
> = (set) => ({
    dashboardStats: null,
    isLoadingDashboard: false,

    fetchDashboardStats: async () => {
        set({ isLoadingDashboard: true });
        try {
            const stats = await invoke<DashboardStats>('get_dashboard_stats');
            set({ dashboardStats: stats });
        } catch (error) {
            console.error('Failed to fetch dashboard stats', error);
        } finally {
            set({ isLoadingDashboard: false });
        }
    },
});
