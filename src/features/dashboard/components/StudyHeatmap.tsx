import { useState, useMemo } from 'react';
import { Flame, Trophy, Zap } from 'lucide-react';
import { useStudyActivity, ActivityDetail } from '../hooks/useStudyActivity';
import { HeatmapCell } from './HeatmapCell';

// ─── helpers ──────────────────────────────────────────────────────────────────

function formatActivityLabel(type: string): string {
    const labels: Record<string, string> = {
        revision: 'Revision completed',
        note: 'Note created',
        pdf_read: 'PDF opened',
        focus_session: 'Focus session',
    };
    return labels[type] ?? type;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function StudyHeatmap() {
    const { heatmapDays, currentStreak, bestStreak, total30d, isLoading, fetchDetail } = useStudyActivity();
    const [tooltip, setTooltip] = useState<{ date: string; points: number; activities: string[] } | null>(null);
    const today = new Date().toISOString().split('T')[0];

    // Build the grid: group into columns of 4
    const grid = useMemo(() => {
        if (heatmapDays.length === 0) return [];

        const cols: (typeof heatmapDays[0] | null)[][] = [];
        for (let i = 0; i < heatmapDays.length; i += 4) {
            cols.push(heatmapDays.slice(i, i + 4));
        }
        return cols;
    }, [heatmapDays]);

    const handleHover = async (date: string) => {
        const day = heatmapDays.find(d => d.date === date);
        if (!day) return;

        if (day.points > 0) {
            const details: ActivityDetail[] = await fetchDetail(date);
            const activities = details.map(d => formatActivityLabel(d.activityType));
            setTooltip({ date, points: day.points, activities });
        } else {
            setTooltip({ date, points: 0, activities: [] });
        }
    };

    if (isLoading) {
        return (
            <div className="h-24 animate-pulse bg-[rgba(255,255,255,0.03)] rounded-[14px]" />
        );
    }

    return (
        <div className="card space-y-4">
            {/* Header */}
            <div className="card-head">
                <div className="card-title"><Zap size={13} /> Study Activity</div>
                <span className="text-[11px] text-[#5c5856]">Last 90 days</span>
            </div>

            {/* Grid */}
            <div className="w-full flex justify-center pt-2">
                <div className="flex gap-[4px] sm:gap-[5px]">
                    {grid.map((col, ci) => (
                        <div key={ci} className="flex flex-col gap-[4px] sm:gap-[5px] w-[12px] sm:w-[14px]">
                            {col.map((cell, ri) => (
                                cell ? (
                                    <HeatmapCell
                                        key={cell.date}
                                        date={cell.date}
                                        points={cell.points}
                                        isToday={cell.date === today}
                                        tooltip={tooltip}
                                        onHover={handleHover}
                                        onLeave={() => setTooltip(null)}
                                    />
                                ) : (
                                    <div key={`pad-${ci}-${ri}`} className="aspect-square w-full rounded-[3px] bg-transparent" />
                                )
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            {/* Stats Footer */}
            <div className="flex items-center gap-6 pt-3 border-t border-[rgba(255,255,255,0.07)]">
                <div className="flex items-center gap-2">
                    <Flame size={15} className="text-crimson" />
                    <div>
                        <p className="text-[11px] text-[#5c5856] leading-none">Current Streak</p>
                        <p className="text-sm font-bold text-pearl">
                            {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Trophy size={15} className="text-amber" />
                    <div>
                        <p className="text-[11px] text-[#5c5856] leading-none">Best Streak</p>
                        <p className="text-sm font-bold text-pearl">
                            {bestStreak} {bestStreak === 1 ? 'day' : 'days'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Zap size={15} className="text-gold" />
                    <div>
                        <p className="text-[11px] text-[#5c5856] leading-none">Last 30 Days</p>
                        <p className="text-sm font-bold text-pearl">{total30d} pts</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
