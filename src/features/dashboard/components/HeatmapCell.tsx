import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../../lib/utils';

interface HeatmapCellProps {
    date: string;
    points: number;
    isToday: boolean;
    tooltip: { date: string; points: number; activities: string[] } | null;
    onHover: (date: string) => void;
    onLeave: () => void;
}

function getLevel(points: number): 0 | 1 | 2 | 3 {
    if (points === 0) return 0;
    if (points <= 2) return 1;
    if (points <= 4) return 2;
    return 3;
}

const LEVEL_STYLES = [
    'bg-[rgba(255,255,255,0.04)]',                                     // 0 — empty
    'bg-[rgba(255,186,8,0.18)]',                                       // 1 — light
    'bg-[rgba(255,186,8,0.42)]',                                       // 2 — medium
    'bg-[rgba(220,47,2,0.65)]',                                        // 3 — full
];

const LEVEL_GLOW = [
    '',
    '',
    '',
    'shadow-[0_0_8px_rgba(220,47,2,0.35)]',
];

export function HeatmapCell({ date, points, isToday, tooltip, onHover, onLeave }: HeatmapCellProps) {
    const level = getLevel(points);

    return (
        <div className="relative group">
            <motion.div
                onMouseEnter={() => onHover(date)}
                onMouseLeave={onLeave}
                whileHover={{ scale: 1.25, zIndex: 10 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                className={cn(
                    'w-full aspect-square rounded-[3px] cursor-pointer transition-colors',
                    LEVEL_STYLES[level],
                    LEVEL_GLOW[level],
                    isToday && 'ring-1 ring-offset-1 ring-offset-obsidian ring-pearl/60'
                )}
            />

            {/* Tooltip */}
            <AnimatePresence>
                {tooltip && tooltip.date === date && (
                    <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 pointer-events-none"
                    >
                        <div className="card shadow-2xl p-3 min-w-[160px] max-w-[220px] text-left">
                            <p className="text-xs font-bold text-pearl mb-1">
                                {new Date(tooltip.date + 'T12:00:00').toLocaleDateString('en-US', {
                                    month: 'long', day: 'numeric', year: 'numeric'
                                })}
                            </p>
                            <p className="text-[10px] text-crimson font-semibold mb-2">
                                {tooltip.points} point{tooltip.points !== 1 ? 's' : ''}
                            </p>
                            {tooltip.activities.length > 0 ? (
                                <ul className="space-y-0.5">
                                    {tooltip.activities.map((a, i) => (
                                        <li key={i} className="text-[10px] text-[#5c5856] flex items-center gap-1">
                                            <span className="w-1 h-1 rounded-full bg-crimson/70 inline-block shrink-0" />
                                            {a}
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-[10px] text-[#5c5856]/50">No activity</p>
                            )}
                            {/* Arrow */}
                            <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-[rgba(255,255,255,0.07)]" />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
