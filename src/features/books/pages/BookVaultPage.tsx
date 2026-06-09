import { useState, useEffect } from 'react';
import { useAppStore } from '../../../stores';
import { Book } from '../../../stores/bookSlice';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { toast } from 'sonner';
import { convertFileSrc } from '@tauri-apps/api/core';
import { pdfjs } from 'react-pdf';
import {
    BookOpen, Plus, Trash2, Edit, Search, User, FileText, Check, X,
    Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { staggerContainer, fadeUp } from '../../../lib/animations';

// Configure PDF.js worker locally using Vite asset loading
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString();

export function BookVaultPage() {
    const {
        books,
        isLoadingBooks,
        fetchBooks,
        importBook,
        deleteBook,
        updateBookCover,
        updateBookMetadata,
        setActivePdf
    } = useAppStore();

    const [searchQuery, setSearchQuery] = useState('');
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [selectedBook, setSelectedBook] = useState<Book | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editAuthor, setEditAuthor] = useState('');
    const [isImporting, setIsImporting] = useState(false);

    useEffect(() => {
        fetchBooks();
    }, [fetchBooks]);

    // Handle book importing
    const handleImportBook = async () => {
        try {
            const selected = await openDialog({
                multiple: false,
                filters: [{ name: 'PDF Books', extensions: ['pdf'] }],
                title: 'Select PDF Book to Import',
            });

            if (!selected || typeof selected !== 'string') return;

            setIsImporting(true);
            toast.loading('Importing book metadata...', { id: 'import-book' });

            const newBook = await importBook(selected);
            toast.success(`"${newBook.title}" imported successfully!`, { id: 'import-book' });
            
            fetchBooks();
        } catch (e: any) {
            console.error(e);
            toast.error(e.message || 'Failed to import book', { id: 'import-book' });
        } finally {
            setIsImporting(false);
        }
    };

    // Open book in the PDF / AI workspace
    const handleOpenBook = (book: Book) => {
        setActivePdf({
            id: book.id,
            subjectId: 'BOOK', // Generic ID for books
            fileName: book.title,
            filePath: book.filePath,
            fileType: 'PDF',
            category: 'files',
            createdAt: book.createdAt
        });
    };

    // Trigger edit modal
    const handleEditClick = (e: React.MouseEvent, book: Book) => {
        e.stopPropagation();
        setSelectedBook(book);
        setEditTitle(book.title);
        setEditAuthor(book.author || '');
        setIsEditModalOpen(true);
    };

    // Save metadata changes
    const handleSaveMetadata = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedBook) return;

        try {
            await updateBookMetadata(selectedBook.id, editTitle, editAuthor);
            toast.success('Book details updated');
            setIsEditModalOpen(false);
            fetchBooks();
        } catch (e) {
            toast.error('Failed to update details');
        }
    };

    // Delete a book
    const handleDeleteBook = async (e: React.MouseEvent, book: Book) => {
        e.stopPropagation();
        if (confirm(`Are you sure you want to delete "${book.title}" from your library?`)) {
            try {
                await deleteBook(book.id);
                toast.success('Book removed from library');
                fetchBooks();
            } catch (e) {
                toast.error('Failed to delete book');
            }
        }
    };

    // Filters based on search
    const filteredBooks = books.filter(b => {
        const query = searchQuery.toLowerCase();
        return (
            b.title.toLowerCase().includes(query) ||
            (b.author && b.author.toLowerCase().includes(query))
        );
    });

    return (
        <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="w-full h-full p-6 md:p-7 pb-6 flex flex-col gap-6"
        >
            {/* Page Header */}
            <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-glass-border pb-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                        <BookOpen size={18} className="text-indigo-400" />
                    </div>
                    <div>
                        <h1 className="font-display font-bold text-lg text-pearl">Book Vault</h1>
                        <p className="text-xs text-ash">
                            Your local offline PDF library, paired with study AI companion
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Search bar */}
                    <div className="relative w-48 sm:w-60 shrink-0">
                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ash" />
                        <input
                            type="text"
                            placeholder="Search library..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full input-cothon !py-1.5 !pl-9 text-xs"
                        />
                    </div>

                    <button
                        onClick={handleImportBook}
                        disabled={isImporting}
                        className="flex items-center gap-1.5 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-pearl text-xs rounded-lg font-bold transition-all shrink-0 cursor-pointer shadow-[0_0_12px_rgba(99,102,241,0.2)] disabled:opacity-40"
                    >
                        {isImporting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                        Import Book
                    </button>
                </div>
            </motion.div>

            {/* Catalog Grid */}
            <motion.div variants={fadeUp} className="flex-1 overflow-y-auto pb-12">
                {isLoadingBooks ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                            <div key={i} className="aspect-[3/4] rounded-2xl bg-white/5 border border-glass-border animate-pulse" />
                        ))}
                    </div>
                ) : filteredBooks.length === 0 ? (
                    <div className="text-center py-20 flex flex-col items-center justify-center gap-3">
                        <BookOpen size={36} className="text-ash/40 animate-pulse" />
                        <h3 className="text-sm font-semibold text-pearl">No books in vault</h3>
                        <p className="text-xs text-ash max-w-xs leading-normal">
                            Click "Import Book" on the top right to select offline PDF files and add them to your library.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                        {filteredBooks.map((book) => (
                            <motion.div
                                key={book.id}
                                whileHover={{ y: -4 }}
                                onClick={() => handleOpenBook(book)}
                                className="group glass-surface p-2 rounded-2xl border border-glass-border hover:border-indigo-500/40 hover:bg-white/5 transition-all flex flex-col cursor-pointer overflow-hidden relative"
                            >
                                {/* Cover Art Container */}
                                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-black/40 border border-glass-border flex items-center justify-center text-ash shrink-0 shadow-lg relative">
                                    {book.coverUrl ? (
                                        <img
                                            src={book.coverUrl}
                                            alt={book.title}
                                            className="w-full h-full object-cover"
                                            loading="lazy"
                                        />
                                    ) : (
                                        <div className="flex flex-col items-center gap-2 p-3 text-center">
                                            <FileText size={24} className="text-indigo-400 animate-pulse" />
                                            <span className="text-[10px] text-ash/80 truncate max-w-full font-medium leading-normal px-2">
                                                Generating Cover…
                                            </span>
                                            <BackgroundCoverGenerator book={book} onCoverGenerated={updateBookCover} />
                                        </div>
                                    )}

                                    {/* Action overlays on hover */}
                                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                        <button
                                            onClick={(e) => handleEditClick(e, book)}
                                            className="p-1.5 bg-black/80 hover:bg-indigo-500 border border-glass-border/60 text-pearl rounded-lg hover:scale-105 transition"
                                            title="Edit Metadata"
                                        >
                                            <Edit size={12} />
                                        </button>
                                        <button
                                            onClick={(e) => handleDeleteBook(e, book)}
                                            className="p-1.5 bg-black/80 hover:bg-red-500 border border-glass-border/60 text-pearl rounded-lg hover:scale-105 transition"
                                            title="Delete Book"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </div>

                                {/* Text Details */}
                                <div className="p-2 text-left truncate flex-1 flex flex-col justify-end mt-2.5">
                                    <h4 className="text-xs font-bold text-pearl truncate leading-tight group-hover:text-indigo-300 transition-colors" title={book.title}>
                                        {book.title}
                                    </h4>
                                    <p className="text-[10px] text-ash/85 truncate mt-1 flex items-center gap-1">
                                        <User size={10} className="shrink-0 text-ash/50" />
                                        {book.author || 'Unknown Author'}
                                    </p>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </motion.div>

            {/* Edit Metadata Modal */}
            <AnimatePresence>
                {isEditModalOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.form
                            onSubmit={handleSaveMetadata}
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="w-full max-w-sm glass-surface p-5 rounded-2xl border border-glass-border space-y-4"
                        >
                            <div className="flex justify-between items-center border-b border-glass-border pb-2">
                                <h3 className="font-display font-bold text-sm text-indigo-400">Edit Book details</h3>
                                <button type="button" onClick={() => setIsEditModalOpen(false)} className="text-ash hover:text-pearl">
                                    <X size={15} />
                                </button>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <label className="text-[10px] uppercase font-bold text-ash/70 block mb-1">Book Title</label>
                                    <input
                                        type="text"
                                        value={editTitle}
                                        onChange={e => setEditTitle(e.target.value)}
                                        className="w-full input-cothon text-xs"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase font-bold text-ash/70 block mb-1">Author</label>
                                    <input
                                        type="text"
                                        placeholder="Author name..."
                                        value={editAuthor}
                                        onChange={e => setEditAuthor(e.target.value)}
                                        className="w-full input-cothon text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 border-t border-glass-border/40 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="px-3.5 py-1.5 rounded-lg border border-glass-border hover:bg-white/5 text-xs text-ash hover:text-pearl font-semibold transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-3.5 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-pearl text-xs font-bold transition flex items-center gap-1 shadow-[0_0_8px_rgba(99,102,241,0.25)]"
                                >
                                    <Check size={12} />
                                    Save Details
                                </button>
                            </div>
                        </motion.form>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

// Background Cover Generator Component using PDF.js canvas rendering
interface GeneratorProps {
    book: Book;
    onCoverGenerated: (id: string, coverUrl: string) => Promise<void>;
}
function BackgroundCoverGenerator({ book, onCoverGenerated }: GeneratorProps) {
    useEffect(() => {
        let isCancelled = false;

        const generateCover = async () => {
            let pdf: any = null;
            try {
                const assetUrl = convertFileSrc(book.filePath);
                
                // Load PDF Document
                const loadingTask = pdfjs.getDocument(assetUrl);
                pdf = await loadingTask.promise;
                
                if (isCancelled) return;

                // Render page 1
                const page = await pdf.getPage(1);
                
                // Render at a small scale for thumbnail (width ~ 150px or 200px)
                const originalViewport = page.getViewport({ scale: 1.0 });
                const desiredWidth = 180;
                const scale = desiredWidth / originalViewport.width;
                const viewport = page.getViewport({ scale });

                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                if (!context) return;

                canvas.width = viewport.width;
                canvas.height = viewport.height;

                const renderContext = {
                    canvasContext: context,
                    viewport: viewport,
                    canvas: canvas
                };

                await page.render(renderContext as any).promise;

                if (isCancelled) return;

                // Convert to dataUrl (JPEG format for performance/compression)
                const coverBase64 = canvas.toDataURL('image/jpeg', 0.8);
                
                // Save to SQLite via store action
                await onCoverGenerated(book.id, coverBase64);
            } catch (err) {
                console.error(`Failed to generate cover for book "${book.title}":`, err);
            } finally {
                if (pdf) {
                    try {
                        await pdf.destroy();
                    } catch (e) {
                        console.error('Error destroying PDF document:', e);
                    }
                }
            }
        };

        generateCover();

        return () => {
            isCancelled = true;
        };
    }, [book, onCoverGenerated]);

    return null;
}
