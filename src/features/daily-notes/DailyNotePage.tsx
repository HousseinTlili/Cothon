import { useEffect, useState, useRef } from 'react';
import { useAppStore } from '../../stores';
import { tauriApi } from '../../services/tauriApi';
import { DailyNoteCalendar } from './DailyNoteCalendar';
import { MarkdownEditor } from '../../components/shared/MarkdownEditor';
import { 
    ChevronLeft, ChevronRight, Calendar, Clock, Brain, Trello, CheckSquare, 
    Loader2, Tag, ArrowRight 
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '../../lib/utils';

export default function DailyNotePage() {
    const {
        currentDailyNote,
        dailyNoteDate,
        headerData,
        isLoadingDailyNote,
        loadDailyNote,
        saveDailyNote,
        navigateDay,
        subjects
    } = useAppStore();

    const [existingNoteDates, setExistingNoteDates] = useState<string[]>([]);
    const [editorValue, setEditorValue] = useState('');
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Initial load
    useEffect(() => {
        loadDailyNote(dailyNoteDate);
        fetchExistingNoteDates();
    }, [loadDailyNote]);

    // Fetch dates that have daily notes to show dots on calendar
    const fetchExistingNoteDates = async () => {
        try {
            // Fetch daily notes from 3 months ago to 3 months in the future
            const start = new Date();
            start.setMonth(start.getMonth() - 3);
            const startStr = start.toISOString().split('T')[0];

            const end = new Date();
            end.setMonth(end.getMonth() + 3);
            const endStr = end.toISOString().split('T')[0];

            const notes = await tauriApi.dailyNote.getRange(startStr, endStr);
            const dates = notes.map((n) => n.title); // daily note title is YYYY-MM-DD
            setExistingNoteDates(dates);
        } catch (e) {
            console.error('Failed to fetch daily note dates for calendar dots:', e);
        }
    };

    // Keep editor sync with daily note
    useEffect(() => {
        if (currentDailyNote) {
            setEditorValue(currentDailyNote.content);
        }
    }, [currentDailyNote?.id]);

    // Debounced save
    const handleEditorChange = (newVal: string) => {
        setEditorValue(newVal);
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = setTimeout(() => {
            saveDailyNote(newVal);
            // Refresh dots in calendar when saving
            fetchExistingNoteDates();
        }, 1000);
    };

    // Clean up timeout
    useEffect(() => {
        return () => {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        };
    }, []);

    const handleDateSelect = (date: Date) => {
        const dateStr = format(date, 'yyyy-MM-dd');
        loadDailyNote(dateStr);
    };

    const getSubjectColor = (subjectId: string) => {
        const s = subjects.find(sub => sub.id === subjectId);
        return s?.color || '#a1a1aa';
    };

    const getSubjectName = (subjectId: string) => {
        const s = subjects.find(sub => sub.id === subjectId);
        return s?.name || 'Subject';
    };

    const formattedDate = () => {
        try {
            return format(parseISO(dailyNoteDate), 'EEEE, MMMM d, yyyy');
        } catch {
            return dailyNoteDate;
        }
    };

    return (
        <div className="flex-1 flex h-full overflow-hidden text-left bg-deep/20">
            {/* Left sidebar: Mini Calendar & info */}
            <div className="w-80 border-r border-glass-border/30 h-full flex flex-col p-6 space-y-6 flex-shrink-0 bg-zinc-950/20 scrollbar-thin overflow-y-auto">
                <div className="space-y-1">
                    <h3 className="text-lg font-bold text-pearl flex items-center gap-2">
                        <Calendar size={18} className="text-crimson" />
                        Daily Log
                    </h3>
                    <p className="text-xs text-ash/80">Reflect on today's goals, schedules, and active tasks.</p>
                </div>

                <DailyNoteCalendar
                    selectedDate={parseISO(dailyNoteDate)}
                    onDateSelect={handleDateSelect}
                    existingNoteDates={existingNoteDates}
                />

                {/* Legend / Info card */}
                <div className="glass-surface border border-glass-border/20 rounded-xl p-4 bg-midnight/30 space-y-3">
                    <h4 className="text-xs font-bold text-pearl uppercase tracking-wider flex items-center gap-1.5">
                        <Tag size={12} className="text-amber" />
                        Daily Notes Guide
                    </h4>
                    <p className="text-[11px] text-ash/80 leading-relaxed">
                        Cothon auto-creates daily notes when you open the page. It automatically compiles your timetable classes, pending tasks, and spaced-repetition items due today in the dashboard cards.
                    </p>
                </div>
            </div>

            {/* Right container: Note editor and compilations */}
            <div className="flex-1 flex flex-col h-full min-w-0 bg-transparent overflow-hidden">
                {/* Date Navigation Bar */}
                <div className="bg-zinc-950/40 border-b border-glass-border/20 px-6 py-4 flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1 bg-white/5 border border-glass-border/40 rounded-xl p-0.5">
                            <button
                                onClick={() => navigateDay(-1)}
                                className="p-1.5 text-ash hover:text-pearl rounded-lg transition-colors interactive"
                                title="Previous Day"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <button
                                onClick={() => navigateDay(0)}
                                className="px-3 py-1 text-xs font-semibold text-pearl hover:bg-white/5 rounded-lg transition-all border border-transparent hover:border-glass-border/30 interactive"
                            >
                                Today
                            </button>
                            <button
                                onClick={() => navigateDay(1)}
                                className="p-1.5 text-ash hover:text-pearl rounded-lg transition-colors interactive"
                                title="Next Day"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                        <h2 className="font-display font-extrabold text-pearl text-base leading-none">
                            {formattedDate()}
                        </h2>
                    </div>

                    {isLoadingDailyNote && (
                        <div className="flex items-center gap-1.5 text-xs text-ash/60">
                            <Loader2 size={13} className="animate-spin" />
                            <span>Updating context...</span>
                        </div>
                    )}
                </div>

                {/* Scrollable Context & Write Area */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin">
                    {/* Compiled Header cards */}
                    {headerData && (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                            {/* Card 1: Today's Classes */}
                            <div className="glass-surface border border-glass-border/20 rounded-xl p-4 bg-gradient-to-br from-midnight/20 to-abyss/30 flex flex-col justify-between">
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h4 className="text-xs font-bold text-ash/80 uppercase tracking-wider flex items-center gap-1.5">
                                            <Clock size={13} className="text-indigo-400" />
                                            Timetable
                                        </h4>
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 font-bold border border-indigo-500/20">
                                            {headerData.timetableSlots.length} Classes
                                        </span>
                                    </div>
                                    <div className="space-y-2 max-h-24 overflow-y-auto scrollbar-thin pr-1 text-xs">
                                        {headerData.timetableSlots.length === 0 ? (
                                            <p className="text-ash/40 italic">No classes scheduled today.</p>
                                        ) : (
                                            headerData.timetableSlots.map((slot: any) => (
                                                <div key={slot.id} className="flex items-center gap-2">
                                                    <span className="w-1.5 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: getSubjectColor(slot.subjectId) }} />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="font-semibold text-pearl truncate text-[11px]">{getSubjectName(slot.subjectId)}</p>
                                                        <p className="text-[9px] text-ash/60">{slot.startTime} - {slot.endTime}</p>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Card 2: Revisions Due */}
                            <div className="glass-surface border border-glass-border/20 rounded-xl p-4 bg-gradient-to-br from-midnight/20 to-abyss/30 flex flex-col justify-between">
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h4 className="text-xs font-bold text-ash/80 uppercase tracking-wider flex items-center gap-1.5">
                                            <Brain size={13} className="text-emerald-400" />
                                            SM-2 Revisions
                                        </h4>
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-bold border border-emerald-500/20">
                                            {headerData.revisionsDue.length} Due
                                        </span>
                                    </div>
                                    <div className="space-y-2 max-h-24 overflow-y-auto scrollbar-thin pr-1 text-xs">
                                        {headerData.revisionsDue.length === 0 ? (
                                            <p className="text-ash/40 italic">All caught up on revisions!</p>
                                        ) : (
                                            headerData.revisionsDue.map((rev: any) => (
                                                <div key={rev.id} className="flex items-center justify-between text-[11px] gap-2">
                                                    <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                                        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: getSubjectColor(rev.subjectId) }} />
                                                        <p className="font-semibold text-pearl truncate">{getSubjectName(rev.subjectId)}</p>
                                                    </div>
                                                    <span className="text-[9px] font-mono font-bold bg-white/5 border border-glass-border/30 px-1 rounded text-ash">
                                                        {rev.technique}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Card 3: Active Sprint Tasks */}
                            <div className="glass-surface border border-glass-border/20 rounded-xl p-4 bg-gradient-to-br from-midnight/20 to-abyss/30 flex flex-col justify-between">
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h4 className="text-xs font-bold text-ash/80 uppercase tracking-wider flex items-center gap-1.5">
                                            <Trello size={13} className="text-amber animate-pulse" />
                                            Active Tasks
                                        </h4>
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/10 text-amber font-bold border border-amber-500/20">
                                            {headerData.activeTasks.length} Doing
                                        </span>
                                    </div>
                                    <div className="space-y-2 max-h-24 overflow-y-auto scrollbar-thin pr-1 text-xs">
                                        {headerData.activeTasks.length === 0 ? (
                                            <p className="text-ash/40 italic">No tasks in progress.</p>
                                        ) : (
                                            headerData.activeTasks.map((task: any) => (
                                                <div key={task.id} className="flex items-center gap-1.5 text-[11px] text-pearl font-medium min-w-0">
                                                    <ArrowRight size={10} className="text-amber flex-shrink-0" />
                                                    <p className="truncate flex-1">{task.title}</p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Card 4: Pending Todos */}
                            <div className="glass-surface border border-glass-border/20 rounded-xl p-4 bg-gradient-to-br from-midnight/20 to-abyss/30 flex flex-col justify-between">
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h4 className="text-xs font-bold text-ash/80 uppercase tracking-wider flex items-center gap-1.5">
                                            <CheckSquare size={13} className="text-crimson" />
                                            Pending Todos
                                        </h4>
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-crimson/10 text-crimson font-bold border border-crimson/20">
                                            {headerData.pendingTodos.length} Due
                                        </span>
                                    </div>
                                    <div className="space-y-2 max-h-24 overflow-y-auto scrollbar-thin pr-1 text-xs">
                                        {headerData.pendingTodos.length === 0 ? (
                                            <p className="text-ash/40 italic">No pending todos.</p>
                                        ) : (
                                            headerData.pendingTodos.map((todo: any) => (
                                                <div key={todo.id} className="flex items-center gap-1.5 text-[11px] text-pearl font-medium min-w-0">
                                                    <span className={cn(
                                                        "w-1.5 h-1.5 rounded-full flex-shrink-0",
                                                        todo.priority === 'HIGH' ? 'bg-crimson shadow-[0_0_6px_rgba(220,38,38,0.5)]' :
                                                        todo.priority === 'MEDIUM' ? 'bg-amber' : 'bg-ash'
                                                    )} />
                                                    <p className="truncate flex-1">{todo.title}</p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Markdown writing surface */}
                    {currentDailyNote ? (
                        <div className="flex-1 flex flex-col min-h-[400px]">
                            <MarkdownEditor
                                noteId={currentDailyNote.id}
                                value={editorValue}
                                onChange={handleEditorChange}
                                placeholder="Start reflecting on today's progress..."
                                className="flex-1 h-full min-h-[400px]"
                            />
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center p-12">
                            <Loader2 size={24} className="animate-spin text-crimson" />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
