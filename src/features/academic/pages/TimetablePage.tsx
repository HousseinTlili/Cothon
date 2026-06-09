import { useEffect, useState } from 'react';
import { useAppStore } from '../../../stores';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip';
import { Skeleton } from '../../../components/ui/Skeleton';

import { cn } from '../../../lib/utils';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Time range visible in the grid: 08:00 – 19:00
const HOURS = Array.from({ length: 12 }, (_, i) => i + 8); // 8..19

const SLOT_TYPE_COLORS: Record<string, string> = {
    COURSE: 'bg-crimson/20 border-crimson text-crimson',
    LAB: 'bg-amber/20  border-amber  text-amber',
    TD: 'bg-flame/20  border-flame  text-flame',
};

function timeToMinutes(t: string) {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
}

export function TimetablePage() {
    const {
        subjects,
        timetableSlots,
        isLoadingAcademic,
        fetchSubjects,
        fetchTimetableSlots,
        addTimetableSlot,
        deleteTimetableSlot,
    } = useAppStore();

    useEffect(() => {
        fetchSubjects();
        fetchTimetableSlots();
    }, [fetchSubjects, fetchTimetableSlots]);

    // Form
    const [subjectId, setSubjectId] = useState('');
    const [day, setDay] = useState(1);
    const [start, setStart] = useState('08:30');
    const [end, setEnd] = useState('10:00');
    const [room, setRoom] = useState('');
    const [type, setType] = useState('COURSE');
    const [instructor, setInstructor] = useState('');
    const [showForm, setShowForm] = useState(false);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subjectId) return;
        await addTimetableSlot({
            subjectId,
            dayOfWeek: day,
            startTime: start,
            endTime: end,
            room: room || null,
            type,
            instructor: instructor || null,
        });
        toast.success('Timetable slot added');
        setShowForm(false);
    };

    // Grid helpers
    const GRID_START_MIN = 8 * 60;   // 08:00
    const GRID_END_MIN = 20 * 60;  // 20:00
    const GRID_TOTAL_MIN = GRID_END_MIN - GRID_START_MIN; // 720

    const topPct = (slot: { startTime: string }) =>
        ((timeToMinutes(slot.startTime) - GRID_START_MIN) / GRID_TOTAL_MIN) * 100;
    const heightPct = (slot: { startTime: string; endTime: string }) =>
        ((timeToMinutes(slot.endTime) - timeToMinutes(slot.startTime)) / GRID_TOTAL_MIN) * 100;

    return (
        <div className="flex flex-col gap-4 h-full animate-slide-up">
            {/* Header */}
            <header className="flex items-center justify-between border-b border-glass-border pb-4">
                <div>
                    <h1 className="text-2xl font-display text-gold font-bold">Weekly Timetable</h1>
                    <p className="text-ash text-sm mt-0.5">ESPRIT Schedule — Semester View</p>
                </div>
                <button
                    onClick={() => setShowForm((v) => !v)}
                    className="flex items-center gap-2 px-4 py-2 bg-crimson hover:bg-fire text-pearl rounded-lg text-sm font-bold transition-colors shadow-glow-crimson interactive"
                >
                    <Plus size={16} /> Add Slot
                </button>
            </header>

            {/* Inline Add-Slot Form */}
            {showForm && (
                <form onSubmit={handleAdd} className="glass-surface p-5 grid grid-cols-2 md:grid-cols-3 gap-3 animate-fade-in">
                    <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}
                        className="col-span-2 md:col-span-1 input-cothon appearance-none">
                        <option value="" disabled>Subject…</option>
                        {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <select value={day} onChange={(e) => setDay(Number(e.target.value))}
                        className="input-cothon appearance-none">
                        {DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
                    </select>
                    <select value={type} onChange={(e) => setType(e.target.value)}
                        className="input-cothon appearance-none">
                        <option>COURSE</option><option>LAB</option><option>TD</option>
                    </select>
                    <input type="time" value={start} onChange={(e) => setStart(e.target.value)}
                        className="input-cothon" />
                    <input type="time" value={end} onChange={(e) => setEnd(e.target.value)}
                        className="input-cothon" />
                    <input placeholder="Room (optional)" value={room} onChange={(e) => setRoom(e.target.value)}
                        className="input-cothon" />
                    <input placeholder="Instructor (optional)" value={instructor} onChange={(e) => setInstructor(e.target.value)}
                        className="input-cothon" />
                    <button type="submit" className="col-span-2 md:col-span-1 bg-crimson hover:bg-fire text-pearl rounded-lg py-2 text-sm font-bold shadow-glow-crimson interactive">
                        Save Slot
                    </button>
                </form>
            )}

            {isLoadingAcademic && <Skeleton className="h-4 w-32" />}

            {/* Weekly Grid */}
            <div className="flex-1 overflow-x-auto">
                <div className="min-w-[700px]">
                    {/* Day Headers */}
                    <div className="grid grid-cols-7 mb-1" style={{ paddingLeft: '3rem' }}>
                        {DAYS.map((d, i) => (
                            <div key={d} className="text-center text-xs font-semibold text-ash py-2">
                                {DAY_SHORT[i]}
                            </div>
                        ))}
                    </div>

                    {/* Grid body */}
                    <div className="flex">
                        {/* Time labels */}
                        <div className="w-12 shrink-0 relative" style={{ height: '480px' }}>
                            {HOURS.map((h) => (
                                <div
                                    key={h}
                                    className="absolute text-xs text-ash/60 font-mono right-1"
                                    style={{ top: `${((h - 8) / 12) * 100}%` }}
                                >
                                    {String(h).padStart(2, '0')}:00
                                </div>
                            ))}
                        </div>

                        {/* Day columns */}
                        <div className="flex-1 grid grid-cols-6 gap-1 relative" style={{ height: '480px' }}>
                            {/* Horizontal hour lines */}
                            {HOURS.map((h) => (
                                <div
                                    key={h}
                                    className="absolute left-0 right-0 border-t border-glass-border/30 pointer-events-none"
                                    style={{ top: `${((h - 8) / 12) * 100}%` }}
                                />
                            ))}

                            {DAYS.map((_, dayIdx) => {
                                const dayNum = dayIdx + 1;
                                const daySlots = timetableSlots.filter((s) => s.dayOfWeek === dayNum);
                                const subject = (id: string) => subjects.find((s) => s.id === id);

                                return (
                                    <div key={dayIdx} className="relative h-full bg-abyss/20 rounded-lg">
                                        {daySlots.map((slot) => {
                                            const sub = subject(slot.subjectId);
                                            const colorClass = SLOT_TYPE_COLORS[slot.type] || 'bg-pearl/10 border-pearl text-pearl';
                                            return (
                                                <div
                                                    key={slot.id}
                                                    className={cn(
                                                        'absolute left-0.5 right-0.5 rounded border-l-4 px-1.5 pt-1 overflow-hidden group cursor-pointer',
                                                        colorClass
                                                    )}
                                                    style={{
                                                        top: `${topPct(slot)}%`,
                                                        height: `${Math.max(heightPct(slot), 4)}%`,
                                                    }}
                                                >
                                                    <p className="text-xs font-bold truncate leading-tight">{sub?.name ?? '?'}</p>
                                                    <p className="text-xs opacity-70 truncate">{slot.startTime}–{slot.endTime}</p>
                                                    {slot.room && <p className="text-xs opacity-60 truncate">{slot.room}</p>}
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <button
                                                                onClick={() => {
                                                                    deleteTimetableSlot(slot.id);
                                                                    toast.success('Timetable slot deleted');
                                                                }}
                                                                className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 text-xs"
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>Delete slot</TooltipContent>
                                                    </Tooltip>
                                                </div>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
