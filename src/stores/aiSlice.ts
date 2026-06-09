import { StateCreator } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface AiConversation {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
}

export interface AiMessage {
    id: string;
    conversationId: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
}

export interface AiSlice {
    aiConversations: AiConversation[];
    aiCurrentConvId: string | null;
    aiMessages: AiMessage[];
    aiInput: string;
    aiIsLoading: boolean;
    aiHistoryOpen: boolean;

    setAiCurrentConvId: (id: string | null) => void;
    setAiInput: (input: string) => void;
    setAiHistoryOpen: (open: boolean) => void;
    
    fetchAiConversations: () => Promise<void>;
    fetchAiMessages: (convId: string) => Promise<void>;
    createAiConversation: (title: string) => Promise<string>;
    deleteAiConversation: (convId: string) => Promise<void>;
    sendAiMessage: () => Promise<void>;
}

export const createAiSlice: StateCreator<AiSlice, [], [], AiSlice> = (set, get) => ({
    aiConversations: [],
    aiCurrentConvId: null,
    aiMessages: [],
    aiInput: '',
    aiIsLoading: false,
    aiHistoryOpen: true,

    setAiCurrentConvId: (id) => set({ aiCurrentConvId: id }),
    setAiInput: (input) => set({ aiInput: input }),
    setAiHistoryOpen: (open) => set({ aiHistoryOpen: open }),

    fetchAiConversations: async () => {
        try {
            const list = await invoke<AiConversation[]>('get_ai_conversations');
            set({ aiConversations: list });
            if (list.length > 0 && !get().aiCurrentConvId) {
                set({ aiCurrentConvId: list[0].id });
            }
        } catch (err) {
            console.error('Failed to fetch AI conversations:', err);
        }
    },

    fetchAiMessages: async (convId) => {
        try {
            const msgs = await invoke<AiMessage[]>('get_ai_messages', { conversationId: convId });
            set({ aiMessages: msgs });
        } catch (err) {
            console.error('Failed to fetch AI messages:', err);
        }
    },

    createAiConversation: async (title) => {
        try {
            const newConv = await invoke<AiConversation>('create_ai_conversation', { title });
            set((state) => ({
                aiConversations: [newConv, ...state.aiConversations],
                aiCurrentConvId: newConv.id,
                aiMessages: [],
                aiInput: '',
            }));
            return newConv.id;
        } catch (err) {
            console.error('Failed to create AI conversation:', err);
            throw err;
        }
    },

    deleteAiConversation: async (convId) => {
        try {
            await invoke('delete_ai_conversation', { conversationId: convId });
            set((state) => {
                const remaining = state.aiConversations.filter(c => c.id !== convId);
                const nextActiveId = state.aiCurrentConvId === convId
                    ? (remaining.length > 0 ? remaining[0].id : null)
                    : state.aiCurrentConvId;
                return {
                    aiConversations: remaining,
                    aiCurrentConvId: nextActiveId,
                };
            });
        } catch (err) {
            console.error('Failed to delete AI conversation:', err);
        }
    },

    sendAiMessage: async () => {
        const { aiInput, aiCurrentConvId } = get();
        const text = aiInput.trim();
        if (!text || get().aiIsLoading) return;

        set({ aiIsLoading: true, aiInput: '' });

        let activeConvId = aiCurrentConvId;

        // 1. Create a new conversation if none is active
        if (!activeConvId) {
            try {
                const title = text.substring(0, 30) + (text.length > 30 ? '...' : '');
                activeConvId = await get().createAiConversation(title);
            } catch (err) {
                console.error('Failed to automatically create conversation:', err);
                set({ aiIsLoading: false });
                return;
            }
        }

        try {
            // 2. Add user message locally and to SQLite
            const userMsg = await invoke<AiMessage>('add_ai_message', {
                conversationId: activeConvId,
                role: 'user',
                content: text,
            });

            set((state) => ({
                aiMessages: [...state.aiMessages, userMsg],
            }));

            // Rename conversation if it was named "New Chat"
            const currentConv = get().aiConversations.find(c => c.id === activeConvId);
            if (currentConv && currentConv.title === 'New Chat') {
                const newTitle = text.substring(0, 30) + (text.length > 30 ? '...' : '');
                await invoke('update_ai_conversation_title', { conversationId: activeConvId, title: newTitle });
                set((state) => ({
                    aiConversations: state.aiConversations.map(c => c.id === activeConvId ? { ...c, title: newTitle } : c),
                }));
            }

            // 3. Prepare conversation history for the AI completions
            const history = get().aiMessages.map(m => ({
                role: m.role,
                content: m.content,
            }));

            // 4. Ask General AI
            const response = await invoke<string>('ask_general_ai', { history });

            // 5. Add AI message response to SQLite
            const aiMsg = await invoke<AiMessage>('add_ai_message', {
                conversationId: activeConvId,
                role: 'assistant',
                content: response,
            });

            set((state) => ({
                aiMessages: [...state.aiMessages, aiMsg],
            }));

        } catch (err: any) {
            console.error(err);
            const errText = `⚠️ Error: ${err}`;
            try {
                if (activeConvId) {
                    const aiErrorMsg = await invoke<AiMessage>('add_ai_message', {
                        conversationId: activeConvId,
                        role: 'assistant',
                        content: errText,
                    });
                    set((state) => ({
                        aiMessages: [...state.aiMessages, aiErrorMsg],
                    }));
                }
            } catch (dbErr) {
                if (activeConvId) {
                    set((state) => ({
                        aiMessages: [...state.aiMessages, {
                            id: crypto.randomUUID(),
                            conversationId: activeConvId,
                            role: 'assistant',
                            content: errText,
                            timestamp: new Date().toISOString(),
                        }],
                    }));
                }
            }
        } finally {
            set({ aiIsLoading: false });
            // Refresh conversation list to show updated timestamps/ordering
            try {
                const list = await invoke<AiConversation[]>('get_ai_conversations');
                set({ aiConversations: list });
            } catch (err) {
                console.error('Failed to refresh AI conversations:', err);
            }
        }
    },
});
