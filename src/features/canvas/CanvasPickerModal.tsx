import { useState } from 'react';
import { useAppStore } from '../../stores';
import { X, FolderOpen, BookOpen, Layers } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CanvasPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreate: (canvas: any) => void;
    initialParentType?: 'project' | 'subject';
    initialParentId?: string;
}

export function CanvasPickerModal({
    isOpen,
    onClose,
    onCreate,
    initialParentType,
    initialParentId
}: CanvasPickerModalProps) {
    const { subjects, projects, createCanvas } = useAppStore();
    const [name, setName] = useState('');
    const [parentType, setParentType] = useState<'standalone' | 'project' | 'subject'>(
        initialParentType || 'standalone'
    );
    const [parentId, setParentId] = useState<string>(initialParentId || '');

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;

        const input = {
            name: name.trim(),
            parentType: parentType === 'standalone' ? null : parentType,
            parentId: parentType === 'standalone' ? null : parentId || null
        };

        try {
            const canvas = await createCanvas(input);
            onCreate(canvas);
            setName('');
            onClose();
        } catch (error) {
            console.error('Failed to create canvas:', error);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="glass-surface border border-glass-border/40 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-200">
                {/* Modal Header */}
                <div className="flex justify-between items-center border-b border-glass-border/20 px-6 py-4">
                    <h3 className="font-display font-semibold text-lg text-pearl flex items-center gap-2">
                        <Layers size={18} className="text-indigo-400" />
                        Create New Canvas
                    </h3>
                    <button
                        onClick={onClose}
                        className="text-ash hover:text-pearl transition-colors interactive"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Modal Body */}
                <form onSubmit={handleSubmit} className="p-6 space-y-4 text-left">
                    <div className="space-y-1">
                        <label className="text-xs font-semibold text-ash/80 ml-1">Canvas Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. System Architecture Diagram"
                            className="input-cothon w-full"
                            required
                            autoFocus
                        />
                    </div>

                    {!initialParentType && (
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-ash/80 ml-1 block">Context Association</label>
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setParentType('standalone');
                                        setParentId('');
                                    }}
                                    className={cn(
                                        "py-2 px-3 text-xs rounded-xl border font-medium transition-all flex flex-col items-center gap-1.5 justify-center interactive",
                                        parentType === 'standalone'
                                            ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-300"
                                            : "bg-white/5 border-glass-border text-ash hover:text-pearl"
                                    )}
                                >
                                    <Layers size={14} />
                                    <span>Standalone</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setParentType('project');
                                        setParentId(projects[0]?.id || '');
                                    }}
                                    className={cn(
                                        "py-2 px-3 text-xs rounded-xl border font-medium transition-all flex flex-col items-center gap-1.5 justify-center interactive",
                                        parentType === 'project'
                                            ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-300"
                                            : "bg-white/5 border-glass-border text-ash hover:text-pearl"
                                    )}
                                >
                                    <FolderOpen size={14} />
                                    <span>Project</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setParentType('subject');
                                        setParentId(subjects[0]?.id || '');
                                    }}
                                    className={cn(
                                        "py-2 px-3 text-xs rounded-xl border font-medium transition-all flex flex-col items-center gap-1.5 justify-center interactive",
                                        parentType === 'subject'
                                            ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-300"
                                            : "bg-white/5 border-glass-border text-ash hover:text-pearl"
                                    )}
                                >
                                    <BookOpen size={14} />
                                    <span>Subject</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {parentType === 'project' && !initialParentType && (
                        <div className="space-y-1 animate-in slide-in-from-top duration-150">
                            <label className="text-xs font-semibold text-ash/80 ml-1">Select Project</label>
                            <select
                                value={parentId}
                                onChange={(e) => setParentId(e.target.value)}
                                className="input-cothon w-full appearance-none"
                                required
                            >
                                <option value="" disabled>Choose a project...</option>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {parentType === 'subject' && !initialParentType && (
                        <div className="space-y-1 animate-in slide-in-from-top duration-150">
                            <label className="text-xs font-semibold text-ash/80 ml-1">Select Subject</label>
                            <select
                                value={parentId}
                                onChange={(e) => setParentId(e.target.value)}
                                className="input-cothon w-full appearance-none"
                                required
                            >
                                <option value="" disabled>Choose a subject...</option>
                                {subjects.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 border-t border-glass-border/20 pt-4 mt-6">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-xs font-semibold bg-white/5 border border-glass-border hover:bg-white/10 rounded-xl text-pearl transition-colors interactive"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 text-xs font-bold bg-indigo-500 hover:bg-indigo-600 rounded-xl text-white transition-colors interactive"
                        >
                            Create Canvas
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
