import { StateCreator } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface Book {
    id: string;
    title: string;
    author: string | null;
    filePath: string;
    coverUrl: string | null;
    createdAt: string;
}

export interface BookSlice {
    books: Book[];
    isLoadingBooks: boolean;
    fetchBooks: () => Promise<void>;
    importBook: (filePath: string) => Promise<Book>;
    deleteBook: (id: string) => Promise<void>;
    updateBookCover: (id: string, coverUrl: string) => Promise<void>;
    updateBookMetadata: (id: string, title: string, author: string) => Promise<void>;
}

export const createBookSlice: StateCreator<BookSlice, [], [], BookSlice> = (set) => ({
    books: [],
    isLoadingBooks: false,

    fetchBooks: async () => {
        set({ isLoadingBooks: true });
        try {
            const list = await invoke<Book[]>('get_books');
            set({ books: list });
        } catch (e) {
            console.error('Failed to fetch books:', e);
        } finally {
            set({ isLoadingBooks: false });
        }
    },

    importBook: async (filePath: string) => {
        const newBook = await invoke<Book>('import_book', { filePath });
        set((s) => ({ books: [...s.books, newBook] }));
        return newBook;
    },

    deleteBook: async (id: string) => {
        await invoke('delete_book', { bookId: id });
        set((s) => ({ books: s.books.filter((b) => b.id !== id) }));
    },

    updateBookCover: async (id: string, coverUrl: string) => {
        await invoke('update_book_cover', { bookId: id, coverUrl });
        set((s) => ({
            books: s.books.map((b) => (b.id === id ? { ...b, coverUrl } : b)),
        }));
    },

    updateBookMetadata: async (id: string, title: string, author: string) => {
        await invoke('update_book_metadata', { bookId: id, title, author });
        set((s) => ({
            books: s.books.map((b) => (b.id === id ? { ...b, title, author: author.trim() ? author : null } : b)),
        }));
    },
});
