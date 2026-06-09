import { useState, useEffect, useRef, useMemo } from 'react';
import { Excalidraw } from '@excalidraw/excalidraw';
import { useAppStore } from '../../stores';
import { CanvasPickerModal } from './CanvasPickerModal';
import { 
    Plus, Trash2, Edit3, Layers, Loader2, BookOpen, FolderOpen, 
    Check, SidebarClose, SidebarOpen 
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { cn } from '../../lib/utils';

export default function CanvasPage() {
    const {
        canvases,
        activeCanvas,
        isLoadingCanvases,
        loadCanvases,
        updateCanvas,
        deleteCanvas,
        setActiveCanvas,
        projects,
        subjects
    } = useAppStore();

    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [isRenameOpen, setIsRenameOpen] = useState(false);
    const [renameValue, setRenameValue] = useState('');
    const [canvasToDelete, setCanvasToDelete] = useState<string | null>(null);
    const [showSidebar, setShowSidebar] = useState(true);

    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Initial load of canvases
    useEffect(() => {
        loadCanvases();
    }, [loadCanvases]);

    // Update rename state when active canvas changes
    useEffect(() => {
        if (activeCanvas) {
            setRenameValue(activeCanvas.name);
        }
    }, [activeCanvas]);

    // Handle autosave: triggered whenever Excalidraw calls onChange
    const handleExcalidrawChange = (elements: readonly any[], appState: any) => {
        if (!activeCanvas) return;

        // Skip saving if there is no elements or it's loading
        if (elements.length === 0 && !activeCanvas.canvasData) return;

        // Debounce database write (2 seconds)
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }

        saveTimeoutRef.current = setTimeout(async () => {
            const dataToSave = JSON.stringify({
                elements,
                appState: {
                    theme: appState.theme,
                    viewBackgroundColor: appState.viewBackgroundColor,
                    gridSize: appState.gridSize,
                },
            });

            // Prevent writing if it's unchanged
            if (dataToSave === activeCanvas.canvasData) return;

            try {
                await updateCanvas(activeCanvas.id, activeCanvas.name, dataToSave);
            } catch (err) {
                console.error('Failed to autosave canvas:', err);
            }
        }, 2000);
    };

    // Cleanup timeout on unmount
    useEffect(() => {
        return () => {
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
            }
        };
    }, []);

    // Helper: parse canvas initial data
    const parsedInitialData = useMemo(() => {
        if (!activeCanvas || !activeCanvas.canvasData) return null;
        try {
            const parsed = JSON.parse(activeCanvas.canvasData);
            return {
                elements: parsed.elements || [],
                appState: {
                    theme: 'dark',
                    ...parsed.appState,
                },
            };
        } catch (e) {
            console.error('Error parsing canvas data:', e);
            return null;
        }
    }, [activeCanvas]);

    const handleRenameSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeCanvas || !renameValue.trim()) return;

        try {
            await updateCanvas(activeCanvas.id, renameValue.trim(), activeCanvas.canvasData);
            setIsRenameOpen(false);
            toast.success('Canvas renamed successfully');
        } catch (err) {
            toast.error('Failed to rename canvas');
        }
    };

    const handleDeleteConfirm = async () => {
        if (!canvasToDelete) return;
        try {
            await deleteCanvas(canvasToDelete);
            toast.success('Canvas deleted successfully');
            setCanvasToDelete(null);
        } catch (err) {
            toast.error('Failed to delete canvas');
        }
    };

    // Find parent object name to show as a context badge
    const getContextInfo = (canvas: any) => {
        if (!canvas.parentType || !canvas.parentId) return null;
        if (canvas.parentType === 'project') {
            const proj = projects.find(p => p.id === canvas.parentId);
            return { name: proj?.name || 'Unknown Project', icon: <FolderOpen size={10} className="text-indigo-400" /> };
        }
        if (canvas.parentType === 'subject') {
            const subj = subjects.find(s => s.id === canvas.parentId);
            return { name: subj?.name || 'Unknown Subject', icon: <BookOpen size={10} className="text-emerald-400" /> };
        }
        return null;
    };

    return (
        <div className="flex-1 flex h-full overflow-hidden text-left bg-midnight/30 relative">
            {/* Canvases Sidebar */}
            <div className={cn(
                "glass-surface border-r border-glass-border/30 h-full flex flex-col transition-all duration-300 z-10",
                showSidebar ? "w-64" : "w-0 overflow-hidden"
            )}>
                {/* Sidebar Header */}
                <div className="p-4 border-b border-glass-border/20 flex justify-between items-center">
                    <h3 className="font-display font-bold text-pearl text-sm flex items-center gap-2">
                        <Layers size={16} className="text-indigo-400" />
                        Canvas Gallery
                    </h3>
                    <button
                        onClick={() => setIsPickerOpen(true)}
                        className="p-1 bg-indigo-600 hover:bg-indigo-500 rounded text-pearl transition-all interactive"
                        title="New Canvas"
                    >
                        <Plus size={14} />
                    </button>
                </div>

                {/* Canvas List */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1.5 scrollbar-thin">
                    {isLoadingCanvases ? (
                        <div className="flex items-center justify-center py-12 text-ash text-xs gap-2">
                            <Loader2 size={14} className="animate-spin" />
                            <span>Loading canvases...</span>
                        </div>
                    ) : canvases.length === 0 ? (
                        <div className="text-center py-12 text-ash/40 text-xs italic">
                            No canvases created yet.
                        </div>
                    ) : (
                        canvases.map((c) => {
                            const context = getContextInfo(c);
                            const isActive = activeCanvas?.id === c.id;
                            return (
                                <div
                                    key={c.id}
                                    onClick={() => setActiveCanvas(c)}
                                    className={cn(
                                        "p-3 rounded-xl border transition-all cursor-pointer text-left flex flex-col gap-1 relative group/item",
                                        isActive
                                            ? "bg-indigo-500/10 border-indigo-500/30 shadow-glow-indigo/5"
                                            : "bg-transparent border-transparent hover:bg-white/5 hover:border-glass-border/20"
                                    )}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className={cn(
                                            "font-medium text-xs truncate max-w-[170px]",
                                            isActive ? "text-indigo-300" : "text-pearl group-hover/item:text-pearl"
                                        )}>
                                            {c.name}
                                        </span>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setCanvasToDelete(c.id);
                                            }}
                                            className="text-ash/40 hover:text-flame opacity-0 group-hover/item:opacity-100 transition-opacity p-0.5"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                    {context && (
                                        <div className="flex items-center gap-1 text-[9px] text-ash/60 mt-1 font-medium bg-black/25 px-1.5 py-0.5 rounded-full w-fit">
                                            {context.icon}
                                            <span className="truncate max-w-[140px]">{context.name}</span>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Sidebar toggle button */}
            <div className="absolute left-0 bottom-4 z-20 pl-2">
                <button
                    onClick={() => setShowSidebar(!showSidebar)}
                    className="p-1.5 rounded-lg bg-zinc-950 border border-glass-border/40 text-ash hover:text-pearl shadow-lg transition-all"
                >
                    {showSidebar ? <SidebarClose size={14} /> : <SidebarOpen size={14} />}
                </button>
            </div>

            {/* Main Board Editor */}
            <div className="flex-1 flex flex-col h-full min-w-0">
                {activeCanvas ? (
                    <div className="flex-1 flex flex-col h-full relative">
                        {/* Editor Header / Title bar */}
                        <div className="bg-zinc-950/40 border-b border-glass-border/20 px-6 py-3 flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                {isRenameOpen ? (
                                    <form onSubmit={handleRenameSubmit} className="flex items-center gap-1.5">
                                        <input
                                            type="text"
                                            value={renameValue}
                                            onChange={(e) => setRenameValue(e.target.value)}
                                            className="input-cothon py-1 text-sm max-w-xs focus:ring-1 focus:ring-indigo-500"
                                            required
                                            autoFocus
                                        />
                                        <button
                                            type="submit"
                                            className="p-1 bg-indigo-600 hover:bg-indigo-500 rounded text-pearl transition-all"
                                        >
                                            <Check size={14} />
                                        </button>
                                    </form>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <h2 className="font-bold text-pearl text-sm">{activeCanvas.name}</h2>
                                        <button
                                            onClick={() => setIsRenameOpen(true)}
                                            className="text-ash/60 hover:text-pearl transition-colors"
                                        >
                                            <Edit3 size={12} />
                                        </button>
                                    </div>
                                )}
                                
                                {getContextInfo(activeCanvas) && (
                                    <div className="flex items-center gap-1 text-[10px] text-ash/80 bg-zinc-900 border border-glass-border/40 px-2.5 py-0.5 rounded-full">
                                        {getContextInfo(activeCanvas)?.icon}
                                        <span>{getContextInfo(activeCanvas)?.name}</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="text-[10px] text-ash/50 font-mono italic">Changes autosaved locally</span>
                            </div>
                        </div>

                        {/* Excalidraw Area */}
                        <div className="flex-1 relative overflow-hidden bg-[#121214]">
                            <Excalidraw
                                key={activeCanvas.id}
                                initialData={parsedInitialData || undefined}
                                onChange={handleExcalidrawChange}
                                theme="dark"
                            />
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
                        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                            <Layers size={32} />
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-base font-bold text-pearl">No Canvas Active</h3>
                            <p className="text-xs text-ash max-w-sm">Select an existing whiteboard from the side gallery or build a new sandbox.</p>
                        </div>
                        <button
                            onClick={() => setIsPickerOpen(true)}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-pearl rounded-xl text-xs font-bold transition-all interactive"
                        >
                            Create Whiteboard
                        </button>
                    </div>
                )}
            </div>

            {/* Modals */}
            <CanvasPickerModal
                isOpen={isPickerOpen}
                onClose={() => setIsPickerOpen(false)}
                onCreate={(canvas) => setActiveCanvas(canvas)}
            />

            <ConfirmDialog
                open={!!canvasToDelete}
                onOpenChange={(open) => { if (!open) setCanvasToDelete(null); }}
                title="Delete Whiteboard?"
                description="This will permanently delete this whiteboard canvas and erase all diagram elements. This action cannot be undone."
                confirmText="Delete Canvas"
                onConfirm={handleDeleteConfirm}
            />
        </div>
    );
}
