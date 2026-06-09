import { motion } from 'framer-motion';
import { Calendar, AlertTriangle } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../stores';

const DifficultyScale = ({ level }: { level: number }) => {
    return (
        <div className="flex items-center gap-1">
            {[...Array(10)].map((_, i) => (
                <div
                    key={i}
                    className={cn(
                        "w-1.5 h-4 rounded-full transition-all duration-300",
                        i < level
                            ? level > 7 ? "bg-flame shadow-glow-crimson" : level > 4 ? "bg-amber shadow-glow-gold" : "bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                            : "bg-midnight border border-glass-border"
                    )}
                />
            ))}
            <span className={cn(
                "ml-2 text-xs font-bold w-6 text-center tracking-wider",
                level > 7 ? "text-flame" : level > 4 ? "text-amber" : "text-emerald-400"
            )}>
                {level}/10
            </span>
        </div>
    );
};

export function ExamVaultTable() {
    const { exams, subjects, deleteExam } = useAppStore();

    // Sort upcoming first, then by date nearest
    const sortedExams = [...exams].sort((a, b) => {
        if (a.isCompleted === b.isCompleted) {
            return new Date(a.date).getTime() - new Date(b.date).getTime();
        }
        return a.isCompleted ? 1 : -1;
    });

    if (exams.length === 0) {
        return (
            <div className="glass-surface p-8 text-center border border-glass-border">
                <AlertTriangle size={48} className="mx-auto text-ash/40 mb-4" />
                <h3 className="text-lg font-medium text-pearl">No Exams Tracked</h3>
                <p className="text-ash text-sm mt-1">Create an exam to begin scheduling your revision blocks.</p>
            </div>
        );
    }

    return (
        <div className="glass-surface rounded-2xl w-full flex flex-col overflow-hidden border border-glass-border">
            <div className="flex items-center justify-between p-5 border-b border-glass-border bg-midnight/30">
                <h2 className="text-lg font-display text-pearl flex items-center gap-2">
                    <AlertTriangle className="text-amber drop-shadow-[0_0_8px_rgba(244,140,6,0.3)]" size={18} />
                    Exam Vault
                </h2>
                <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-ash bg-abyss border border-glass-border px-2 py-1 rounded-pill">
                        {exams.filter(e => !e.isCompleted).length} Upcoming
                    </span>
                </div>
            </div>

            <div className="overflow-x-auto w-full custom-scrollbar">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-glass-border text-xs text-ash/70 uppercase tracking-widest bg-midnight/50">
                            <th className="py-3 px-5 font-medium">Exam Name</th>
                            <th className="py-3 px-5 font-medium">Date & Time</th>
                            <th className="py-3 px-5 font-medium">Difficulty</th>
                            <th className="py-3 px-5 font-medium text-right">Status</th>
                            <th className="py-3 px-5 font-medium text-right"></th>
                        </tr>
                    </thead>
                    <tbody>
                        {sortedExams.map((exam, index) => {
                            const sub = subjects.find((s) => s.id === exam.subjectId);
                            const isUpcoming = !exam.isCompleted && new Date(exam.date) > new Date();
                            const isPastDue = !exam.isCompleted && new Date(exam.date) <= new Date();

                            // Use exact time formatting
                            const d = new Date(exam.date);
                            const dateStr = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
                            const timeStr = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

                            return (
                                <motion.tr
                                    key={exam.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="group border-b border-white/5 hover:bg-white/5 transition-colors"
                                >
                                    <td className="py-4 px-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-1.5 h-8 rounded-full" style={{ backgroundColor: sub?.color || '#dc2626' }} />
                                            <div>
                                                <div className="text-xs text-ash/60 uppercase tracking-widest mb-0.5 font-medium">{sub?.name ?? 'Unknown'} · {exam.type}</div>
                                                <div className="font-semibold text-pearl group-hover:text-amber transition-colors">{exam.title}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-4 px-5">
                                        <div className="flex items-center gap-2 text-sm text-ash group-hover:text-pearl transition-colors">
                                            <Calendar size={14} className={cn(isUpcoming ? "text-crimson" : "text-ash/50")} />
                                            <span>
                                                <span className="font-medium mr-2">{dateStr}</span>
                                                <span className="text-ash/60 text-xs bg-abyss border border-glass-border px-1.5 py-0.5 rounded">{timeStr}</span>
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-4 px-5">
                                        <DifficultyScale level={exam.difficulty} />
                                    </td>
                                    <td className="py-4 px-5 text-right">
                                        <span className={cn(
                                            "inline-flex bg-glass-border px-2.5 py-1 rounded-pill text-[10px] font-bold uppercase tracking-widest border",
                                            exam.isCompleted
                                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                                : isPastDue
                                                    ? "bg-flame/10 text-flame border-flame/20 animate-pulse"
                                                    : "bg-amber/10 text-amber border-amber/20"
                                        )}>
                                            {exam.isCompleted ? 'Completed' : isPastDue ? 'Overdue' : 'Upcoming'}
                                        </span>
                                    </td>
                                    <td className="py-4 px-5 text-right">
                                        <button
                                            onClick={() => deleteExam(exam.id)}
                                            className="text-ash/40 hover:text-flame opacity-0 group-hover:opacity-100 transition-all text-xs border border-transparent hover:border-flame/30 px-2 py-1 rounded bg-abyss"
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </motion.tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
