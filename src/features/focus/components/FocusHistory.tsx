import { format } from 'date-fns';
import { Target, CheckCircle2, XCircle } from 'lucide-react';
import { useFocusSessions } from '../hooks/useFocusSessions';
import { useAppStore } from '../../../stores';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Skeleton } from '../../../components/ui/Skeleton';

export function FocusHistory() {
    const { sessions, isLoading } = useFocusSessions();
    const subjects = useAppStore(s => s.subjects);

    // Group by date
    const grouped = sessions.reduce((acc, session) => {
        const dateStr = format(new Date(session.startedAt), 'MMM do, yyyy');
        if (!acc[dateStr]) acc[dateStr] = [];
        acc[dateStr].push(session);
        return acc;
    }, {} as Record<string, typeof sessions>);

    if (isLoading) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-8 w-1/3" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-8 w-1/3 mt-6" />
                <Skeleton className="h-20 w-full" />
            </div>
        );
    }

    if (sessions.length === 0) {
        return (
            <div className="py-8">
                <EmptyState
                    icon={<Target />}
                    title="No focus sessions yet"
                    subtitle="Start a timer to record your deep work sessions."
                />
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {Object.entries(grouped).map(([date, daySessions]) => (
                <div key={date}>
                    <h3 className="text-sm font-bold text-ash/70 uppercase tracking-wider mb-4 border-b border-glass-border pb-2">
                        {date}
                    </h3>
                    <div className="space-y-3">
                        {daySessions.map(session => {
                            const subj = subjects.find(s => s.id === session.subjectId);
                            const isCompleted = session.status === 'completed';

                            return (
                                <div
                                    key={session.id}
                                    className="flex items-center justify-between p-4 glass-surface border border-glass-border rounded-xl hover:bg-white/5 transition-colors"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`p-2 rounded-lg ${isCompleted ? 'bg-emerald-500/10 text-emerald-400' : 'bg-flame/10 text-flame'}`}>
                                            {isCompleted ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2 mb-1">
                                                <div
                                                    className="w-2 h-2 rounded-full"
                                                    style={{ backgroundColor: subj?.color || '#3b82f6' }}
                                                />
                                                <p className="font-medium text-pearl">{subj?.name || 'Unknown Subject'}</p>
                                            </div>
                                            <p className="text-xs text-ash">
                                                {format(new Date(session.startedAt), 'h:mm a')} • {session.duration} min
                                                {session.completedAt && ` • Finished at ${format(new Date(session.completedAt), 'h:mm a')}`}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="text-right flex flex-col items-end">
                                        <span className={`text-xs px-2 py-1 rounded font-mono font-bold uppercase tracking-wider ${isCompleted ? 'bg-emerald-500/20 text-emerald-400' : 'bg-flame/20 text-flame'
                                            }`}>
                                            {session.status}
                                        </span>
                                        {isCompleted && (
                                            <span className="text-[10px] text-emerald-400/80 mt-1 font-bold tracking-wide">+2 HEATMAP POINTS</span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
}
