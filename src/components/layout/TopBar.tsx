import { useState, useEffect, useRef } from 'react';
import { Search, Plus, Bell, Moon, Sun, ChevronRight, Brain, Calendar, BookOpen, CheckSquare, BellRing, Sparkles, Play, Pause, SkipForward, SkipBack, Square, Music, Volume2, VolumeX, Tv } from 'lucide-react';
import { useAppStore } from '../../stores';
import { cn } from '../../lib/utils';
import { format, isToday, isTomorrow } from 'date-fns';
import { invoke } from '@tauri-apps/api/core';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import { toast } from 'sonner';

export function TopBar() {
    const [time, setTime] = useState(new Date());
    const activeView = useAppStore((s) => s.activeView);
    const setActiveView = useAppStore((s) => s.setActiveView);
    const fetchUserPreferences = useAppStore((s) => s.fetchUserPreferences);
    const openCommandPalette = useAppStore((s) => s.openCommandPalette);
    const theme = useAppStore((s) => s.theme);
    const setTheme = useAppStore((s) => s.setTheme);
    const openCapture = useAppStore((s) => s.openCapture);

    // Music Player selectors
    const currentTrack = useAppStore((s) => s.currentTrack);
    const isPlaying = useAppStore((s) => s.isPlaying);
    const playPause = useAppStore((s) => s.playPause);
    const stopTrack = useAppStore((s) => s.stopTrack);
    const nextTrack = useAppStore((s) => s.nextTrack);
    const prevTrack = useAppStore((s) => s.prevTrack);
    const isMuted = useAppStore((s) => s.isMuted);
    const setIsMuted = useAppStore((s) => s.setIsMuted);


    interface NotificationItem {
        id: string;
        type: 'revision' | 'exam' | 'manga' | 'task' | 'anime';
        title: string;
        description: string;
    }

    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [notifOpen, setNotifOpen] = useState(false);
    const notifRef = useRef<HTMLDivElement>(null);

    // Pull store data
    const todos = useAppStore((s) => s.todos);
    const exams = useAppStore((s) => s.exams);
    const subjects = useAppStore((s) => s.subjects);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
                setNotifOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Load dynamic notifications when opened
    useEffect(() => {
        if (!notifOpen) return;

        const loadNotifications = async () => {
            const list: NotificationItem[] = [];

            try {
                // 1. Fetch revision blocks
                const revisionBlocks = await invoke<any[]>('get_revision_blocks');
                const todayStr = format(new Date(), 'yyyy-MM-dd');
                const dueRevisions = revisionBlocks.filter(b => !b.isCompleted && b.date <= todayStr);
                dueRevisions.forEach(rev => {
                    const subject = subjects.find(s => s.id === rev.subjectId);
                    list.push({
                        id: `rev-${rev.id}`,
                        type: 'revision',
                        title: rev.date === todayStr ? 'Revision Due Today' : 'Revision Overdue',
                        description: `🧠 Review ${subject?.name || 'Subject'} via ${rev.technique}`,
                    });
                });

                // 2. Fetch manga & anime drops
                const mangaList = await invoke<any[]>('get_manga_list');
                const animeList = await invoke<any[]>('get_anime_list');
                const todayWeekday = format(new Date(), 'EEEE'); // "Monday", etc.
                const activeManga = mangaList.filter(m => m.status === 'READING' && m.dropDay === todayWeekday);
                activeManga.forEach(m => {
                    list.push({
                        id: `manga-${m.id}`,
                        type: 'manga',
                        title: 'Manga Drop Today',
                        description: `📖 ${m.title} chapter drops today`,
                    });
                });
                const activeAnime = animeList.filter(a => a.status === 'WATCHING' && a.dropDay === todayWeekday);
                activeAnime.forEach(a => {
                    list.push({
                        id: `anime-${a.id}`,
                        type: 'anime',
                        title: 'Anime Drop Today',
                        description: `📺 ${a.title} episode drops today`,
                    });
                });

                // 3. Fetch exams due today or tomorrow
                exams.forEach(exam => {
                    const examDate = new Date(exam.date);
                    if (isToday(examDate)) {
                        const subject = subjects.find(s => s.id === exam.subjectId);
                        list.push({
                            id: `exam-${exam.id}`,
                            type: 'exam',
                            title: 'Exam Today!',
                            description: `🚨 ${subject?.name || 'Subject'} Exam: ${exam.title}`,
                        });
                    } else if (isTomorrow(examDate)) {
                        const subject = subjects.find(s => s.id === exam.subjectId);
                        list.push({
                            id: `exam-${exam.id}`,
                            type: 'exam',
                            title: 'Exam Tomorrow',
                            description: `📅 Prep for ${subject?.name || 'Subject'} Exam: ${exam.title}`,
                        });
                    }
                });

                // 4. Fetch incomplete tasks due today or overdue
                const dueTodos = todos.filter(t => !t.completed && t.dueDate && t.dueDate <= todayStr);
                dueTodos.forEach(todo => {
                    list.push({
                        id: `todo-${todo.id}`,
                        type: 'task',
                        title: todo.dueDate === todayStr ? 'Task Due Today' : 'Task Overdue',
                        description: `✔️ ${todo.title}`,
                    });
                });

            } catch (err) {
                console.error('Failed to load notifications:', err);
            }

            setNotifications(list);
        };

        loadNotifications();
    }, [notifOpen, todos, exams, subjects]);

    // Send system notification test
    const triggerSystemTest = async () => {
        try {
            let permissionGranted = await isPermissionGranted();
            if (!permissionGranted) {
                const permission = await requestPermission();
                permissionGranted = permission === 'granted';
            }
            if (permissionGranted) {
                sendNotification({
                    title: 'Cothon OS',
                    body: 'Windows native system notifications are working correctly!'
                });
                toast.success('Native system test notification sent!');
            } else {
                toast.error('System notification permission denied.');
            }
        } catch (err) {
            console.error('Failed to trigger system notification:', err);
            toast.error('Failed to send native notification');
        }
    };

    useEffect(() => {
        fetchUserPreferences();
    }, [fetchUserPreferences]);

    // Live clock — update every 30s
    useEffect(() => {
        const id = setInterval(() => setTime(new Date()), 30_000);
        return () => clearInterval(id);
    }, []);

    const dateStr = time.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    // Map view IDs to display titles
    const pageTitles: Record<string, string> = {
        dashboard: 'Command Harbor',
        academic: 'Academic Engine',
        calendar: 'Hybrid Calendar',
        manga: 'Manga Vault',
        anime: 'Anime Vault',
        series: 'Series Vault',
        books: 'Book Vault',
        projects: 'Project Space',
        inbox: 'Capture Inbox',
        settings: 'Settings',
    };
    const pageTitle = pageTitles[activeView] || 'Cothon';

    return (
        <header
            className="h-14 shrink-0 flex items-center justify-between px-7 border-b border-[rgba(255,255,255,0.07)] bg-[rgba(7,6,10,0.4)] backdrop-blur-[20px] relative z-40"
            style={{
                animationName: 'fadeDown',
                animationDuration: '0.5s',
                animationTimingFunction: 'cubic-bezier(0.25,1,0.5,1)',
                animationDelay: '0.1s',
                animationFillMode: 'both',
            }}
        >
            {/* Left: Page title + breadcrumb */}
            <div className="flex items-center gap-5">
                <span className="text-[17px] font-bold tracking-[-0.02em] text-pearl">
                    {pageTitle}
                </span>
                <div className="flex items-center gap-[6px] text-[12px] text-[#5c5856]">
                    <ChevronRight size={12} />
                    <span>{dateStr}</span>
                </div>
            </div>

            {/* Center: Mini Music Controller (visible when track is loaded and not on music page) */}
            {currentTrack && activeView !== 'music' && (
                <div className="flex items-center gap-3 bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.12)] px-3 py-1 rounded-xl max-w-xs xl:max-w-sm shrink-0 transition-all duration-200">
                    <button
                        onClick={() => setActiveView('music')}
                        className="flex items-center gap-2.5 flex-1 min-w-0 hover:text-emerald-400 transition-colors text-left"
                        title="Open Music Vault"
                    >
                        <div className="relative flex items-center justify-center shrink-0">
                            {currentTrack.coverUrl ? (
                                <img
                                    src={currentTrack.coverUrl}
                                    alt=""
                                    className={cn("w-6 h-6 rounded object-cover border border-white/10 shadow-sm", isPlaying && "animate-spin [animation-duration:8s]")}
                                />
                            ) : (
                                <div className="w-6 h-6 rounded bg-black/40 border border-glass-border flex items-center justify-center text-ash">
                                    <Music size={11} className={cn(isPlaying && "animate-pulse")} />
                                </div>
                            )}
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] font-bold text-pearl truncate leading-tight w-24 lg:w-32">
                                {currentTrack.title}
                            </p>
                            <p className="text-[9px] text-[#5c5856] truncate mt-0.5 w-24 lg:w-32">
                                {currentTrack.artist || 'Unknown Artist'}
                            </p>
                        </div>
                    </button>

                    <div className="flex items-center gap-1.5 border-l border-glass-border pl-2.5 shrink-0">
                        <button
                            onClick={prevTrack}
                            className="p-1 hover:text-emerald-400 transition text-ash hover:scale-105"
                            title="Previous Track"
                        >
                            <SkipBack size={12} />
                        </button>
                        <button
                            onClick={playPause}
                            className="p-1 hover:text-emerald-400 transition text-ash hover:scale-105"
                            title={isPlaying ? "Pause" : "Play"}
                        >
                            {isPlaying ? <Pause size={12} className="fill-current" /> : <Play size={12} className="fill-current translate-x-[0.5px]" />}
                        </button>
                        <button
                            onClick={nextTrack}
                            className="p-1 hover:text-emerald-400 transition text-ash hover:scale-105"
                            title="Next Track"
                        >
                            <SkipForward size={12} />
                        </button>
                        <button
                            onClick={() => setIsMuted(!isMuted)}
                            className="p-1 hover:text-emerald-400 transition text-ash hover:scale-105"
                            title={isMuted ? "Unmute" : "Mute"}
                        >
                            {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                        </button>
                        <button
                            onClick={stopTrack}
                            className="p-1 hover:text-red-400 transition text-ash hover:scale-105"
                            title="Stop & Clear"
                        >
                            <Square size={10} className="fill-current" />
                        </button>
                    </div>
                </div>
            )}

            {/* Right: Search + Actions */}
            <div className="flex items-center gap-2">
                {/* Search pill */}
                <button
                    onClick={openCommandPalette}
                    className="flex items-center gap-2 px-3 py-[6px] rounded-lg bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)] text-[#5c5856] text-[12px] cursor-pointer transition-all duration-150 hover:bg-[rgba(255,255,255,0.055)] hover:border-[rgba(255,255,255,0.14)] hover:text-ash"
                >
                    <Search size={13} />
                    <span className="hidden sm:inline">Search or jump to…</span>
                    <kbd className="bg-abyss border border-[rgba(255,255,255,0.07)] rounded px-[5px] py-[1px] text-[10px] text-[#5c5856] hidden sm:inline">
                        ⌘K
                    </kbd>
                </button>

                {/* Accent action button */}
                <button 
                    onClick={openCapture}
                    title="Quick Capture (Ctrl+Space)"
                    className="w-[34px] h-[34px] rounded-lg bg-[rgba(220,47,2,0.12)] border border-[rgba(220,47,2,0.25)] text-amber flex items-center justify-center cursor-pointer transition-all duration-150 hover:bg-[rgba(220,47,2,0.2)] hover:shadow-[0_0_14px_rgba(220,47,2,0.35)]"
                >
                    <Plus size={15} />
                </button>

                {/* Icon buttons */}
                <div className="relative flex items-center" ref={notifRef}>
                    <button
                        onClick={() => setNotifOpen(!notifOpen)}
                        className={cn(
                            "w-[34px] h-[34px] rounded-lg border text-ash flex items-center justify-center cursor-pointer transition-all duration-150 relative focus:outline-none",
                            notifOpen
                                ? "bg-crimson/10 border-crimson text-pearl shadow-[0_0_10px_rgba(99,102,241,0.25)]"
                                : "bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.07)] hover:bg-[rgba(255,255,255,0.055)] hover:border-[rgba(255,255,255,0.14)] hover:text-pearl"
                        )}
                    >
                        <Bell size={15} />
                        {notifications.length > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-crimson animate-pulse" />
                        )}
                    </button>

                    {/* Popover drawer */}
                    {notifOpen && (
                        <div className="absolute right-0 top-11 w-80 bg-obsidian border border-glass-border rounded-xl shadow-2xl z-[100] p-4 flex flex-col gap-3 text-left animate-fade-in backdrop-blur-md">
                            <div className="flex items-center justify-between border-b border-glass-border/40 pb-2">
                                <span className="text-xs font-bold text-pearl uppercase tracking-wider flex items-center gap-1.5">
                                    <BellRing size={13} className="text-crimson" />
                                    Alert Center
                                </span>
                                <span className="text-[10px] bg-crimson/15 text-crimson border border-crimson/30 px-1.5 py-0.5 rounded font-mono font-bold">
                                    {notifications.length} Pending
                                </span>
                            </div>

                            {/* Notifications Scroll list */}
                            <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
                                {notifications.length === 0 ? (
                                    <div className="text-center py-8 flex flex-col items-center justify-center gap-2">
                                        <Sparkles size={24} className="text-ash/40" />
                                        <p className="text-xs text-ash/60">No pending alerts. All clear!</p>
                                    </div>
                                ) : (
                                    notifications.map((item) => {
                                        let icon = <CheckSquare size={13} className="text-emerald-400" />;
                                        if (item.type === 'revision') icon = <Brain size={13} className="text-flame" />;
                                        if (item.type === 'exam') icon = <Calendar size={13} className="text-crimson" />;
                                        if (item.type === 'manga') icon = <BookOpen size={13} className="text-amber" />;
                                        if (item.type === 'anime') icon = <Tv size={13} className="text-purple-400" />;

                                        return (
                                            <div key={item.id} className="p-2 rounded bg-white/5 border border-glass-border flex gap-2.5 items-start">
                                                <div className="mt-0.5 shrink-0">{icon}</div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-[11px] font-bold text-pearl leading-snug">{item.title}</p>
                                                    <p className="text-[10px] text-ash/85 leading-normal mt-0.5 truncate">{item.description}</p>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* System Settings & test */}
                            <div className="border-t border-glass-border/40 pt-2.5 flex items-center justify-between gap-2 mt-1">
                                <button
                                    onClick={triggerSystemTest}
                                    className="flex-1 py-1.5 rounded-lg bg-crimson hover:bg-fire text-white text-[11px] font-bold shadow-[0_0_10px_rgba(220,47,2,0.2)] transition-all cursor-pointer text-center focus:outline-none"
                                >
                                    Test System Notif
                                </button>
                                <button
                                    onClick={() => {
                                        setNotifOpen(false);
                                        useAppStore.getState().setActiveView('settings');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-glass-border hover:bg-white/5 text-ash hover:text-pearl text-[11px] font-semibold transition-all cursor-pointer text-center focus:outline-none"
                                >
                                    Settings
                                </button>
                            </div>
                        </div>
                    )}
                </div>
                <button 
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
                    className="w-[34px] h-[34px] rounded-lg bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)] text-ash flex items-center justify-center cursor-pointer transition-all duration-150 hover:bg-[rgba(255,255,255,0.055)] hover:border-[rgba(255,255,255,0.14)] hover:text-pearl"
                >
                    {theme === 'light' ? <Sun size={15} className="text-amber-500" /> : <Moon size={15} />}
                </button>
            </div>
        </header>
    );
}
