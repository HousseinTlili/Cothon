import { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '../../stores';
import { invoke } from '@tauri-apps/api/core';
import { staggerContainer, fadeUp } from '../../lib/animations';
import {
    format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
    addDays, addMonths, subMonths, addWeeks, subWeeks,
    isSameMonth, isToday, isSameDay, parse,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar, Layout, Clock, Plus, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { PageHeader } from '../../components/ui/PageHeader';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';

// ─── Types ────────────────────────────────────────────────────────────────────

export type CalendarEvent = {
    id: string;
    title: string;
    date: string;        // ISO date string
    time?: string;       // "HH:mm" optional
    endTime?: string;
    type: 'EXAM' | 'REVISION' | 'CLASS' | 'PERSONAL';
    color?: string;
};

type CalView = 'month' | 'week' | 'day';

const TYPE_COLORS: Record<CalendarEvent['type'], string> = {
    EXAM: 'bg-crimson/20 border-l-2 border-crimson text-crimson',
    REVISION: 'bg-flame/20 border-l-2 border-flame text-flame',
    CLASS: 'bg-amber/20 border-l-2 border-amber text-amber',
    PERSONAL: 'bg-pearl/10 border-l-2 border-pearl text-pearl',
};

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7-21

// ─── Main Component ───────────────────────────────────────────────────────────

export function HybridCalendarPage() {
    const [view, setView] = useState<CalView>('month');
    const [current, setCurrent] = useState(new Date());
    const [localEvents, setLocalEvents] = useState<CalendarEvent[]>([]);
    const [showAddForm, setShowAddForm] = useState(false);

    // Pull real academic data
    const exams = useAppStore(s => s.exams);
    const subjects = useAppStore(s => s.subjects);
    const fetchExams = useAppStore(s => s.fetchExams);
    const fetchSubjects = useAppStore(s => s.fetchSubjects);
    const deleteExam = useAppStore(s => s.deleteExam);
    const timetableSlots = useAppStore(s => s.timetableSlots);
    const fetchTimetableSlots = useAppStore(s => s.fetchTimetableSlots);
    const todos = useAppStore(s => s.todos);
    const loadTodos = useAppStore(s => s.loadTodos);

    const [mangaList, setMangaList] = useState<any[]>([]);
    const [animeList, setAnimeList] = useState<any[]>([]);
    const [revisionBlocks, setRevisionBlocks] = useState<any[]>([]);

    useEffect(() => {
        fetchExams();
        fetchSubjects();
        fetchTimetableSlots();
        loadTodos();

        // Fetch local db collections
        invoke<any[]>('get_manga_list').then(setMangaList).catch(console.error);
        invoke<any[]>('get_anime_list').then(setAnimeList).catch(console.error);
        invoke<any[]>('get_revision_blocks').then(setRevisionBlocks).catch(console.error);
    }, [fetchExams, fetchSubjects, fetchTimetableSlots, loadTodos]);

    // Merge static local events with dynamic academic, manga, and task events
    const events = useMemo(() => {
        // 1. Exams
        const examEvents: CalendarEvent[] = exams.map(exam => {
            const subject = subjects.find(s => s.id === exam.subjectId);
            const dateObj = new Date(exam.date);
            const ymd = format(dateObj, 'yyyy-MM-dd');
            const hasTime = exam.date.includes('T');
            const timeStr = hasTime ? format(dateObj, 'HH:mm') : undefined;

            return {
                id: exam.id,
                title: `🚨 Exam: ${subject?.name || 'Unknown'} - ${exam.title}`,
                date: ymd,
                time: timeStr,
                type: 'EXAM',
                color: subject?.color || '#dc2f02'
            };
        });

        // 2. Todos / Tasks
        const todoEvents: CalendarEvent[] = todos
            .filter(t => !t.completed && t.dueDate)
            .map(todo => {
                const ymd = todo.dueDate!.split('T')[0];
                return {
                    id: `todo-${todo.id}`,
                    title: `✔️ Task: ${todo.title}`,
                    date: ymd,
                    type: 'PERSONAL',
                    color: todo.priority === 'high' ? '#ef4444' : todo.priority === 'medium' ? '#f59e0b' : '#a1a1aa'
                };
            });

        // 3. SM-2 Revisions
        const revisionEvents: CalendarEvent[] = revisionBlocks
            .filter(b => !b.isCompleted)
            .map(block => {
                const subject = subjects.find(s => s.id === block.subjectId);
                return {
                    id: `rev-${block.id}`,
                    title: `🧠 Revision: ${subject?.name || 'Subject'} (${block.technique})`,
                    date: block.date,
                    time: block.startTime || undefined,
                    type: 'REVISION',
                    color: '#ff9500' // orange
                };
            });

        // Generate visible date range for recurring classes and manga drops (current month +/- 1 month)
        const rangeStart = startOfWeek(subMonths(current, 1), { weekStartsOn: 1 });
        const rangeEnd = endOfWeek(addMonths(current, 1), { weekStartsOn: 1 });
        
        const classEvents: CalendarEvent[] = [];
        const mangaEvents: CalendarEvent[] = [];

        let d = rangeStart;
        while (d <= rangeEnd) {
            const ymd = format(d, 'yyyy-MM-dd');
            const dayIndex = (d.getDay() + 6) % 7; // 0=Mon ... 6=Sun
            const weekdayName = format(d, 'EEEE'); // "Monday", etc.

            // 4. Timetable slots / Classes
            const daySlots = timetableSlots.filter(s => s.dayOfWeek === dayIndex);
            daySlots.forEach(slot => {
                const subject = subjects.find(s => s.id === slot.subjectId);
                classEvents.push({
                    id: `slot-${slot.id}-${ymd}`,
                    title: `🏫 Class: ${subject?.name || 'Class'} (${slot.type})`,
                    date: ymd,
                    time: slot.startTime,
                    endTime: slot.endTime,
                    type: 'CLASS',
                    color: subject?.color || '#3b82f6'
                });
            });

            // 5. Manga weekly drop days
            const drops = mangaList.filter(m => m.status === 'READING' && m.dropDay === weekdayName);
            drops.forEach(manga => {
                mangaEvents.push({
                    id: `manga-${manga.id}-${ymd}`,
                    title: `📖 Manga: ${manga.title} Chapter Drop`,
                    date: ymd,
                    type: 'PERSONAL',
                    color: '#ff6b35' // custom manga color
                });
            });

            // 6. Anime weekly drop days
            const animeDrops = animeList.filter(a => a.status === 'WATCHING' && a.dropDay === weekdayName);
            animeDrops.forEach(anime => {
                mangaEvents.push({
                    id: `anime-${anime.id}-${ymd}`,
                    title: `📺 Anime: ${anime.title} Episode Drop`,
                    date: ymd,
                    type: 'PERSONAL',
                    color: '#a855f7' // custom purple anime color
                });
            });

            d = addDays(d, 1);
        }

        return [...localEvents, ...examEvents, ...todoEvents, ...revisionEvents, ...classEvents, ...mangaEvents];
    }, [localEvents, exams, subjects, todos, revisionBlocks, timetableSlots, mangaList, animeList, current]);

    // Quick-add form state
    const [newTitle, setNewTitle] = useState('');
    const [newDate, setNewDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [newTime, setNewTime] = useState('09:00');
    const [newType, setNewType] = useState<CalendarEvent['type']>('PERSONAL');
    const [eventToDelete, setEventToDelete] = useState<string | null>(null);

    // Navigation helpers
    const prev = () => {
        if (view === 'month') setCurrent((d) => subMonths(d, 1));
        else if (view === 'week') setCurrent((d) => subWeeks(d, 1));
        else setCurrent((d) => addDays(d, -1));
    };
    const next = () => {
        if (view === 'month') setCurrent((d) => addMonths(d, 1));
        else if (view === 'week') setCurrent((d) => addWeeks(d, 1));
        else setCurrent((d) => addDays(d, 1));
    };
    const goToday = () => setCurrent(new Date());

    const addEvent = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle) return;
        const event: CalendarEvent = {
            id: crypto.randomUUID(),
            title: newTitle,
            date: newDate,
            time: newTime || undefined,
            type: newType,
        };
        setLocalEvents((prev) => [...prev, event]);
        setNewTitle('');
        setShowAddForm(false);
        toast.success('Event added');
    };

    const deleteEvent = async (id: string) => {
        const isExam = exams.some(e => e.id === id);
        if (isExam) {
            try {
                await deleteExam(id);
                toast.success('Exam deleted');
            } catch (err) {
                toast.error('Failed to delete exam');
            }
        } else {
            setLocalEvents((prev) => prev.filter((e) => e.id !== id));
            toast.success('Event deleted');
        }
    };


    // Title
    const headerTitle = view === 'month'
        ? format(current, 'MMMM yyyy')
        : view === 'week'
            ? `Week of ${format(startOfWeek(current, { weekStartsOn: 1 }), 'MMM d')} – ${format(endOfWeek(current, { weekStartsOn: 1 }), 'MMM d, yyyy')}`
            : format(current, 'EEEE, MMMM d yyyy');

    return (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="flex flex-col gap-4 h-full relative p-6">
            {/* Header */}
            <motion.div variants={fadeUp}>
                <PageHeader
                    title={
                        <span className="flex items-center gap-2">
                            <Calendar size={28} className="text-amber" />
                            {headerTitle}
                        </span>
                    }
                    subtitle="Manage your schedule, exams, and classes."
                    action={
                        <div className="flex items-center gap-3">
                            <div className="flex items-center bg-abyss rounded-pill p-1 border border-glass-border">
                                <button onClick={prev} className="p-1.5 rounded-full hover:bg-glass-border transition-colors text-ash hover:text-pearl">
                                    <ChevronLeft size={16} />
                                </button>
                                <button onClick={goToday} className="px-3 py-1 text-xs font-medium text-ash hover:text-pearl transition-colors interactive">
                                    Today
                                </button>
                                <button onClick={next} className="p-1.5 rounded-full hover:bg-glass-border transition-colors text-ash hover:text-pearl">
                                    <ChevronRight size={16} />
                                </button>
                            </div>

                            {/* View switcher */}
                            <div className="flex bg-abyss rounded-pill p-1 border border-glass-border shadow-lg">
                                {([['month', <Layout key="m" size={14} />, 'Month'],
                                ['week', <Calendar key="w" size={14} />, 'Week'],
                                ['day', <Clock key="d" size={14} />, 'Day']] as const).map(([v, icon, label]) => (
                                    <button key={v} onClick={() => setView(v as CalView)}
                                        className={cn('flex items-center gap-1 px-3 py-1.5 rounded-pill text-xs font-medium transition-colors interactive',
                                            view === v ? 'bg-amber text-obsidian shadow-glow-amber font-bold' : 'text-ash hover:text-pearl')}>
                                        {icon}{label}
                                    </button>
                                ))}
                            </div>
                            <button onClick={() => setShowAddForm((p) => !p)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-amber hover:bg-gold text-obsidian text-xs font-bold rounded-lg transition-colors interactive">
                                <Plus size={14} /> Event
                            </button>
                        </div>
                    }
                />
            </motion.div>

            {/* Quick-add form */}
            {showAddForm && (
                <motion.form variants={fadeUp} onSubmit={addEvent} className="glass-surface p-4 grid grid-cols-2 md:grid-cols-5 gap-3">
                    <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Event title…" autoFocus
                        className="col-span-2 input-cothon" />
                    <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)}
                        className="input-cothon" />
                    <input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)}
                        className="input-cothon" />
                    <div className="flex gap-2">
                        <select value={newType} onChange={(e) => setNewType(e.target.value as CalendarEvent['type'])}
                            className="flex-1 input-cothon appearance-none">
                            <option value="PERSONAL">Personal</option>
                            <option value="EXAM">Exam</option>
                            <option value="REVISION">Revision</option>
                            <option value="CLASS">Class</option>
                        </select>
                        <button type="submit" className="bg-amber hover:bg-gold text-obsidian px-4 rounded-lg text-sm font-bold interactive">Add</button>
                    </div>
                </motion.form>
            )}

            {/* Calendar Body */}
            <motion.div variants={fadeUp} className="flex-1 overflow-auto">
                {view === 'month' && <MonthView current={current} events={events} deleteEvent={setEventToDelete} onDayClick={(d) => { setNewDate(format(d, 'yyyy-MM-dd')); setShowAddForm(true); }} />}
                {view === 'week' && <WeekView current={current} events={events} deleteEvent={setEventToDelete} hours={HOURS} />}
                {view === 'day' && <DayView current={current} events={events} deleteEvent={setEventToDelete} hours={HOURS} />}
            </motion.div>

            <ConfirmDialog
                open={!!eventToDelete}
                onOpenChange={(open) => { if (!open) setEventToDelete(null); }}
                title="Delete Event?"
                description="Are you sure you want to delete this event? This action cannot be undone."
                confirmText="Delete"
                onConfirm={() => {
                    if (eventToDelete) deleteEvent(eventToDelete);
                }}
            />
        </motion.div>
    );
}

// ─── Month View ───────────────────────────────────────────────────────────────

function MonthView({ current, events, deleteEvent, onDayClick }: {
    current: Date; events: CalendarEvent[];
    deleteEvent: (id: string) => void;
    onDayClick: (d: Date) => void;
}) {
    const monthStart = startOfMonth(current);
    const monthEnd = endOfMonth(current);
    const start = startOfWeek(monthStart, { weekStartsOn: 1 });
    const end = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const weeks: Date[][] = [];
    let day = start;
    while (day <= end) {
        const week: Date[] = [];
        for (let i = 0; i < 7; i++) { week.push(day); day = addDays(day, 1); }
        weeks.push(week);
    }

    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    return (
        <div className="h-full">
            {/* Day name row */}
            <div className="grid grid-cols-7 border-b border-glass-border mb-1">
                {days.map((d) => (
                    <div key={d} className="text-center text-xs font-semibold text-ash py-2">{d}</div>
                ))}
            </div>
            {/* Weeks */}
            <div className="grid" style={{ gridTemplateRows: `repeat(${weeks.length}, 1fr)`, height: '100%' }}>
                {weeks.map((week, wi) => (
                    <div key={wi} className="grid grid-cols-7 border-b border-glass-border/20">
                        {week.map((day, di) => {
                            const dayEvents = events.filter((e) => isSameDay(parse(e.date, 'yyyy-MM-dd', new Date()), day));
                            return (
                                <div key={di} onClick={() => onDayClick(day)}
                                    className={cn(
                                        'border-r border-glass-border/20 p-1 cursor-pointer hover:bg-abyss/50 transition-colors min-h-[80px]',
                                        !isSameMonth(day, current) && 'opacity-30',
                                        isToday(day) && 'bg-crimson/5'
                                    )}>
                                    <span className={cn(
                                        'text-xs font-semibold w-6 h-6 inline-flex items-center justify-center rounded-full',
                                        isToday(day) ? 'bg-crimson text-pearl' : 'text-ash'
                                    )}>{format(day, 'd')}</span>
                                    <div className="mt-1 space-y-0.5">
                                        {dayEvents.slice(0, 3).map((e) => (
                                            <div
                                                key={e.id}
                                                className={cn('text-xs px-1 py-0.5 rounded truncate group relative', !e.color && TYPE_COLORS[e.type])}
                                                style={e.color ? {
                                                    backgroundColor: `${e.color}1c`,
                                                    borderLeft: `2px solid ${e.color}`,
                                                    color: e.color
                                                } : undefined}
                                            >
                                                {e.time && <span className="opacity-70 mr-1">{e.time}</span>}
                                                {e.title}
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button onClick={(ev) => { ev.stopPropagation(); deleteEvent(e.id); }}
                                                            className="absolute right-0 top-0 opacity-0 group-hover:opacity-100 px-1">
                                                            <X size={10} />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>Delete event</TooltipContent>
                                                </Tooltip>
                                            </div>
                                        ))}
                                        {dayEvents.length > 3 && <div className="text-xs text-ash">+{dayEvents.length - 3} more</div>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
        </div>
    );
}

// ─── Week View ────────────────────────────────────────────────────────────────

function WeekView({ current, events, deleteEvent, hours }: {
    current: Date; events: CalendarEvent[];
    deleteEvent: (id: string) => void;
    hours: number[];
}) {
    const weekStart = startOfWeek(current, { weekStartsOn: 1 });
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

    return (
        <div className="flex overflow-x-auto">
            {/* Time labels */}
            <div className="w-14 shrink-0">
                <div className="h-10 border-b border-glass-border/20" />
                {hours.map((h) => (
                    <div key={h} className="h-14 border-b border-glass-border/10 text-xs text-ash/50 font-mono px-1 pt-0.5">
                        {String(h).padStart(2, '0')}:00
                    </div>
                ))}
            </div>
            {/* Day columns */}
            <div className="flex flex-1 min-w-[560px]">
                {weekDays.map((day, i) => {
                    const dayEvents = events.filter((e) => isSameDay(parse(e.date, 'yyyy-MM-dd', new Date()), day) && e.time);
                    return (
                        <div key={i} className="flex-1 border-r border-glass-border/20">
                            {/* Day header */}
                            <div className={cn('h-10 border-b border-glass-border/20 flex items-center justify-center gap-1',
                                isToday(day) && 'bg-crimson/10')}>
                                <span className="text-xs text-ash">{format(day, 'EEE')}</span>
                                <span className={cn('text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full',
                                    isToday(day) ? 'bg-crimson text-pearl' : 'text-pearl')}>{format(day, 'd')}</span>
                            </div>
                            {/* Hour slots */}
                            <div className="relative">
                                {hours.map((h) => (
                                    <div key={h} className="h-14 border-b border-glass-border/10" />
                                ))}
                                {/* Events */}
                                {dayEvents.map((e) => {
                                    const [eh, em] = (e.time ?? '00:00').split(':').map(Number);
                                    const top = (eh - 7) * 56 + (em / 60) * 56;
                                    return (
                                        <div key={e.id}
                                            className={cn('absolute left-0.5 right-0.5 rounded px-1 pt-0.5 text-xs overflow-hidden group', !e.color && TYPE_COLORS[e.type])}
                                            style={{
                                                top,
                                                minHeight: '28px',
                                                ...(e.color ? {
                                                    backgroundColor: `${e.color}1c`,
                                                    borderLeft: `2px solid ${e.color}`,
                                                    color: e.color
                                                } : {})
                                            }}>
                                            <span className="font-semibold truncate block">{e.title}</span>
                                            <span className="opacity-70">{e.time}</span>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <button onClick={() => deleteEvent(e.id)} className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-xs">
                                                        <X size={12} />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent>Delete event</TooltipContent>
                                            </Tooltip>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ─── Day View ─────────────────────────────────────────────────────────────────

function DayView({ current, events, deleteEvent, hours }: {
    current: Date; events: CalendarEvent[];
    deleteEvent: (id: string) => void;
    hours: number[];
}) {
    const dayEvents = events
        .filter((e) => isSameDay(parse(e.date, 'yyyy-MM-dd', new Date()), current) && e.time)
        .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));

    return (
        <div className="flex">
            {/* Time labels */}
            <div className="w-14 shrink-0">
                {hours.map((h) => (
                    <div key={h} className="h-16 border-b border-glass-border/10 text-xs text-ash/50 font-mono px-1 pt-0.5">
                        {String(h).padStart(2, '0')}:00
                    </div>
                ))}
            </div>
            {/* Events lane */}
            <div className="flex-1 relative">
                {hours.map((h) => <div key={h} className="h-16 border-b border-glass-border/10" />)}
                {dayEvents.map((e) => {
                    const [eh, em] = (e.time ?? '00:00').split(':').map(Number);
                    const top = (eh - 7) * 64 + (em / 60) * 64;
                    return (
                        <div key={e.id}
                            className={cn('absolute left-1 right-1 rounded px-2 pt-1 text-sm overflow-hidden group', !e.color && TYPE_COLORS[e.type])}
                            style={{
                                top,
                                minHeight: '40px',
                                ...(e.color ? {
                                    backgroundColor: `${e.color}1c`,
                                    borderLeft: `2px solid ${e.color}`,
                                    color: e.color
                                } : {})
                            }}>
                            <strong className="font-semibold">{e.title}</strong>
                            <span className="text-xs opacity-70 ml-2">{e.time}</span>
                            <button onClick={() => deleteEvent(e.id)} className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-xs">
                                <X size={12} />
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
