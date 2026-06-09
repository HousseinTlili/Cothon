import { StateCreator } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface Subtask {
    id: string;
    title: string;
    completed: boolean;
}

export interface TodoItem {
    id: string;
    title: string;
    completed: boolean;
    completedAt: string | null;
    repeat: 'once' | 'daily' | 'weekly';
    priority: 'high' | 'medium' | 'low' | 'none';
    dueDate: string | null;
    linkedType: 'subject' | 'project' | null;
    linkedId: string | null;
    linkedName: string | null;
    subtasks: Subtask[];
    notes: string;
    createdAt: string;
    updatedAt: string;
    sortOrder: number;
}

export type CreateTodoInput = Omit<TodoItem, 'id' | 'completed' | 'completedAt' | 'createdAt' | 'updatedAt' | 'sortOrder'>;
export type UpdateTodoInput = Partial<CreateTodoInput>;

export interface TodoSlice {
    todos: TodoItem[];
    isTodosLoading: boolean;
    activeTodoFilter: 'all' | 'today' | 'high' | 'done';

    loadTodos: () => Promise<void>;
    addTodo: (data: CreateTodoInput) => Promise<void>;
    updateTodo: (id: string, data: Partial<TodoItem>) => Promise<void>;
    deleteTodo: (id: string) => Promise<void>;
    toggleTodo: (id: string) => Promise<void>;
    toggleTodoSubtask: (todoId: string, subtaskId: string) => Promise<void>;
    reorderTodos: (ids: string[]) => Promise<void>;
    setTodoFilter: (filter: TodoSlice['activeTodoFilter']) => void;

    // Derived
    filteredTodos: () => TodoItem[];
    todayCount: () => number;
    highPriorityCount: () => number;
}

export const createTodoSlice: StateCreator<
    TodoSlice,
    [],
    [],
    TodoSlice
> = (set, get) => ({
    todos: [],
    isTodosLoading: false,
    activeTodoFilter: 'all',

    loadTodos: async () => {
        set({ isTodosLoading: true });
        try {
            const todos = await invoke<TodoItem[]>('get_todos');
            set({ todos, isTodosLoading: false });
        } catch (error) {
            console.error('Failed to load todos:', error);
            set({ isTodosLoading: false });
        }
    },

    addTodo: async (data) => {
        try {
            const newTodo = await invoke<TodoItem>('create_todo', { input: data });
            set((state) => ({ todos: [...state.todos, newTodo] }));
        } catch (error) {
            console.error('Failed to add todo:', error);
        }
    },

    updateTodo: async (id, data) => {
        try {
            const current = get().todos.find(t => t.id === id);
            if (!current) return;

            const input: CreateTodoInput = {
                title: data.title !== undefined ? data.title : current.title,
                repeat: data.repeat !== undefined ? data.repeat : current.repeat,
                priority: data.priority !== undefined ? data.priority : current.priority,
                dueDate: data.dueDate !== undefined ? data.dueDate : current.dueDate,
                linkedType: data.linkedType !== undefined ? data.linkedType : current.linkedType,
                linkedId: data.linkedId !== undefined ? data.linkedId : current.linkedId,
                linkedName: data.linkedName !== undefined ? data.linkedName : current.linkedName,
                subtasks: data.subtasks !== undefined ? data.subtasks : current.subtasks,
                notes: data.notes !== undefined ? data.notes : current.notes,
            };

            await invoke('update_todo', { id, input });

            set((state) => ({
                todos: state.todos.map(t => t.id === id ? { ...t, ...data } : t)
            }));

            // Reload to guarantee DB sequence
            await get().loadTodos();
        } catch (error) {
            console.error('Failed to update todo:', error);
        }
    },

    deleteTodo: async (id) => {
        try {
            await invoke('delete_todo', { id });
            set((state) => ({ todos: state.todos.filter(t => t.id !== id) }));
        } catch (error) {
            console.error('Failed to delete todo:', error);
        }
    },

    toggleTodo: async (id) => {
        try {
            await invoke('toggle_todo', { id });
            await get().loadTodos();
        } catch (error) {
            console.error('Failed to toggle todo:', error);
        }
    },

    toggleTodoSubtask: async (todoId, subtaskId) => {
        const current = get().todos.find(t => t.id === todoId);
        if (!current) return;

        const newSubtasks = current.subtasks.map(s =>
            s.id === subtaskId ? { ...s, completed: !s.completed } : s
        );

        await get().updateTodo(todoId, { subtasks: newSubtasks });
    },

    reorderTodos: async (ids) => {
        try {
            await invoke('reorder_todos', { ids });
            await get().loadTodos();
        } catch (error) {
            console.error('Failed to reorder todos:', error);
        }
    },

    setTodoFilter: (filter) => set({ activeTodoFilter: filter }),

    filteredTodos: () => {
        const { todos, activeTodoFilter } = get();

        if (activeTodoFilter === 'done') {
            return todos
                .filter(t => t.completed)
                .sort((a, b) => {
                    const timeA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
                    const timeB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
                    return timeB - timeA;
                });
        }

        const incomplete = todos.filter(t => !t.completed);
        const todayStr = new Date().toISOString().split('T')[0];

        switch (activeTodoFilter) {
            case 'today':
                return incomplete.filter(t =>
                    (t.dueDate && t.dueDate.startsWith(todayStr)) || t.repeat === 'daily'
                ).sort((a, b) => a.sortOrder - b.sortOrder);
            case 'high':
                return incomplete.filter(t => t.priority === 'high').sort((a, b) => a.sortOrder - b.sortOrder);
            case 'all':
            default:
                const prioWeight = { 'high': 3, 'medium': 2, 'low': 1, 'none': 0 };
                return [...incomplete].sort((a, b) => {
                    const pwA = prioWeight[a.priority as keyof typeof prioWeight] || 0;
                    const pwB = prioWeight[b.priority as keyof typeof prioWeight] || 0;
                    if (pwA !== pwB) return pwB - pwA;

                    if (a.dueDate && b.dueDate) {
                        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
                    } else if (a.dueDate) {
                        return -1;
                    } else if (b.dueDate) {
                        return 1;
                    }
                    return a.sortOrder - b.sortOrder;
                });
        }
    },

    todayCount: () => {
        const { todos } = get();
        const incomplete = todos.filter(t => !t.completed);
        const todayStr = new Date().toISOString().split('T')[0];
        return incomplete.filter(t =>
            (t.dueDate && t.dueDate.startsWith(todayStr)) || t.repeat === 'daily'
        ).length;
    },

    highPriorityCount: () => {
        const { todos } = get();
        return todos.filter(t => !t.completed && t.priority === 'high').length;
    }
});
