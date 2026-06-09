import { useState, useEffect } from 'react';
import { useAppStore } from '../../../stores';
import { ArrowLeft, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { PdfAIAssistant } from '../../../features/ai/components/PdfAIAssistant';

// Set up the react-pdf worker locally using Vite asset loading
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString();

export function PdfWorkspace() {
    const activePdf = useAppStore(s => s.activePdf);
    const setActivePdf = useAppStore(s => s.setActivePdf);

    const [numPages, setNumPages] = useState<number>();
    const [scale, setScale] = useState<number>(1.2);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageInputValue, setPageInputValue] = useState<string>('1');

    // Fetch saved page progress
    useEffect(() => {
        if (!activePdf) return;
        invoke<number>('get_pdf_progress', { pdfId: activePdf.id })
            .then((page) => {
                const startPage = page || 1;
                setCurrentPage(startPage);
                setPageInputValue(startPage.toString());
            })
            .catch((err) => {
                console.error('Failed to get PDF progress:', err);
                setCurrentPage(1);
                setPageInputValue('1');
            });
    }, [activePdf]);

    // Update input value when currentPage changes
    useEffect(() => {
        setPageInputValue(currentPage.toString());
    }, [currentPage]);

    const saveProgress = (pageNum: number) => {
        if (!activePdf) return;
        invoke('save_pdf_progress', { pdfId: activePdf.id, page: pageNum })
            .catch((err) => console.error('Failed to save PDF progress:', err));
    };

    const jumpToPage = (pageNum: number) => {
        if (!numPages) return;
        const validPage = Math.max(1, Math.min(numPages, pageNum));
        setCurrentPage(validPage);
        saveProgress(validPage);
    };

    const handleNextPage = () => {
        if (numPages && currentPage < numPages) {
            const next = currentPage + 1;
            setCurrentPage(next);
            saveProgress(next);
        }
    };

    const handlePrevPage = () => {
        if (currentPage > 1) {
            const prev = currentPage - 1;
            setCurrentPage(prev);
            saveProgress(prev);
        }
    };

    const handlePageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPageInputValue(e.target.value);
    };

    const handlePageInputBlur = () => {
        const val = parseInt(pageInputValue, 10);
        if (!isNaN(val)) {
            jumpToPage(val);
        } else {
            setPageInputValue(currentPage.toString());
        }
    };

    const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handlePageInputBlur();
            e.currentTarget.blur();
        }
    };

    // Keyboard controls for page turn
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
                return;
            }

            if (e.key === 'ArrowRight' || e.key === 'PageDown') {
                handleNextPage();
            } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
                handlePrevPage();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentPage, numPages]);

    if (!activePdf) return null;

    const navBack = () => setActivePdf(null);
    const handleLoadSuccess = ({ numPages }: { numPages: number }) => setNumPages(numPages);

    const assetUrl = convertFileSrc(activePdf.filePath);

    return (
        <div className="fixed inset-0 z-50 flex bg-abyss animate-fade-in text-pearl">
            {/* LEFT PANEL: Reader */}
            <div className="flex-1 flex flex-col h-full overflow-hidden border-r border-glass-border">
                {/* PDF Toolbar */}
                <div className="h-14 bg-midnight flex items-center justify-between px-4 border-b border-glass-border shrink-0">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={navBack}
                            className="p-2 bg-glass-panel hover:bg-glass-surface rounded-lg transition-colors border border-glass-border shadow-sm text-ash hover:text-pearl shrink-0 cursor-pointer"
                        >
                            <ArrowLeft size={18} />
                        </button>
                        <div className="h-6 w-px bg-glass-border shrink-0" />
                        <div>
                            <h2 className="font-display font-medium text-sm line-clamp-1 max-w-[200px] xl:max-w-xs" title={activePdf.fileName}>
                                {activePdf.fileName}
                            </h2>
                        </div>
                    </div>

                    {/* Pagination Controls */}
                    <div className="flex items-center gap-2 bg-black/40 rounded-lg p-1 border border-glass-border/50">
                        <button
                            onClick={handlePrevPage}
                            disabled={currentPage <= 1}
                            className="p-1.5 hover:bg-white/10 rounded-md text-ash hover:text-pearl transition disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                            title="Previous Page"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-ash">
                            <input
                                type="text"
                                value={pageInputValue}
                                onChange={handlePageInputChange}
                                onBlur={handlePageInputBlur}
                                onKeyDown={handlePageInputKeyDown}
                                className="w-10 bg-abyss border border-glass-border/60 rounded px-1 py-0.5 text-center text-pearl focus:outline-none focus:border-crimson/50 text-xs"
                            />
                            <span>/ {numPages || '?'}</span>
                        </div>
                        <button
                            onClick={handleNextPage}
                            disabled={numPages ? currentPage >= numPages : false}
                            className="p-1.5 hover:bg-white/10 rounded-md text-ash hover:text-pearl transition disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                            title="Next Page"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 bg-black/40 rounded-lg p-1 border border-glass-border/50">
                            <button
                                onClick={() => setScale((s: number) => Math.max(0.5, s - 0.2))}
                                className="p-1.5 hover:bg-white/10 rounded-md text-ash hover:text-pearl transition cursor-pointer"
                                title="Zoom Out"
                            >
                                <ZoomOut size={16} />
                            </button>
                            <span className="text-xs font-mono font-medium text-ash w-12 text-center">
                                {Math.round(scale * 100)}%
                            </span>
                            <button
                                onClick={() => setScale((s: number) => Math.min(3, s + 0.2))}
                                className="p-1.5 hover:bg-white/10 rounded-md text-ash hover:text-pearl transition cursor-pointer"
                                title="Zoom In"
                            >
                                <ZoomIn size={16} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* PDF Canvas */}
                <div className="flex-1 overflow-auto bg-black/60 p-6 scrollbar-thin flex items-center justify-center">
                    <div className="shadow-2xl my-auto">
                        <Document
                            file={assetUrl}
                            onLoadSuccess={handleLoadSuccess}
                            loading={
                                <div className="p-12 text-center text-ash animate-pulse text-xs font-mono">
                                    Loading Document Engine...
                                </div>
                            }
                        >
                            {numPages && (
                                <div className="rounded-xl overflow-hidden border border-glass-border bg-white shadow-xl animate-fade-in">
                                    <Page
                                        pageNumber={currentPage}
                                        scale={scale}
                                        renderTextLayer={true}
                                        renderAnnotationLayer={true}
                                        className="bg-white"
                                    />
                                </div>
                            )}
                        </Document>
                    </div>
                </div>
            </div>

            {/* RIGHT PANEL: AI Assistant */}
            <div className="w-80 shrink-0 flex flex-col h-full border-l border-glass-border/60">
                <PdfAIAssistant
                    pdfId={activePdf.id}
                    fileName={activePdf.fileName}
                    filePath={activePdf.filePath}
                />
            </div>
        </div>
    );
}
