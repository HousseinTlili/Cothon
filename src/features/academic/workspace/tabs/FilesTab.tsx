import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Plus, FileQuestion, Image as ImageIcon, FileCode, FileArchive, Trash2, ExternalLink } from 'lucide-react';
import { useAppStore } from '../../../../stores';
import { tauriApi } from '../../../../services/tauriApi';
import { SubjectFile } from '../workspace.types';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { Command } from '@tauri-apps/plugin-shell';
import { invoke } from '@tauri-apps/api/core';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { Skeleton } from '../../../../components/ui/Skeleton';
import { toast } from 'sonner';

// Optional: for PDFs we will eventually show an embedded viewer.
// For now, tracking if a file is clicked.

const getFileIcon = (type: string) => {
    switch (type) {
        case 'PDF': return <FileText size={24} className="text-red-400" />;
        case 'PNG': case 'JPG': case 'JPEG': case 'SVG': return <ImageIcon size={24} className="text-blue-400" />;
        case 'ZIP': case 'RAR': return <FileArchive size={24} className="text-amber-400" />;
        case 'TS': case 'JS': case 'RS': case 'PY': return <FileCode size={24} className="text-emerald-400" />;
        default: return <FileQuestion size={24} className="text-ash" />;
    }
};

export function FilesTab({ category }: { category: 'courses' | 'exams' | 'files' }) {
    const selectedSubjectId = useAppStore(s => s.selectedSubjectId);
    const setActivePdf = useAppStore(s => s.setActivePdf);
    const [files, setFiles] = useState<SubjectFile[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const loadFiles = async () => {
        if (!selectedSubjectId) return;
        setIsLoading(true);
        try {
            const allFiles = await tauriApi.workspace.getFiles(selectedSubjectId);
            setFiles(allFiles.filter(f => f.category === category));
        } catch (e) {
            console.error('Failed to load files:', e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadFiles();
    }, [selectedSubjectId, category]);

    const handleAddFile = async () => {
        if (!selectedSubjectId) return;
        try {
            const result = await openDialog({
                multiple: true,
                title: `Select ${category} files`,
            });

            if (!result) return;

            // Result can be a string (one file) or string[] (multiple files)
            const paths = Array.isArray(result) ? result : [result];

            // Read filenames from absolute paths
            for (const path of paths) {
                // Windows uses \, macOS/linux uses /
                const fileName = path.split(/[/\\]/).pop() || 'Unknown File';
                await tauriApi.workspace.addFile(selectedSubjectId, fileName, path, category);
            }

            await loadFiles();
            toast.success('Files added successfully');
        } catch (e) {
            console.error('Failed to add file:', e);
            toast.error('Failed to add file');
        }
    };

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        try {
            await tauriApi.workspace.deleteFile(id);
            setFiles(files.filter(f => f.id !== id));
            toast.success('File deleted');
        } catch (err) {
            console.error('Delete failed', err);
            toast.error('Failed to delete file');
        }
    };

    const handleOpenFile = async (file: SubjectFile) => {
        if (file.fileType === 'PDF') {
            // Set the global store PDF state — ExamsPage will switch to PdfWorkspace
            setActivePdf(file);
            // Log activity: opening a PDF = +1 point
            invoke('log_study_activity', {
                subjectId: selectedSubjectId ?? null,
                activityType: 'pdf_read',
                points: 1,
            }).catch(console.error);
            return;
        }

        try {
            // Because opener fails on some environments, use raw Command with powershell/sh
            const isWindows = navigator.platform.toLowerCase().includes('win');

            if (isWindows) {
                await Command.create('powershell', ['-Command', `Start-Process "${file.filePath}"`]).execute();
            } else {
                // Assuming macOS 'open' or Linux 'xdg-open'. Using 'open' as standard raw command alias if configured.
                // We'll try sh -c "open '/path'"
                await Command.create('sh', ['-c', `open "${file.filePath}" || xdg-open "${file.filePath}"`]).execute();
            }
            toast.success('Opened in system application');
        } catch (e) {
            console.error('Failed to open file via shell:', e);
            toast.error('Failed to open file');
        }
    };

    let title = "Documents";
    let desc = "Manage generic subject files.";
    if (category === 'courses') {
        title = "Course Materials";
        desc = "Upload and manage course PDFs and slides.";
    } else if (category === 'exams') {
        title = "Past Exams";
        desc = "Archive previous exams, corrections, and homework.";
    }

    return (
        <div className="space-y-6 animate-fade-in pb-8 h-full flex flex-col">
            <div className="flex items-center justify-between mb-2">
                <div>
                    <h2 className="text-2xl font-display font-bold text-pearl">{title}</h2>
                    <p className="text-ash text-sm">{desc}</p>
                </div>
                <button
                    onClick={handleAddFile}
                    className="flex items-center gap-2 px-4 py-2 bg-crimson hover:bg-fire text-pearl text-sm rounded-lg font-bold transition-colors shadow-glow-crimson interactive"
                >
                    <Plus size={16} /> Add Files
                </button>
            </div>

            {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-4">
                    {[1, 2, 3, 4].map(idx => (
                        <Skeleton key={idx} className="h-32 w-full rounded-xl" />
                    ))}
                </div>
            ) : files.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-12 mt-4">
                    <EmptyState
                        icon={<FileText />}
                        title="Vault is Empty"
                        subtitle={`No ${category} files uploaded yet. Add files to keep your workspace organized.`}
                        actionLabel="Browse Local Files"
                        onAction={handleAddFile}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-4">
                    <AnimatePresence>
                        {files.map(f => (
                            <motion.div
                                key={f.id}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                onClick={() => handleOpenFile(f)}
                                className="glass-surface p-4 rounded-xl border border-glass-border group cursor-pointer hover:border-crimson/40 hover:bg-white/5 transition-all flex flex-col justify-between"
                            >
                                <div className="flex items-start justify-between mb-4">
                                    <div className="bg-deep p-2 rounded-lg border border-glass-border">
                                        {getFileIcon(f.fileType)}
                                    </div>
                                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleOpenFile(f); }}
                                            className="text-ash hover:text-pearl p-1"
                                            title="Open in System"
                                        >
                                            <ExternalLink size={16} />
                                        </button>
                                        <button
                                            onClick={(e) => handleDelete(e, f.id)}
                                            className="text-ash hover:text-flame p-1"
                                            title="Delete"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="text-pearl font-medium text-sm line-clamp-2 mb-1" title={f.fileName}>
                                        {f.fileName}
                                    </h4>
                                    <div className="flex items-center justify-between mt-3">
                                        <span className="text-[10px] font-mono bg-glass-panel px-2 py-0.5 rounded text-ash">
                                            {f.fileType}
                                        </span>
                                        <span className="text-xs text-ash/50">
                                            {new Date(f.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            )}
        </div>
    );
}
