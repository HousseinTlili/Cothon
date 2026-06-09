import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FileText, BookOpen, CheckSquare, Clock } from 'lucide-react';
import { useAppStore } from '../../../../stores';
import { tauriApi } from '../../../../services/tauriApi';
import { SubjectFile, SubjectNote, SubjectRevision } from '../workspace.types';
import { cn } from '../../../../lib/utils';
import { Skeleton } from '../../../../components/ui/Skeleton';

export function OverviewTab() {
    const selectedSubjectId = useAppStore((s) => s.selectedSubjectId);
    const exams = useAppStore((s) => s.exams);

    const [files, setFiles] = useState<SubjectFile[]>([]);
    const [notes, setNotes] = useState<SubjectNote[]>([]);
    const [revisions, setRevisions] = useState<SubjectRevision[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!selectedSubjectId) return;

        const loadData = async () => {
            setIsLoading(true);
            try {
                const [f, n, r] = await Promise.all([
                    tauriApi.workspace.getFiles(selectedSubjectId),
                    tauriApi.workspace.getNotes(selectedSubjectId),
                    tauriApi.workspace.getRevisions(selectedSubjectId)
                ]);
                setFiles(f);
                setNotes(n);
                setRevisions(r);
            } catch (error) {
                console.error('Failed to load workspace overview data:', error);
            } finally {
                setIsLoading(false);
            }
        };

        loadData();
    }, [selectedSubjectId]);

    if (!selectedSubjectId) return null;

    const subjectExams = exams.filter(e => e.subjectId === selectedSubjectId);
    const upcomingExams = subjectExams.filter(e => new Date(e.date) > new Date() && !e.isCompleted);
    const completedRevisions = revisions.filter(r => r.status === 'completed').length;

    const cards = [
        { title: 'Documents', value: files.length, icon: FileText, color: 'text-blue-400', bg: 'bg-blue-400/10' },
        { title: 'Notes', value: notes.length, icon: BookOpen, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
        { title: 'Study Sessions', value: revisions.length, icon: CheckSquare, color: 'text-purple-400', bg: 'bg-purple-400/10' },
        { title: 'Upcoming Exams', value: upcomingExams.length, icon: Clock, color: 'text-amber-400', bg: 'bg-amber-400/10' },
    ];

    return (
        <div className="space-y-6 animate-fade-in pb-8">
            {isLoading ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
                </div>
            ) : (
                <>
                    {/* Stat Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {cards.map((c, i) => (
                            <motion.div
                                key={c.title}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.05 }}
                                className="glass-surface p-5 rounded-xl border border-glass-border flex items-center gap-4"
                            >
                                <div className={cn("p-3 rounded-lg flex-shrink-0", c.bg)}>
                                    <c.icon size={24} className={c.color} />
                                </div>
                                <div>
                                    <p className="text-ash text-sm font-medium">{c.title}</p>
                                    <h3 className="text-2xl font-display font-bold text-pearl">{c.value}</h3>
                                </div>
                            </motion.div>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Recent Notes */}
                        <div className="glass-surface p-6 rounded-xl border border-glass-border">
                            <div className="flex items-center justify-between mb-4 border-b border-glass-border pb-2">
                                <h3 className="font-display font-medium text-pearl flex items-center gap-2">
                                    <BookOpen size={18} className="text-emerald-400" />
                                    Recent Notes
                                </h3>
                            </div>
                            {notes.length === 0 ? (
                                <p className="text-ash/60 text-sm text-center py-6">No notes created yet.</p>
                            ) : (
                                <div className="space-y-3">
                                    {notes.slice(0, 3).map(n => (
                                        <div key={n.id} className="p-3 bg-midnight/50 rounded-lg hover:bg-white/5 transition-colors cursor-pointer border border-glass-border shadow-sm">
                                            <h4 className="text-pearl font-medium text-sm mb-1 line-clamp-1">{n.title}</h4>
                                            <p className="text-xs text-ash/70 line-clamp-1">{n.content.replace(/<[^>]*>?/gm, '')}</p>
                                            <span className="text-[10px] text-ash/50 mt-2 block uppercase tracking-wider">
                                                {new Date(n.updatedAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Revision Progress */}
                        <div className="glass-surface p-6 rounded-xl border border-glass-border flex flex-col">
                            <div className="flex items-center justify-between mb-4 border-b border-glass-border pb-2">
                                <h3 className="font-display font-medium text-pearl flex items-center gap-2">
                                    <CheckSquare size={18} className="text-purple-400" />
                                    Revision Progress
                                </h3>
                            </div>

                            {revisions.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center">
                                    <p className="text-ash text-sm mb-2">No study plan generated.</p>
                                    <p className="text-ash/60 text-xs">Head over to the Revision tab to generate a Smart Study Plan.</p>
                                </div>
                            ) : (
                                <div className="flex-1 flex items-center justify-center">
                                    <div className="text-center">
                                        <div className="text-5xl font-display font-bold text-pearl mb-2">
                                            {Math.round((completedRevisions / revisions.length) * 100)}%
                                        </div>
                                        <p className="text-sm text-ash">
                                            {completedRevisions} of {revisions.length} sessions completed
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
