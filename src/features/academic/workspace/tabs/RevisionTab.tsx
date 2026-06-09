import { useState, useEffect } from 'react';
import { Brain, Calendar, Target, Zap, CheckCircle2, Circle } from 'lucide-react';
import { useAppStore } from '../../../../stores';
import { tauriApi } from '../../../../services/tauriApi';
import { SubjectRevision } from '../workspace.types';
import { cn } from '../../../../lib/utils';
import { format } from 'date-fns';
import { invoke } from '@tauri-apps/api/core';
import { Skeleton } from '../../../../components/ui/Skeleton';
import { toast } from 'sonner';

export function RevisionTab() {
    const selectedSubjectId = useAppStore(s => s.selectedSubjectId);

    const [revisions, setRevisions] = useState<SubjectRevision[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);

    // Form state
    const [examDate, setExamDate] = useState('');
    const [difficulty, setDifficulty] = useState(3);

    const loadRevisions = async () => {
        if (!selectedSubjectId) return;
        setIsLoading(true);
        try {
            const data = await tauriApi.workspace.getRevisions(selectedSubjectId);
            setRevisions(data);
        } catch (e) {
            console.error('Failed to load revisions', e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadRevisions();
    }, [selectedSubjectId]);

    const handleMarkComplete = async (rev: SubjectRevision) => {
        try {
            await invoke('review_revision_block', {
                id: rev.id,
                quality: 4, // Good review
            });
            // Log +3 activity points for completing a revision
            invoke('log_study_activity', {
                subjectId: selectedSubjectId ?? null,
                activityType: 'revision',
                points: 3,
            }).catch(console.error);
            await loadRevisions();
            toast.success('Session completed');
        } catch (e) {
            console.error('Failed to mark revision complete', e);
            toast.error('Failed to update session');
        }
    };

    const handleGenerate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedSubjectId || !examDate) return;

        setIsGenerating(true);
        try {
            // ISO 8601 string or format expected by Rust
            const formattedDate = new Date(examDate).toISOString();
            await tauriApi.workspace.generatePlan(selectedSubjectId, formattedDate, difficulty);
            await loadRevisions();
            toast.success('Study plan generated');
        } catch (error) {
            console.error('Failed to generate study plan', error);
            toast.error('Failed to generate plan');
        } finally {
            setIsGenerating(false);
        }
    };

    if (!selectedSubjectId) return null;

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 max-w-xl mx-auto space-y-4">
                <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
        );
    }

    return (
        <div className="h-full animate-fade-in pb-8">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-2xl font-display font-bold text-pearl flex items-center gap-2">
                        <Brain className="text-purple-400" />
                        Smart Study Planner
                    </h2>
                    <p className="text-ash text-sm">AI-driven spaced repetition schedules tailored to your exams.</p>
                </div>
            </div>

            {revisions.length === 0 ? (
                // GENERATOR FORM
                <div className="max-w-xl mx-auto mt-12">
                    <div className="glass-surface p-8 rounded-2xl border border-glass-border shadow-2xl relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-1000 -z-10" />

                        <div className="text-center mb-8">
                            <div className="w-16 h-16 bg-purple-500/10 rounded-2xl border border-purple-500/20 flex items-center justify-center mx-auto mb-4">
                                <Zap size={32} className="text-purple-400" />
                            </div>
                            <h3 className="text-xl font-display font-medium text-pearl">Generate Study Plan</h3>
                            <p className="text-sm text-ash/70 mt-1">
                                Enter your exam date and expected difficulty. Cothon will calculate the optimal spaced revision sessions.
                            </p>
                        </div>

                        <form onSubmit={handleGenerate} className="space-y-6">
                            <div>
                                <label className="block text-xs uppercase tracking-wider text-ash/70 font-bold mb-2 ml-1">
                                    Target Exam Date
                                </label>
                                <div className="relative">
                                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-ash/50" size={18} />
                                    <input
                                        type="date"
                                        required
                                        min={new Date().toISOString().split('T')[0]}
                                        value={examDate}
                                        onChange={(e) => setExamDate(e.target.value)}
                                        className="input-cothon pl-10"
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-2 ml-1">
                                    <label className="text-xs uppercase tracking-wider text-ash/70 font-bold">
                                        Perceived Difficulty (1-5)
                                    </label>
                                    <span className="text-xs font-mono text-purple-400 font-bold">{difficulty}/5</span>
                                </div>
                                <div className="relative">
                                    <Target className="absolute left-3 top-1/2 -translate-y-1/2 text-ash/50" size={18} />
                                    <input
                                        type="range"
                                        min="1" max="5" step="1"
                                        value={difficulty}
                                        onChange={(e) => setDifficulty(parseInt(e.target.value))}
                                        className="w-full h-12 bg-transparent appearance-none cursor-pointer pl-10 custom-range"
                                        style={{ "--thumb-color": "#a855f7" } as React.CSSProperties} // Requires custom CSS or inline styling
                                    />
                                    <div className="flex justify-between px-10 text-[10px] text-ash/40 font-mono mt-1">
                                        <span>Easy</span>
                                        <span>Medium</span>
                                        <span>Brutal</span>
                                    </div>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isGenerating || !examDate}
                                className="w-full flex items-center justify-center gap-2 py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold shadow-glow-purple transition-all interactive"
                            >
                                {isGenerating ? (
                                    <span className="animate-pulse">Synthesizing Neural Pathway...</span>
                                ) : (
                                    <>
                                        <Brain size={18} />
                                        Initialize Neural Spacing
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            ) : (
                // PLAN VIEWER
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Progress Sidebar */}
                    <div className="glass-surface p-6 rounded-xl border border-glass-border h-fit sticky top-6">
                        <h3 className="font-display font-medium text-pearl mb-6">Study Overview</h3>

                        <div className="space-y-4">
                            <div className="bg-midnight/30 p-4 rounded-lg border border-glass-border">
                                <span className="text-xs text-ash/60 uppercase tracking-wider block mb-1">Total Sessions</span>
                                <span className="text-2xl font-bold text-pearl font-display">{revisions.length}</span>
                            </div>

                            <div className="bg-midnight/30 p-4 rounded-lg border border-glass-border">
                                <span className="text-xs text-ash/60 uppercase tracking-wider block mb-1">Completion rate</span>
                                <div className="flex items-end gap-2">
                                    <span className="text-2xl font-bold text-emerald-400 font-display">
                                        {Math.round((revisions.filter(r => r.status === 'completed').length / revisions.length) * 100)}%
                                    </span>
                                </div>
                                <div className="h-1.5 w-full bg-black/40 rounded-full mt-3 overflow-hidden">
                                    <div
                                        className="h-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)] transition-all duration-1000"
                                        style={{ width: `${(revisions.filter(r => r.status === 'completed').length / revisions.length) * 100}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={async () => {
                                if (confirm('Are you sure you want to discard this plan and generate a new one?')) {
                                    setIsGenerating(true);
                                    try {
                                        await tauriApi.workspace.discardPlan(selectedSubjectId);
                                        await loadRevisions();
                                        setExamDate('');
                                        toast.success('Study plan discarded');
                                    } catch (e) {
                                        console.error('Failed to discard plan', e);
                                        toast.error('Failed to discard plan');
                                    } finally {
                                        setIsGenerating(false);
                                    }
                                }
                            }}
                            className="w-full mt-6 py-2 border border-flame/30 text-flame hover:bg-flame/10 rounded-lg text-sm transition-colors cursor-pointer interactive"
                        >
                            Discard Plan
                        </button>
                    </div>

                    {/* Timeline */}
                    <div className="lg:col-span-2 glass-surface p-6 rounded-xl border border-glass-border">
                        <div className="relative pl-8 space-y-8 before:absolute before:inset-y-0 before:left-3.5 before:w-0.5 before:bg-glass-border">
                            {revisions.map((rev, index) => {
                                const revDate = new Date(rev.date);
                                const isPast = revDate < new Date() && rev.status !== 'completed';

                                return (
                                    <div key={rev.id} className="relative group">
                                        <div className={cn(
                                            "absolute -left-[3.25rem] w-8 h-8 rounded-full border-4 border-deep flex items-center justify-center transition-colors",
                                            rev.status === 'completed' ? "bg-emerald-500" : isPast ? "bg-flame" : "bg-purple-500"
                                        )}>
                                            {rev.status === 'completed' ? (
                                                <CheckCircle2 size={14} className="text-deep drop-shadow-sm" />
                                            ) : (
                                                <Circle size={8} className="text-deep fill-current drop-shadow-sm" />
                                            )}
                                        </div>

                                        <div className={cn(
                                            "p-5 rounded-xl border transition-all",
                                            rev.status === 'completed'
                                                ? "bg-emerald-500/5 border-emerald-500/20"
                                                : isPast
                                                    ? "bg-flame/5 border-flame/20"
                                                    : "bg-midnight/30 border-glass-border hover:border-purple-500/30 hover:bg-white/5"
                                        )}>
                                            <div className="flex justify-between items-start mb-2">
                                                <div>
                                                    <h4 className={cn(
                                                        "font-display font-medium text-lg",
                                                        rev.status === 'completed' ? "text-pearl" : isPast ? "text-flame" : "text-purple-300"
                                                    )}>
                                                        Session {index + 1}
                                                    </h4>
                                                    <p className="text-ash/70 text-sm">{format(revDate, 'EEEE, MMM do, yyyy')}</p>
                                                </div>
                                                <span className={cn(
                                                    "px-2 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-widest",
                                                    rev.status === 'completed' ? "bg-emerald-500/20 text-emerald-400" :
                                                        isPast ? "bg-flame/20 text-flame" : "bg-purple-500/20 text-purple-400"
                                                )}>
                                                    {rev.status === 'completed' ? 'Completed' : isPast ? 'Overdue' : 'Scheduled'}
                                                </span>
                                            </div>

                                            <p className="text-sm text-ash leading-relaxed">
                                                Focus on: <span className="text-pearl">{rev.type === 'INITIAL' ? 'First full pass of the material' : rev.type === 'REVISION_1' ? 'Strengthening weak points' : 'Active recall and rapid review'}</span>
                                            </p>

                                            {rev.status !== 'completed' && (
                                                <button
                                                    onClick={() => handleMarkComplete(rev)}
                                                    className="mt-4 px-3 py-1.5 bg-white/5 hover:bg-emerald-500/20 text-pearl hover:text-emerald-400 border border-glass-border hover:border-emerald-500/30 text-xs rounded-lg transition-colors flex items-center gap-2 interactive"
                                                >
                                                    <CheckCircle2 size={14} />
                                                    Mark Complete
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
