import { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { motion, AnimatePresence } from 'framer-motion';
import { overlayIn, staggerContainer, fadeUp } from '../../lib/animations';
import {
    FolderDot, GraduationCap, CalendarDays,
    BookOpen, Zap, Clock, Target, X,
    Play, PieChart,
    Layers, Award, TrendingUp,
    FileText, Terminal,
} from 'lucide-react';
import { useAppStore } from '../../stores';
import { cn } from '../../lib/utils';
import { StudyHeatmap } from './components/StudyHeatmap';
import { FocusTimer } from '../focus/components/FocusTimer';
import { FocusHistory } from '../focus/components/FocusHistory';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';

// ── Types ─────────────────────────────────────────────────────────────────────

type FeedEvent = {
    id: string;
    label: string;
    time: string;
    tag: string;
    tagColor: string;
    icon: React.ElementType;
};

// ── Main Page ─────────────────────────────────────────────────────────────────

export function DashboardPage() {
    const userName = useAppStore((s) => s.userName);
    const dashboardStats = useAppStore((s) => s.dashboardStats);
    const fetchDashboardStats = useAppStore((s) => s.fetchDashboardStats);
    const isLoadingDashboard = useAppStore((s) => s.isLoadingDashboard);
    const setActiveView = useAppStore((s) => s.setActiveView);
    const exams = useAppStore((s) => s.exams);
    const focusStatus = useAppStore((s) => s.focusStatus);
    const calendarEvents = useAppStore((s) => (s as any).events as any[] | undefined);

    const [isFocusModalOpen, setIsFocusModalOpen] = useState(false);

    const [revisionBlocks, setRevisionBlocks] = useState<any[]>([]);
    const [activeKanbans, setActiveKanbans] = useState<any[]>([]);
    const [mangaDrops, setMangaDrops] = useState<any[]>([]);

    const { subjects, timetableSlots, fetchSubjects, fetchTimetableSlots, projects, fetchProjects } = useAppStore();

    useEffect(() => {
        fetchDashboardStats();
        fetchSubjects();
        fetchTimetableSlots();
        fetchProjects();
    }, [fetchDashboardStats, fetchSubjects, fetchTimetableSlots, fetchProjects]);

    useEffect(() => {
        const loadCockpitData = async () => {
            try {
                // 1. Fetch SM-2 revision blocks
                const blocks = await invoke<any[]>('get_revision_blocks');
                setRevisionBlocks(blocks.filter((b: any) => !b.isCompleted));

                // 2. Fetch Manga drops
                const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                const todayWeekday = weekdays[new Date().getDay()];
                const mangas = await invoke<any[]>('get_manga_list');
                const drops = mangas.filter((m: any) => m.dropDay === todayWeekday && m.status === 'READING');
                setMangaDrops(drops);

                // 3. Fetch Sprints & Kanban Cards for active projects
                const activeProjs = projects.filter(p => p.isActive);
                const sprintTasks: any[] = [];
                const now = new Date();

                for (const p of activeProjs) {
                    const sprints = await invoke<any[]>('get_sprints', { projectId: p.id });
                    const currentSprint = sprints.find((s: any) => {
                        const sDate = new Date(s.startDate);
                        const eDate = new Date(s.endDate);
                        return sDate <= now && eDate >= now;
                    });
                    if (currentSprint) {
                        const cards = await invoke<any[]>('get_kanban_cards', { sprintId: currentSprint.id });
                        const pendingCards = cards.filter((c: any) => c.status !== 'DONE');
                        sprintTasks.push({
                            project: p.name,
                            sprint: currentSprint.title,
                            cards: pendingCards
                        });
                    }
                }
                setActiveKanbans(sprintTasks);
            } catch (err) {
                console.error('Failed to load cockpit data:', err);
            }
        };

        if (projects.length > 0) {
            loadCockpitData();
        }
    }, [projects]);

    // Build next-24h feed from exams + calendar events
    const next24hEvents: FeedEvent[] = useMemo(() => {
        const now = new Date();
        const cutoff = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const events: FeedEvent[] = [];

        exams.forEach((ex) => {
            const d = new Date(ex.date);
            if (d >= now && d <= cutoff) {
                events.push({
                    id: 'exam-' + ex.id,
                    label: ex.title,
                    time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    tag: 'EXAM',
                    tagColor: 'text-crimson',
                    icon: GraduationCap,
                });
            }
        });

        (calendarEvents ?? []).forEach((ev: any) => {
            const d = new Date(ev.date || ev.startDate || ev.datetime);
            if (d >= now && d <= cutoff) {
                const tagMap: Record<string, { tag: string; color: string; icon: React.ElementType }> = {
                    EXAM: { tag: 'EXAM', color: 'text-crimson', icon: GraduationCap },
                    REVISION: { tag: 'REVISION', color: 'text-flame', icon: Zap },
                    CLASS: { tag: 'CLASS', color: 'text-amber', icon: BookOpen },
                    PERSONAL: { tag: 'EVENT', color: 'text-sky-400', icon: CalendarDays },
                };
                const meta = tagMap[(ev.type || '').toUpperCase()] ?? { tag: 'EVENT', color: 'text-sky-400', icon: CalendarDays };
                events.push({
                    id: 'cal-' + ev.id,
                    label: ev.title,
                    time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    tag: meta.tag,
                    tagColor: meta.color,
                    icon: meta.icon,
                });
            }
        });

        events.sort((a, b) => a.time.localeCompare(b.time));
        return events;
    }, [exams, calendarEvents]);

    const todayIndex = (new Date().getDay() + 6) % 7;
    const todaySlots = useMemo(() => {
        const slots = timetableSlots.filter(s => s.dayOfWeek === todayIndex);
        const sorted = [...slots];
        sorted.sort((a, b) => a.startTime.localeCompare(b.startTime));
        return sorted;
    }, [timetableSlots, todayIndex]);

    const stats = dashboardStats;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

    return (
        <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="w-full h-full overflow-y-auto overflow-x-hidden p-6 md:p-7 pb-6 flex flex-col gap-6"
            style={{ overscrollBehavior: 'contain' }}
        >
            {/* ── Hero ── */}
            <motion.div
                variants={fadeUp}
                className="flex justify-between items-end mb-1 md:mb-7"
            >
                <div>
                    <h1 className="text-4xl font-bold tracking-[-0.02em] leading-tight mb-1.5">
                        {greeting}, <em className="not-italic bg-gradient-to-r from-crimson to-flame bg-clip-text text-transparent">{userName}.</em>
                    </h1>
                    <p className="text-[13px] text-[#5c5856]">
                        You have {stats?.upcoming_exams ?? 0} exams approaching and {next24hEvents.length} events today.
                    </p>
                </div>
                <div className="flex gap-7 hidden md:flex">
                    <div className="text-right">
                        <div className="text-[26px] font-bold tracking-[-0.03em] bg-gradient-to-r from-pearl to-ash bg-clip-text text-transparent">
                            {stats?.active_projects ?? 0}
                        </div>
                        <div className="text-[11px] text-[#5c5856] uppercase tracking-[0.08em]">Projects</div>
                    </div>
                    <div className="text-right">
                        <div className="text-[26px] font-bold tracking-[-0.03em] bg-gradient-to-r from-pearl to-ash bg-clip-text text-transparent">
                            {stats?.upcoming_exams ?? 0}
                        </div>
                        <div className="text-[11px] text-[#5c5856] uppercase tracking-[0.08em]">Exams</div>
                    </div>
                    <div className="text-right">
                        <div className="text-[26px] font-bold tracking-[-0.03em] bg-gradient-to-r from-pearl to-ash bg-clip-text text-transparent">
                            {stats?.active_manga ?? 0}
                        </div>
                        <div className="text-[11px] text-[#5c5856] uppercase tracking-[0.08em]">Manga</div>
                    </div>
                </div>
            </motion.div>

            {/* ── Daily Cockpit Review ── */}
            <motion.div
                variants={fadeUp}
                className="glass-surface border border-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.05)] rounded-2xl p-5"
            >
                <div className="flex items-center justify-between mb-4 border-b border-glass-border pb-3">
                    <div>
                        <h2 className="text-lg font-bold text-pearl flex items-center gap-2">
                            <Zap size={18} className="text-amber animate-pulse" />
                            Daily Review Ritual Cockpit
                        </h2>
                        <p className="text-xs text-ash/60">Your cockpit center for studies, tasks, and entertainment schedule.</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-full uppercase tracking-wider">
                        {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                    {/* Section 1: Timetable */}
                    <div className="space-y-3">
                        <h3 className="text-xs uppercase font-bold tracking-wider text-ash/80 flex items-center gap-1.5 border-b border-glass-border/40 pb-1.5">
                            <BookOpen size={13} className="text-amber" />
                            Today's Classes
                        </h3>
                        {todaySlots.length === 0 ? (
                            <p className="text-xs text-ash/50 italic py-2">No classes scheduled for today.</p>
                        ) : (
                            <div className="space-y-2">
                                {todaySlots.map(slot => {
                                    const sub = subjects.find(s => s.id === slot.subjectId);
                                    return (
                                        <div key={slot.id} className="p-2 rounded bg-black/20 border border-glass-border flex flex-col gap-1">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-semibold text-pearl truncate max-w-[130px]">{sub?.name ?? 'Class'}</span>
                                                <span className="text-[10px] bg-amber/15 text-amber border border-amber/25 px-1.5 py-0.25 rounded font-medium">{slot.type}</span>
                                            </div>
                                            <div className="flex justify-between text-[11px] text-ash/70">
                                                <span>⏱️ {slot.startTime} - {slot.endTime}</span>
                                                {slot.room && <span>🚪 Room {slot.room}</span>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Section 2: SM-2 Revisions */}
                    <div className="space-y-3">
                        <h3 className="text-xs uppercase font-bold tracking-wider text-ash/80 flex items-center gap-1.5 border-b border-glass-border/40 pb-1.5">
                            <GraduationCap size={13} className="text-crimson" />
                            Spaced Revisions
                        </h3>
                        {revisionBlocks.length === 0 ? (
                            <p className="text-xs text-ash/50 italic py-2">No pending spaced repetitions due.</p>
                        ) : (
                            <div className="space-y-2">
                                {revisionBlocks.slice(0, 3).map(block => {
                                    const sub = subjects.find(s => s.id === block.subjectId);
                                    return (
                                        <div key={block.id} className="p-2 rounded bg-black/20 border border-glass-border flex flex-col gap-1">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-semibold text-pearl truncate max-w-[150px]">{sub?.name ?? 'Subject'}</span>
                                                <span className="text-[10px] bg-crimson/15 text-crimson border border-crimson/25 px-1.5 py-0.25 rounded font-medium">{block.technique}</span>
                                            </div>
                                            <div className="flex justify-between text-[11px] text-ash/70">
                                                <span>📅 Due: {block.date}</span>
                                                <span>⏱️ {block.duration}m</span>
                                            </div>
                                        </div>
                                    );
                                })}
                                {revisionBlocks.length > 3 && (
                                    <div className="text-right text-[10px] text-ash/60 mt-1">
                                        + {revisionBlocks.length - 3} more revisions due
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Section 3: Sprints */}
                    <div className="space-y-3">
                        <h3 className="text-xs uppercase font-bold tracking-wider text-ash/80 flex items-center gap-1.5 border-b border-glass-border/40 pb-1.5">
                            <Target size={13} className="text-indigo-400" />
                            Active Sprints Tasks
                        </h3>
                        {activeKanbans.length === 0 ? (
                            <p className="text-xs text-ash/50 italic py-2">No active sprints today.</p>
                        ) : (
                            <div className="space-y-2">
                                {activeKanbans.map((group, idx) => (
                                    <div key={idx} className="space-y-1">
                                        <div className="text-[11px] font-bold text-indigo-400 uppercase tracking-wide truncate">{group.project}</div>
                                        {group.cards.length === 0 ? (
                                            <p className="text-[11px] text-ash/50 italic pl-1">All sprint tasks completed!</p>
                                        ) : (
                                            group.cards.slice(0, 2).map((card: any) => (
                                                <div key={card.id} className="p-1.5 rounded bg-black/10 border border-glass-border/60 flex items-center justify-between text-xs">
                                                    <span className="text-pearl truncate max-w-[140px]">{card.title}</span>
                                                    <span className={cn(
                                                        'text-[9px] px-1 py-0.25 rounded font-medium border uppercase tracking-wider',
                                                        card.status === 'DOING'
                                                            ? 'bg-amber/10 text-amber border-amber/20'
                                                            : 'bg-ash/10 text-ash border-ash/20'
                                                    )}>
                                                        {card.status}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                        {group.cards.length > 2 && (
                                            <div className="text-[10px] text-ash/60 pl-1 mt-1">
                                                + {group.cards.length - 2} more tasks in sprint
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Section 4: Manga drops */}
                    <div className="space-y-3">
                        <h3 className="text-xs uppercase font-bold tracking-wider text-ash/80 flex items-center gap-1.5 border-b border-glass-border/40 pb-1.5">
                            <BookOpen size={13} className="text-rose-400" />
                            Tonight's Manga Drops
                        </h3>
                        {mangaDrops.length === 0 ? (
                            <p className="text-xs text-ash/50 italic py-2">No manga drops scheduled for today.</p>
                        ) : (
                            <div className="space-y-2">
                                {mangaDrops.map(manga => (
                                    <div key={manga.id} className="p-2 rounded bg-black/20 border border-glass-border flex gap-2.5 items-center">
                                        {manga.coverUrl && (
                                            <img src={manga.coverUrl} alt={manga.title} className="w-8 h-12 object-cover rounded bg-midnight shrink-0 border border-glass-border/40" />
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <div className="text-xs font-semibold text-pearl truncate">{manga.title}</div>
                                            <div className="text-[11px] text-ash/60 mt-0.5 font-medium">Read: Ch. {manga.currentChapter}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>

            {isLoadingDashboard && (
                <motion.div variants={fadeUp} className="grid grid-cols-3 gap-5 mb-6">
                    {[0, 1, 2].map(i => <Skeleton key={i} className="h-48 w-full rounded-[14px]" />)}
                </motion.div>
            )}

            {/* ── 3-Column Grid ── */}
            <motion.div
                variants={fadeUp}
                className="grid grid-cols-1 lg:grid-cols-[300px_1fr_300px] gap-5"
            >

                {/* ── LEFT COLUMN ── */}
                <div className="flex flex-col gap-5">

                    {/* Focus Card */}
                    <div
                        className="card text-center cursor-pointer px-[22px] py-7"
                        style={{
                            background: 'linear-gradient(145deg, rgba(99, 102, 241, 0.05), rgba(255, 255, 255, 0.01))',
                            borderColor: 'rgba(99, 102, 241, 0.15)',
                        }}
                        onClick={() => setIsFocusModalOpen(true)}
                    >
                        {/* Timer Ring */}
                        <div className="relative w-[110px] h-[110px] mx-auto mb-[18px]">
                            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                                <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="3" />
                                <circle
                                    cx="50" cy="50" r="45"
                                    fill="none"
                                    stroke="url(#timerGrad)"
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                    strokeDasharray="283"
                                    strokeDashoffset="80"
                                />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="font-mono text-2xl font-medium text-pearl leading-none">25:00</span>
                                <span className="text-[9px] text-[#5c5856] tracking-[0.1em] mt-[2px]">FOCUS</span>
                            </div>
                        </div>
                        <div className="text-[13px] text-ash flex items-center gap-1.5 justify-center mb-4">
                            <BookOpen size={12} className="text-amber" />
                            Deep Work Session
                        </div>
                        <button className="btn-fire">
                            <Play size={14} />
                            Start Session
                        </button>
                    </div>

                    {/* Upcoming Events */}
                    <div className="card">
                        <div className="card-head">
                            <div className="card-title"><CalendarDays size={13} /> Upcoming</div>
                        </div>
                        {next24hEvents.length === 0 ? (
                            <EmptyState
                                icon={<Clock />}
                                title="All clear"
                                subtitle="No upcoming events in the next 24 hours."
                            />
                        ) : (
                            <div className="flex flex-col gap-[10px]">
                                {next24hEvents.slice(0, 3).map((ev) => (
                                    <div
                                        key={ev.id}
                                        className="flex items-center gap-[14px] p-3 rounded-[9px] border border-transparent bg-[rgba(255,255,255,0.015)] hover:bg-[rgba(255,255,255,0.035)] hover:border-[rgba(255,255,255,0.07)] transition-all duration-150"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.07)] flex flex-col items-center justify-center shrink-0">
                                            <ev.icon size={16} className="text-amber" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-[13px] font-medium truncate mb-[3px]">{ev.label}</h4>
                                            <p className="text-[11px] text-[#5c5856] flex items-center gap-1">
                                                <Clock size={10} /> {ev.time}
                                            </p>
                                        </div>
                                        <span className={cn(
                                            'badge',
                                            ev.tag === 'EXAM' ? 'red' : ev.tag === 'REVISION' ? 'yellow' : 'green'
                                        )}>
                                            {ev.tag}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* ── CENTER COLUMN ── */}
                <div className="flex flex-col gap-5">

                    {/* Heatmap */}
                    <StudyHeatmap />

                    {/* Streak + Quick Actions */}
                    <div className="card" style={{ padding: 18 }}>
                        {/* Streak Row */}
                        <div className="flex items-center gap-3 p-3 rounded-[9px] bg-[rgba(99,102,241,0.06)] border border-[rgba(99,102,241,0.15)] mb-4">
                            <div className="text-[22px]">🔥</div>
                            <div>
                                <div className="text-[22px] font-extrabold text-amber tracking-[-0.02em]">
                                    {stats?.today_events ?? 0}
                                </div>
                                <div className="text-[11px] text-[#5c5856]">Day study streak — keep it up</div>
                            </div>
                        </div>

                        {/* Quick Actions Grid */}
                        <div className="grid grid-cols-2 gap-[10px]">
                            {[
                                { label: 'New Subject', icon: BookOpen, view: 'academic' },
                                { label: 'Create Note', icon: FileText, view: 'academic' },
                                { label: 'Set Goal', icon: Target, view: 'academic' },
                                { label: 'Terminal', icon: Terminal, view: 'projects' },
                            ].map((qa) => (
                                <button
                                    key={qa.label}
                                    onClick={() => setActiveView(qa.view)}
                                    className="flex flex-col items-center gap-[9px] bg-[rgba(255,255,255,0.025)] border border-[rgba(255,255,255,0.07)] rounded-[9px] px-3 py-4 text-ash cursor-pointer transition-all duration-200 hover:bg-[rgba(255,255,255,0.06)] hover:border-[rgba(255,255,255,0.14)] hover:text-pearl hover:-translate-y-[2px] group active:scale-[0.97]"
                                >
                                    <qa.icon size={18} className="transition-all duration-200 group-hover:text-amber group-hover:scale-110" />
                                    <span className="text-[12px] font-medium">{qa.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* ── RIGHT COLUMN ── */}
                <div className="flex flex-col gap-5">

                    {/* Metrics Rings */}
                    <div className="card">
                        <div className="card-head">
                            <div className="card-title"><PieChart size={13} /> Metrics</div>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                            {[
                                { pct: Math.min(Math.round(((stats?.upcoming_exams ?? 0) / Math.max(stats?.upcoming_exams ?? 1, 1)) * 100), 100), label: 'Weekly\nGoal' },
                                { pct: Math.min((stats?.active_manga ?? 0) * 10, 100), label: 'Revision\nCover' },
                                { pct: Math.min((stats?.active_projects ?? 0) * 15, 100), label: 'Projects\nHealth' },
                            ].map((ring, i) => (
                                <div key={i} className="flex flex-col items-center gap-[10px]">
                                    <div className="relative w-16 h-16">
                                        <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                            <path
                                                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                                fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="3.5"
                                            />
                                            <path
                                                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                                fill="none" stroke="url(#rGrad)" strokeWidth="3.5"
                                                strokeLinecap="round"
                                                strokeDasharray={`${ring.pct},100`}
                                                style={{ transition: 'stroke-dasharray 1.4s cubic-bezier(0.25,1,0.5,1)' }}
                                            />
                                        </svg>
                                        <div className="absolute inset-0 flex items-center justify-center text-[13px] font-bold text-pearl">
                                            {ring.pct}%
                                        </div>
                                    </div>
                                    <span className="text-[11px] text-[#5c5856] text-center leading-[1.4] whitespace-pre-line">{ring.label}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Active Projects */}
                    <div className="card">
                        <div className="card-head">
                            <div className="card-title"><Layers size={13} /> Active Projects</div>
                        </div>
                        <div className="flex flex-col gap-4">
                            {(stats?.active_projects ?? 0) === 0 ? (
                                <EmptyState
                                    icon={<FolderDot />}
                                    title="No projects"
                                    subtitle="Create your first project to get started."
                                />
                            ) : (
                                Array.from({ length: Math.min(stats?.active_projects ?? 0, 3) }).map((_, i) => (
                                    <div key={i}>
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-[13px] font-medium">Project {i + 1}</span>
                                            <span className="text-[11px] text-[#5c5856]">In Progress</span>
                                        </div>
                                        <div className="h-[5px] bg-[rgba(255,255,255,0.05)] rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-gradient-to-r from-crimson to-flame rounded-full shadow-[0_0_8px_rgba(99,102,241,0.2)]"
                                                style={{
                                                    width: `${30 + i * 25}%`,
                                                    transition: 'width 1.2s cubic-bezier(0.25,1,0.5,1)',
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* GPA Card */}
                    <div
                        className="card"
                        style={{
                            background: 'linear-gradient(145deg, rgba(255,255,255,0.02), rgba(99,102,241,0.02))',
                            borderColor: 'rgba(255,255,255,0.08)',
                        }}
                    >
                        <div className="card-head">
                            <div className="card-title"><Award size={13} /> GPA Tracker</div>
                            <TrendingUp size={14} className="text-[#5c5856]" />
                        </div>
                        <div className="flex items-baseline gap-[10px] mb-3">
                            <span className="font-mono text-[38px] font-medium bg-gradient-to-r from-crimson to-flame bg-clip-text text-transparent leading-none">
                                —
                            </span>
                            <span className="text-[12px] text-[#5c5856]">/ 4.00</span>
                        </div>
                        <div className="h-1 bg-[rgba(255,255,255,0.05)] rounded-full overflow-hidden">
                            <div className="w-0 h-full bg-gradient-to-r from-crimson to-flame rounded-full shadow-[0_0_8px_rgba(99,102,241,0.2)]" />
                        </div>
                        <div className="flex justify-between mt-2">
                            <span className="text-[11px] text-[#5c5856]">Enter scores in Academic</span>
                            <span className="text-[11px] text-amber cursor-pointer" onClick={() => setActiveView('academic')}>Go →</span>
                        </div>
                    </div>
                </div>

            </motion.div>

            {/* ── Focus Session Modal ── */}
            <AnimatePresence>
                {(isFocusModalOpen || focusStatus === 'running' || focusStatus === 'break' || focusStatus === 'paused') && (
                    <div className="fixed inset-0 z-[100] bg-obsidian/90 backdrop-blur-md overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
                        <div className="min-h-full flex items-center justify-center p-4 py-12">
                            <motion.div
                                variants={overlayIn}
                                initial="hidden"
                                animate="visible"
                                exit="hidden"
                                className="relative w-full max-w-4xl flex flex-col items-center"
                            >
                                {focusStatus === 'idle' && (
                                    <button
                                        onClick={() => setIsFocusModalOpen(false)}
                                        className="absolute -top-6 right-0 md:right-4 p-3 bg-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.1)] rounded-full text-ash hover:text-pearl transition-colors z-50"
                                    >
                                        <X size={24} />
                                    </button>
                                )}

                                <div className="w-full">
                                    <div className="max-w-lg mx-auto">
                                        <FocusTimer />
                                    </div>

                                    {focusStatus === 'idle' && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                                            className="mt-16 max-w-2xl mx-auto"
                                        >
                                            <h3 className="text-xl font-bold text-pearl mb-6 text-center">Session History</h3>
                                            <div className="max-h-[40vh] overflow-y-auto pr-4">
                                                <FocusHistory />
                                            </div>
                                        </motion.div>
                                    )}
                                </div>
                            </motion.div>
                        </div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
