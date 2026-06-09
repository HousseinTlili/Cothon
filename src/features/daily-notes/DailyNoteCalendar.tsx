import { useState } from 'react';
import { 
    format, addMonths, subMonths, startOfMonth, endOfMonth, 
    eachDayOfInterval, isSameDay, isToday, startOfWeek, endOfWeek 
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DailyNoteCalendarProps {
    selectedDate: Date;
    onDateSelect: (date: Date) => void;
    existingNoteDates: string[]; // Array of 'YYYY-MM-DD'
}

export function DailyNoteCalendar({
    selectedDate,
    onDateSelect,
    existingNoteDates
}: DailyNoteCalendarProps) {
    const [currentMonth, setCurrentMonth] = useState(new Date());

    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const days = eachDayOfInterval({ start: startDate, end: endDate });

    const weekDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

    return (
        <div className="glass-surface border border-glass-border/30 rounded-2xl p-4 bg-gradient-to-br from-midnight/40 to-abyss/40 shadow-lg text-left h-fit w-full">
            {/* Header / Month Navigation */}
            <div className="flex justify-between items-center mb-4">
                <h4 className="font-display font-bold text-pearl text-sm capitalize">
                    {format(currentMonth, 'MMMM yyyy')}
                </h4>
                <div className="flex items-center gap-1">
                    <button
                        onClick={prevMonth}
                        className="p-1 text-ash hover:text-pearl rounded hover:bg-white/5 transition-all interactive"
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <button
                        onClick={nextMonth}
                        className="p-1 text-ash hover:text-pearl rounded hover:bg-white/5 transition-all interactive"
                    >
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-1 text-center mb-1">
                {weekDays.map((day, idx) => (
                    <span key={idx} className="text-[10px] font-bold text-[#5c5856] uppercase tracking-wider">
                        {day}
                    </span>
                ))}
            </div>

            {/* Monthly grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
                {days.map((day) => {
                    const isSelected = isSameDay(day, selectedDate);
                    const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                    const hasNote = existingNoteDates.includes(format(day, 'yyyy-MM-dd'));
                    const isCurrentDay = isToday(day);

                    return (
                        <button
                            key={day.toString()}
                            onClick={() => onDateSelect(day)}
                            className={cn(
                                "h-8 w-8 rounded-lg text-xs font-semibold flex flex-col items-center justify-center relative transition-all interactive",
                                !isCurrentMonth && "text-ash/30 hover:text-ash/60",
                                isCurrentMonth && !isSelected && "text-ash hover:bg-white/5 hover:text-pearl",
                                isCurrentDay && !isSelected && "border border-crimson/50 text-crimson",
                                isSelected && "bg-crimson text-pearl shadow-glow-crimson"
                            )}
                        >
                            <span>{format(day, 'd')}</span>
                            {/* Dot for notes */}
                            {hasNote && (
                                <span className={cn(
                                    "absolute bottom-1 w-1 h-1 rounded-full",
                                    isSelected ? "bg-pearl" : "bg-indigo-400 animate-pulse"
                                )} />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
