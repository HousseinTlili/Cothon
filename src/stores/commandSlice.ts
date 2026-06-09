import { StateCreator } from 'zustand';

export type CommandStore = {
    commandOpen: boolean;
    commandQuery: string;
    commandSelectedIndex: number;
    openCommandPalette: () => void;
    closeCommandPalette: () => void;
    setCommandQuery: (q: string) => void;
    setCommandSelectedIndex: (i: number) => void;
};

export const createCommandSlice: StateCreator<CommandStore> = (set) => ({
    commandOpen: false,
    commandQuery: "",
    commandSelectedIndex: 0,
    openCommandPalette: () => set({ commandOpen: true, commandQuery: "", commandSelectedIndex: 0 }),
    closeCommandPalette: () => set({ commandOpen: false, commandQuery: "", commandSelectedIndex: 0 }),
    setCommandQuery: (commandQuery) => set({ commandQuery, commandSelectedIndex: 0 }),
    setCommandSelectedIndex: (commandSelectedIndex) => set({ commandSelectedIndex }),
});
