import { StateCreator } from 'zustand';
import { tauriApi } from '../services/tauriApi';
import { Template, TemplateInput } from '../features/system/system.types';

export interface TemplateSlice {
    templates: Template[];
    isLoadingTemplates: boolean;
    
    loadTemplates: (category?: string) => Promise<void>;
    createTemplate: (input: TemplateInput) => Promise<Template>;
    updateTemplate: (id: string, name: string, category: string, markdownBody: string) => Promise<void>;
    deleteTemplate: (id: string) => Promise<void>;
    instantiateTemplate: (template: Template, variables: Record<string, string>) => string;
}

export const createTemplateSlice: StateCreator<TemplateSlice, [], [], TemplateSlice> = (set) => ({
    templates: [],
    isLoadingTemplates: false,

    loadTemplates: async (category) => {
        set({ isLoadingTemplates: true });
        try {
            const list = await tauriApi.template.getAll(category);
            set({ templates: list });
        } catch (e) {
            console.error('Failed to load templates:', e);
        } finally {
            set({ isLoadingTemplates: false });
        }
    },

    createTemplate: async (input) => {
        try {
            const template = await tauriApi.template.create(input);
            set((s) => ({ templates: [...s.templates, template] }));
            return template;
        } catch (e) {
            console.error('Failed to create template:', e);
            throw e;
        }
    },

    updateTemplate: async (id, name, category, markdownBody) => {
        try {
            await tauriApi.template.update(id, name, category, markdownBody);
            set((s) => ({
                templates: s.templates.map((t) => (t.id === id ? { ...t, name, category, markdownBody } : t)),
            }));
        } catch (e) {
            console.error('Failed to update template:', e);
        }
    },

    deleteTemplate: async (id) => {
        try {
            await tauriApi.template.delete(id);
            set((s) => ({
                templates: s.templates.filter((t) => t.id !== id),
            }));
        } catch (e) {
            console.error('Failed to delete template:', e);
        }
    },

    instantiateTemplate: (template, variables) => {
        let body = template.markdownBody;
        for (const [key, value] of Object.entries(variables)) {
            body = body.split(`{{${key}}}`).join(value);
        }
        return body;
    },
});
