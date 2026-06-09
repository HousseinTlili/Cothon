import { StateCreator } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import type { Project, Sprint, KanbanCard, GitStatus, DependencyHealth } from '../features/system/system.types';

export interface ProjectSlice {
    projects: Project[];
    activeProjectSprints: Sprint[];
    activeSprintCards: KanbanCard[];
    isLoadingProjects: boolean;

    // Cockpit States
    activeTimerProjectId: string | null;
    activeTimerStart: string | null;
    activeSessionId: string | null;
    projectGitStatus: Record<string, GitStatus>;
    projectReadme: Record<string, string>;
    projectDepHealth: Record<string, DependencyHealth>;

    fetchProjects: () => Promise<void>;
    addProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'lastOpenedAt' | 'isActive'>) => Promise<void>;
    deleteProject: (id: string) => Promise<void>;
    updateProject: (id: string, projectInput: Project) => Promise<void>;

    fetchSprints: (projectId: string) => Promise<void>;
    addSprint: (sprint: Omit<Sprint, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
    deleteSprint: (id: string) => Promise<void>;

    fetchKanbanCards: (sprintId: string) => Promise<void>;
    addKanbanCard: (card: Omit<KanbanCard, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
    deleteKanbanCard: (id: string) => Promise<void>;
    updateKanbanCardStatus: (id: string, status: string) => Promise<void>;

    // Cockpit Actions
    startTimer: (projectId: string) => Promise<void>;
    stopTimer: () => Promise<void>;
    updateScratchpad: (projectId: string, text: string) => Promise<void>;
    detectTechStack: (projectId: string) => Promise<void>;
    fetchProjectDetails: (projectId: string, path: string) => Promise<void>;
}

export const createProjectSlice: StateCreator<ProjectSlice> = (set, get) => ({
    projects: [],
    activeProjectSprints: [],
    activeSprintCards: [],
    isLoadingProjects: false,

    // Cockpit States
    activeTimerProjectId: null,
    activeTimerStart: null,
    activeSessionId: null,
    projectGitStatus: {},
    projectReadme: {},
    projectDepHealth: {},

    fetchProjects: async () => {
        set({ isLoadingProjects: true });
        try {
            const projects = await invoke<Project[]>('get_projects');
            set({ projects });
            // Pre-fetch details for active/recent projects in background
            projects.forEach(p => {
                get().fetchProjectDetails(p.id, p.path);
            });
        } catch (e) {
            console.error('Failed to fetch projects', e);
        } finally {
            set({ isLoadingProjects: false });
        }
    },

    addProject: async (projectInput) => {
        try {
            const newProject = await invoke<Project>('add_project', { input: { ...projectInput, scratchpad: '' } });
            set((state) => ({ projects: [newProject, ...state.projects] }));
            get().fetchProjectDetails(newProject.id, newProject.path);
        } catch (e) {
            console.error('Failed to add project', e);
        }
    },

    deleteProject: async (id) => {
        try {
            await invoke('delete_project', { id });
            set((state) => ({ projects: state.projects.filter(p => p.id !== id) }));
        } catch (e) {
            console.error('Failed to delete project', e);
        }
    },

    updateProject: async (id, projectInput) => {
        try {
            const updated = await invoke<Project>('update_project', { id, input: projectInput });
            set((state) => ({
                projects: state.projects.map(p => p.id === id ? updated : p)
            }));
        } catch (e) {
            console.error('Failed to update project', e);
        }
    },

    fetchSprints: async (projectId) => {
        try {
            const sprints = await invoke<Sprint[]>('get_sprints', { projectId });
            set({ activeProjectSprints: sprints });
        } catch (e) {
            console.error('Failed to fetch sprints', e);
        }
    },

    addSprint: async (sprintInput) => {
        try {
            const newSprint = await invoke<Sprint>('add_sprint', { input: sprintInput });
            set((state) => ({ activeProjectSprints: [...state.activeProjectSprints, newSprint] }));
        } catch (e) {
            console.error('Failed to add sprint', e);
        }
    },

    deleteSprint: async (id) => {
        try {
            await invoke('delete_sprint', { id });
            set((state) => ({ activeProjectSprints: state.activeProjectSprints.filter(s => s.id !== id) }));
        } catch (e) {
            console.error('Failed to delete sprint', e);
        }
    },

    fetchKanbanCards: async (sprintId) => {
        try {
            const cards = await invoke<KanbanCard[]>('get_kanban_cards', { sprintId });
            set({ activeSprintCards: cards });
        } catch (e) {
            console.error('Failed to fetch kanban cards', e);
        }
    },

    addKanbanCard: async (cardInput) => {
        try {
            const newCard = await invoke<KanbanCard>('add_kanban_card', { input: cardInput });
            set((state) => ({ activeSprintCards: [...state.activeSprintCards, newCard] }));
        } catch (e) {
            console.error('Failed to add kanban card', e);
        }
    },

    deleteKanbanCard: async (id) => {
        try {
            await invoke('delete_kanban_card', { id });
            set((state) => ({ activeSprintCards: state.activeSprintCards.filter(c => c.id !== id) }));
        } catch (e) {
            console.error('Failed to delete kanban card', e);
        }
    },

    updateKanbanCardStatus: async (id, status) => {
        try {
            await invoke('update_kanban_card_status', { id, status });
            set((state) => ({
                activeSprintCards: state.activeSprintCards.map(c => c.id === id ? { ...c, status } : c)
            }));
        } catch (e) {
            console.error('Failed to update kanban card status', e);
        }
    },

    // Cockpit Actions
    startTimer: async (projectId) => {
        try {
            const session = await invoke<any>('start_project_session', { projectId });
            set({
                activeTimerProjectId: projectId,
                activeTimerStart: session.startTime,
                activeSessionId: session.id
            });
        } catch (e) {
            console.error('Failed to start timer', e);
        }
    },

    stopTimer: async () => {
        const sessionId = get().activeSessionId;
        if (!sessionId) return;
        try {
            await invoke('stop_project_session', { sessionId });
            set({
                activeTimerProjectId: null,
                activeTimerStart: null,
                activeSessionId: null
            });
        } catch (e) {
            console.error('Failed to stop timer', e);
        }
    },

    updateScratchpad: async (projectId, text) => {
        try {
            await invoke('save_project_scratchpad', { id: projectId, scratchpad: text });
            set((state) => ({
                projects: state.projects.map(p => p.id === projectId ? { ...p, scratchpad: text } : p)
            }));
        } catch (e) {
            console.error('Failed to save scratchpad', e);
        }
    },

    detectTechStack: async (projectId) => {
        const project = get().projects.find(p => p.id === projectId);
        if (!project) return;
        try {
            const tags = await invoke<string[]>('detect_project_tech_stack', { path: project.path });
            if (tags.length > 0) {
                const techStackStr = JSON.stringify(tags);
                const updated = await invoke<Project>('update_project', { 
                    id: projectId, 
                    input: { ...project, techStack: techStackStr } 
                });
                set((state) => ({
                    projects: state.projects.map(p => p.id === projectId ? updated : p)
                }));
            }
        } catch (e) {
            console.error('Failed to detect tech stack', e);
        }
    },

    fetchProjectDetails: async (projectId, path) => {
        try {
            // Fetch git info
            invoke<GitStatus>('get_git_status', { path })
                .then((gitStatus) => {
                    set((state) => ({
                        projectGitStatus: { ...state.projectGitStatus, [projectId]: gitStatus }
                    }));
                })
                .catch(err => console.error('Git check error', err));

            // Fetch Readme
            invoke<string | null>('read_project_readme', { path })
                .then((readme) => {
                    set((state) => ({
                        projectReadme: { ...state.projectReadme, [projectId]: readme || '' }
                    }));
                })
                .catch(err => console.error('Readme load error', err));

            // Fetch Dep Health
            invoke<DependencyHealth>('check_dependencies_health', { path })
                .then((depHealth) => {
                    set((state) => ({
                        projectDepHealth: { ...state.projectDepHealth, [projectId]: depHealth }
                    }));
                })
                .catch(err => console.error('Dependency check error', err));
        } catch (e) {
            console.error('Failed to trigger project details check', e);
        }
    }
});
