import { useEffect, useState } from 'react';
import { Layers, Plus, Trash2, ArrowUpRight } from 'lucide-react';
import { useAppStore } from '../../../../stores';
import { CanvasPickerModal } from '../../../canvas/CanvasPickerModal';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { Skeleton } from '../../../../components/ui/Skeleton';
import { toast } from 'sonner';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';

export function CanvasTab() {
    const selectedSubjectId = useAppStore(s => s.selectedSubjectId);
    const {
        canvases,
        isLoadingCanvases,
        loadCanvases,
        setActiveCanvas,
        setActiveView,
        deleteCanvas
    } = useAppStore();

    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [canvasToDelete, setCanvasToDelete] = useState<string | null>(null);

    useEffect(() => {
        if (selectedSubjectId) {
            loadCanvases('subject', selectedSubjectId);
        }
    }, [selectedSubjectId, loadCanvases]);

    const handleCreateClick = () => {
        setIsPickerOpen(true);
    };

    const handleCanvasClick = (canvas: any) => {
        setActiveCanvas(canvas);
        setActiveView('canvas');
    };

    const handleDeleteConfirm = async () => {
        if (!canvasToDelete) return;
        try {
            await deleteCanvas(canvasToDelete);
            toast.success('Canvas deleted successfully');
            setCanvasToDelete(null);
            // Refresh list
            if (selectedSubjectId) {
                loadCanvases('subject', selectedSubjectId);
            }
        } catch (err) {
            toast.error('Failed to delete canvas');
        }
    };

    return (
        <div className="space-y-6 h-full flex flex-col text-left">
            <div className="flex justify-between items-center flex-shrink-0">
                <div>
                    <h3 className="text-lg font-bold text-pearl">whiteboards</h3>
                    <p className="text-xs text-ash/80">Brainstorm, sketch, and map concept relationships offline.</p>
                </div>
                <button
                    onClick={handleCreateClick}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-pearl rounded-lg text-xs font-bold transition-all interactive"
                >
                    <Plus size={14} /> New Whiteboard
                </button>
            </div>

            {isLoadingCanvases ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[1, 2, 3].map(i => (
                        <Skeleton key={i} className="h-32 rounded-xl" />
                    ))}
                </div>
            ) : canvases.length === 0 ? (
                <div className="flex-1 card py-12 rounded-[14px]">
                    <EmptyState
                        icon={<Layers />}
                        title="No Whiteboards Found"
                        subtitle="Create your first whiteboard canvas for this subject."
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 overflow-y-auto pr-1">
                    {canvases.map((c) => (
                        <div
                            key={c.id}
                            onClick={() => handleCanvasClick(c)}
                            className="glass-surface border border-glass-border/30 hover:border-indigo-500/30 rounded-xl p-4 bg-gradient-to-br from-midnight/20 to-abyss/30 hover:bg-indigo-500/5 transition-all duration-200 cursor-pointer shadow-lg flex flex-col justify-between h-32 group relative"
                        >
                            <div>
                                <div className="flex justify-between items-start">
                                    <h4 className="font-bold text-pearl text-sm group-hover:text-indigo-300 transition-colors truncate max-w-[85%]">{c.name}</h4>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setCanvasToDelete(c.id);
                                        }}
                                        className="text-ash/40 hover:text-flame opacity-0 group-hover:opacity-100 transition-opacity p-1"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                                <p className="text-[10px] text-ash/60 mt-1">
                                    Created: {new Date(c.createdAt).toLocaleDateString()}
                                </p>
                            </div>
                            <div className="flex justify-end mt-auto text-indigo-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">
                                <ArrowUpRight size={16} />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <CanvasPickerModal
                isOpen={isPickerOpen}
                onClose={() => setIsPickerOpen(false)}
                onCreate={(canvas) => {
                    handleCanvasClick(canvas);
                }}
                initialParentType="subject"
                initialParentId={selectedSubjectId || undefined}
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
