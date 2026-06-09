import { motion } from 'framer-motion';
import { X, ExternalLink } from 'lucide-react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { SubjectFile } from '../workspace.types';

interface PdfViewerModalProps {
    file: SubjectFile;
    onClose: () => void;
    onOpenExternal: () => void;
}

export function PdfViewerModal({ file, onClose, onOpenExternal }: PdfViewerModalProps) {
    // Tauri v2 converts the absolute OS path into a secure localhost asset URL
    // e.g., http://tauri.localhost/asset/C:/Users/houst/...
    const assetUrl = convertFileSrc(file.filePath);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="w-full h-full max-w-6xl max-h-[90vh] glass-surface rounded-2xl border border-glass-border flex flex-col overflow-hidden shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between p-4 bg-midnight/80 border-b border-glass-border">
                    <div className="pr-4">
                        <h2 className="text-xl font-display font-bold text-pearl line-clamp-1" title={file.fileName}>
                            {file.fileName}
                        </h2>
                        <p className="text-xs text-ash/70 mt-0.5">Built-in PDF Reader</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                            onClick={onOpenExternal}
                            className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-ash hover:text-pearl rounded-lg text-sm transition-colors border border-transparent hover:border-glass-border"
                            title="Open in System PDF Viewer"
                        >
                            <ExternalLink size={16} /> <span className="hidden sm:inline">Open External</span>
                        </button>
                        <div className="w-px h-6 bg-glass-border mx-1"></div>
                        <button
                            onClick={onClose}
                            className="p-2 text-ash hover:text-flame hover:bg-white/5 rounded-lg transition-colors"
                            title="Close"
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* PDF Body */}
                <div className="flex-1 bg-obsidian relative">
                    <object
                        data={assetUrl}
                        type="application/pdf"
                        className="absolute inset-0 w-full h-full"
                    >
                        {/* Fallback if object fails to load */}
                        <div className="flex flex-col items-center justify-center h-full text-center p-8">
                            <p className="text-pearl mb-4">Your browser does not support embedded PDFs.</p>
                            <button
                                onClick={onOpenExternal}
                                className="px-4 py-2 bg-crimson hover:bg-fire text-pearl rounded-lg font-medium transition-colors"
                            >
                                Open in System Viewer
                            </button>
                        </div>
                    </object>
                </div>
            </motion.div>
        </div>
    );
}
