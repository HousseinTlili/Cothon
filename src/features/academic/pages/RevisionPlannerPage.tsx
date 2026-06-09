import { useEffect, useState } from 'react';
import { useAppStore } from '../../../stores';
import { invoke } from '@tauri-apps/api/core';
import { Brain, Plus, Check, Trash2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { cn } from '../../../lib/utils';

type RevisionBlock = {
    id: string; subjectId: string; examId: string | null;
    date: string; startTime: string; duration: number;
    technique: string; easeFactor: number; interval: number;
    repetition: number; quality: number | null;
    isCompleted: boolean; createdAt: string; updatedAt: string;
};

const QUALITY_LABELS = ['Blackout', 'Wrong', 'Hard', 'Due', 'Good', 'Perfect'];
const QUALITY_COLORS = ['text-flame', 'text-flame', 'text-amber', 'text-gold', 'text-pearl', 'text-pearl'];

export function RevisionPlannerPage() {
    const { subjects, exams, fetchSubjects, fetchExams } = useAppStore();
    const [blocks, setBlocks] = useState<RevisionBlock[]>([]);
    const [loading, setLoading] = useState(false);
    const [showForm, setShowForm] = useState(false);

    // Form
    const [subjectId, setSubjectId] = useState('');
    const [examId, setExamId] = useState('');
    const [technique, setTechnique] = useState('REVIEW');
    const [duration, setDuration] = useState(45);
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    const fetchBlocks = async () => {
        setLoading(true);
        try {
            const data = await invoke<RevisionBlock[]>('get_revision_blocks');
            setBlocks(data);
        } catch (e) {
            console.error('fetchBlocks error', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSubjects();
        fetchExams();
        fetchBlocks();
    }, [fetchSubjects, fetchExams]);

    const handleAddBlock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subjectId) return;
        try {
            const block = await invoke<RevisionBlock>('add_revision_block', {
                input: {
                    subjectId, examId: examId || null,
                    date, startTime: '09:00', duration, technique,
                },
            });
            setBlocks((prev) => [...prev, block]);
            setShowForm(false);
            toast.success('Revision block added');
        } catch (err) {
            toast.error('Failed to add revision block');
            console.error('add_revision_block error', err);
        }
    };

    const handleReview = async (blockId: string, quality: number) => {
        try {
            const updated = await invoke<RevisionBlock>('review_revision_block', { id: blockId, quality });
            setBlocks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        } catch (err) {
            console.error('review_revision_block error', err);
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await invoke('delete_revision_block', { id });
            setBlocks((prev) => prev.filter((b) => b.id !== id));
            toast.success('Revision block deleted');
        } catch (err) {
            toast.error('Failed to delete revision block');
            console.error('delete_revision_block error', err);
        }
    };

    const pending = blocks.filter((b) => !b.isCompleted);
    const done = blocks.filter((b) => b.isCompleted);

    return (
        <div className="space-y-6 animate-slide-up">
            {/* Header */}
            <header className="flex items-center justify-between border-b border-glass-border pb-4">
                <div>
                    <h2 className="text-2xl font-display text-crimson font-bold flex items-center gap-3">
                        <Brain size={28} />Revision Planner
                    </h2>
                    <p className="text-ash text-sm mt-0.5">SM-2 Spaced Repetition · {pending.length} pending · {done.length} done</p>
                </div>
                <button onClick={() => setShowForm((v) => !v)}
                    className="flex items-center gap-2 px-4 py-2 bg-crimson hover:bg-fire text-pearl rounded-lg text-sm font-bold transition-colors shadow-glow-crimson interactive">
                    <Plus size={16} /> Add Block
                </button>
            </header>

            {/* Add form */}
            {showForm && (
                <form onSubmit={handleAddBlock} className="glass-surface p-5 grid grid-cols-2 md:grid-cols-3 gap-3 animate-fade-in">
                    <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}
                        className="input-cothon appearance-none">
                        <option value="" disabled>Subject…</option>
                        {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <select value={examId} onChange={(e) => setExamId(e.target.value)}
                        className="input-cothon appearance-none">
                        <option value="">No Exam</option>
                        {exams.filter((ex) => !subjectId || ex.subjectId === subjectId).map((ex) => (
                            <option key={ex.id} value={ex.id}>{ex.title}</option>
                        ))}
                    </select>
                    <select value={technique} onChange={(e) => setTechnique(e.target.value)}
                        className="input-cothon appearance-none">
                        <option>REVIEW</option><option>ACTIVE_RECALL</option><option>MIND_MAP</option><option>PAST_PAPERS</option>
                    </select>
                    <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                        className="input-cothon" />
                    <input type="number" value={duration} min={15} max={180} step={15}
                        onChange={(e) => setDuration(Number(e.target.value))}
                        className="input-cothon" />
                    <button type="submit" className="bg-crimson hover:bg-fire text-pearl rounded-lg py-2 text-sm font-bold shadow-glow-crimson interactive">
                        Save Block
                    </button>
                </form>
            )}

            {loading && <Skeleton className="h-6 w-32" />}

            {/* Pending blocks */}
            {pending.length > 0 && (
                <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-ash uppercase tracking-widest">Pending</h3>
                    {pending.map((block) => {
                        const sub = subjects.find((s) => s.id === block.subjectId);
                        const exam = exams.find((e) => e.id === block.examId);
                        return (
                            <div key={block.id} className="glass-surface p-4 border-l-4 border-crimson group">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-ash">{sub?.name ?? '?'}</span>
                                            {exam && <span className="text-xs bg-midnight border border-glass-border px-2 py-0.5 rounded text-ash">{exam.title}</span>}
                                            <span className="text-xs bg-midnight border border-glass-border px-2 py-0.5 rounded text-ash">{block.technique}</span>
                                        </div>
                                        <p className="text-pearl font-medium">{block.date} · {block.duration} min</p>
                                        <p className="text-xs text-ash/70 mt-0.5">Interval: {block.interval}d · EF: {block.easeFactor.toFixed(2)} · Rep #{block.repetition}</p>
                                    </div>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <button onClick={() => handleDelete(block.id)}
                                                className="text-ash hover:text-flame opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                                <Trash2 size={16} />
                                            </button>
                                        </TooltipTrigger>
                                        <TooltipContent>Delete block</TooltipContent>
                                    </Tooltip>
                                </div>
                                {/* SM-2 Quality Buttons */}
                                <div className="mt-3 flex gap-1 flex-wrap">
                                    <p className="text-xs text-ash mr-2 self-center">Rate recall:</p>
                                    {QUALITY_LABELS.map((label, q) => (
                                        <button key={q} onClick={() => handleReview(block.id, q)}
                                            className={cn(
                                                'px-2 py-1 rounded text-xs font-medium border border-glass-border hover:border-crimson transition-all interactive',
                                                QUALITY_COLORS[q]
                                            )}>
                                            {q} · {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Done blocks */}
            {done.length > 0 && (
                <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-ash uppercase tracking-widest">Completed</h3>
                    {done.map((block) => {
                        const sub = subjects.find((s) => s.id === block.subjectId);
                        return (
                            <div key={block.id} className="glass-surface p-3 border-l-4 border-pearl/30 opacity-60 flex items-center justify-between group">
                                <div>
                                    <span className="text-sm text-pearl">{sub?.name} · {block.technique} · {block.duration}min</span>
                                    <span className="text-xs text-ash ml-3">
                                        Quality: {block.quality !== null ? QUALITY_LABELS[block.quality] : '?'} · Next in {block.interval}d
                                    </span>
                                </div>
                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Check size={16} className="text-pearl" />
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <button onClick={() => handleDelete(block.id)}><Trash2 size={16} className="text-ash hover:text-flame" /></button>
                                        </TooltipTrigger>
                                        <TooltipContent>Delete log</TooltipContent>
                                    </Tooltip>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {pending.length === 0 && done.length === 0 && !loading && (
                <EmptyState
                    icon={<RefreshCw />}
                    title="No Revision Blocks"
                    subtitle="Add a block to start your spaced repetition schedule."
                />
            )}
        </div>
    );
}
