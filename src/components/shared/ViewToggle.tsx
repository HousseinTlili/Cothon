import { List, Table2, CalendarDays } from 'lucide-react';
import { cn } from '../../lib/utils';

type ViewMode = 'list' | 'table' | 'calendar';

interface ViewToggleProps {
    pageKey: string;
    modes: ViewMode[];
    activeMode: ViewMode;
    onChange: (mode: ViewMode) => void;
    className?: string;
}

const icons = {
    list: List,
    table: Table2,
    calendar: CalendarDays,
};

export function ViewToggle({
    modes,
    activeMode,
    onChange,
    className,
}: ViewToggleProps) {
    return (
        <div className={cn("flex items-center bg-zinc-900/60 p-1 rounded-xl border border-glass-border select-none flex-shrink-0", className)}>
            {modes.map((mode) => {
                const Icon = icons[mode];
                const active = activeMode === mode;
                return (
                    <button
                        key={mode}
                        type="button"
                        onClick={() => onChange(mode)}
                        className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all interactive",
                            active
                                ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 shadow-glow"
                                : "text-ash/60 hover:text-pearl hover:bg-white/5 border border-transparent"
                        )}
                        title={`${mode} view`}
                    >
                        <Icon size={14} />
                        <span>{mode}</span>
                    </button>
                );
            })}
        </div>
    );
}
