import {
    GraduationCap,
    CalendarDays,
    FolderDot,
    Settings,
    LayoutDashboard,
    Inbox,
    BookMarked,
    BookOpen,
    CheckSquare,
    User,
    Sparkles,
    Music,
    Tv,
    Clapperboard,
    BookText,
    Network,
    PenTool,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../stores';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';

export function Sidebar() {
    const {
        sidebarCollapsed,
        toggleSidebar,
        activeView,
        setActiveView,
        captureItems,
        fetchCaptureItems,
        userName,
        profilePicture,
        todayCount,
        visibleSpaces,
    } = useAppStore();

    const [hasMangaDropToday, setHasMangaDropToday] = useState(false);
    const [hasAnimeDropToday, setHasAnimeDropToday] = useState(false);

    useEffect(() => {
        fetchCaptureItems();
    }, [fetchCaptureItems]);

    // Check Manga & Anime drops scheduled for today
    useEffect(() => {
        const checkDrops = async () => {
            try {
                const todayWeekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date()); // e.g. "Monday"
                
                const mangaList = await invoke<any[]>('get_manga_list');
                const anyMangaToday = mangaList.some(m => m.status === 'READING' && m.dropDay === todayWeekday);
                setHasMangaDropToday(anyMangaToday);

                const animeList = await invoke<any[]>('get_anime_list');
                const anyAnimeToday = animeList.some(a => a.status === 'WATCHING' && a.dropDay === todayWeekday);
                setHasAnimeDropToday(anyAnimeToday);
            } catch (err) {
                console.error('Failed to check manga/anime drops for sidebar:', err);
            }
        };

        checkDrops();
        const interval = setInterval(checkDrops, 60_000 * 30); // check every 30 minutes
        return () => clearInterval(interval);
    }, [activeView]);

    const controlCenterItems = [
        { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard', permanent: true },
        { id: 'daily-notes', icon: BookText, label: 'Daily Notes', permanent: true },
        { id: 'graph', icon: Network, label: 'Knowledge Graph', permanent: true },
        { id: 'calendar', icon: CalendarDays, label: 'Calendar', permanent: true },
        { id: 'inbox', icon: Inbox, label: 'Inbox', permanent: false },
        { id: 'ai-assistant', icon: Sparkles, label: 'Cothon AI', permanent: true },
    ];

    const productivityItems = [
        { id: 'todos', icon: CheckSquare, label: 'Tasks', permanent: true },
        { id: 'projects', icon: FolderDot, label: 'Projects', permanent: false },
        { id: 'canvas', icon: PenTool, label: 'Canvas', permanent: false },
        { id: 'academic', icon: GraduationCap, label: 'Academic Space', permanent: false },
    ];

    const mediaVaultsItems = [
        { id: 'music', icon: Music, label: 'Music Vault', permanent: false },
        { id: 'books', icon: BookOpen, label: 'Book Vault', permanent: false },
        { id: 'manga', icon: BookMarked, label: 'Manga Vault', permanent: false },
        { id: 'anime', icon: Tv, label: 'Anime Vault', permanent: false },
        { id: 'series', icon: Clapperboard, label: 'Series Vault', permanent: false },
    ];

    const filterVisible = (items: typeof controlCenterItems) => {
        return items.filter(item => item.permanent || visibleSpaces[item.id]);
    };

    const visibleControlCenter = filterVisible(controlCenterItems);
    const visibleProductivity = filterVisible(productivityItems);
    const visibleMediaVaults = filterVisible(mediaVaultsItems);

    const renderNavItem = (item: typeof controlCenterItems[0]) => {
        const isActive = activeView === item.id;
        const untriagedCount = item.id === 'inbox' ? captureItems.length : 0;
        const showPurpleDot = (item.id === 'manga' && hasMangaDropToday) || (item.id === 'anime' && hasAnimeDropToday);

        return (
            <motion.button
                key={item.id}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.1 }}
                onClick={() => setActiveView(item.id)}
                className={cn(
                    'relative flex items-center gap-[10px] w-full px-[10px] py-[9px] rounded-lg text-[13px] font-medium cursor-pointer transition-colors duration-150',
                    'border border-transparent overflow-visible',
                    isActive
                        ? 'bg-crimson/10 text-pearl border-crimson/20'
                        : 'text-ash hover:bg-white/5 hover:text-pearl hover:border-glass-border'
                )}
                title={sidebarCollapsed ? item.label : undefined}
            >
                {/* Active bar */}
                {isActive && (
                    <motion.div
                        layoutId="activeNavIndicator"
                        className="absolute left-0 top-[20%] bottom-[20%] w-[2px] rounded-full"
                        style={{
                            background: "var(--color-crimson)",
                            boxShadow: "0 0 8px var(--color-crimson)"
                        }}
                        transition={{ duration: 0.2, ease: [0.25, 1, 0.5, 1] }}
                    />
                )}

                <item.icon size={15} className="shrink-0 relative z-10" />

                {!sidebarCollapsed && (
                    <span className="flex-1 text-left whitespace-nowrap relative z-10">{item.label}</span>
                )}

                {/* Inbox Badge */}
                {untriagedCount > 0 && !sidebarCollapsed && (
                    <span className="ml-auto text-[10px] font-bold bg-crimson text-white px-[6px] py-[1px] rounded-full shadow-[0_0_8px_rgba(99,102,241,0.35)] relative z-10">
                        {untriagedCount}
                    </span>
                )}
                {untriagedCount > 0 && sidebarCollapsed && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-crimson rounded-full shadow-[0_0_8px_rgba(99,102,241,0.35)] z-20" />
                )}

                {/* Todo today badge */}
                {item.id === 'todos' && todayCount() > 0 && !sidebarCollapsed && (
                    <span className="ml-auto text-[10px] font-bold bg-[rgba(255,255,255,0.05)] text-c-muted px-[6px] py-[1px] rounded shadow-sm border border-[rgba(255,255,255,0.05)] relative z-10">
                        {todayCount()}
                    </span>
                )}
                {item.id === 'todos' && todayCount() > 0 && sidebarCollapsed && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber rounded-full shadow-[0_0_8px_rgba(245,158,11,0.35)] z-20" />
                )}

                {/* Purple drop dot */}
                {showPurpleDot && !sidebarCollapsed && (
                    <span className="ml-auto flex h-2 w-2 relative shrink-0 z-10">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-500 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-600 shadow-[0_0_8px_rgba(168,85,247,0.8)]"></span>
                    </span>
                )}
                {showPurpleDot && sidebarCollapsed && (
                    <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5 z-20">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-500 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-purple-600 shadow-[0_0_8px_rgba(168,85,247,0.8)]"></span>
                    </span>
                )}
            </motion.button>
        );
    };

    return (
        <motion.aside
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.25, 1, 0.5, 1] }}
            className={cn(
                'h-full flex flex-col border-r border-glass-border transition-all duration-300',
                'bg-obsidian/95 backdrop-blur-[20px]',
                sidebarCollapsed ? 'w-[72px]' : 'w-[220px]',
            )}
        >
            {/* Logo */}
            <button
                onClick={toggleSidebar}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={cn(
                    'flex items-center gap-[10px] px-4 py-7 cursor-pointer',
                    'hover:opacity-80 transition-opacity',
                    sidebarCollapsed ? 'justify-center' : ''
                )}
            >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
                        <defs>
                            <linearGradient id="fireGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#6366f1"></stop>
                                <stop offset="100%" stopColor="#a5b4fc"></stop>
                            </linearGradient>
                            <linearGradient id="fireGradDim" x1="0%" y1="100%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="rgba(99, 102, 241, 0.2)"></stop>
                                <stop offset="100%" stopColor="rgba(165, 180, 252, 0.2)"></stop>
                            </linearGradient>
                            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                                <feGaussianBlur stdDeviation="20" result="blur"></feGaussianBlur>
                                <feComposite in="SourceGraphic" in2="blur" operator="over"></feComposite>
                            </filter>
                        </defs>
                        <rect width="512" height="512" fill="#09090b" rx="112"></rect>
                        <g>
                            <circle cx="256" cy="256" r="180" fill="none" stroke="url(#fireGradDim)" strokeWidth="3" strokeDasharray="12 24"></circle>
                            <circle cx="256" cy="256" r="160" fill="none" stroke="url(#fireGradDim)" strokeWidth="1" opacity="0.6"></circle>
                            <circle cx="256" cy="256" r="120" fill="none" stroke="url(#fireGrad)" strokeWidth="44" strokeLinecap="round" strokeDasharray="580 800" transform="rotate(42 256 256)" filter="url(#glow)"></circle>
                            <rect x="222" y="222" width="68" height="68" fill="url(#fireGrad)" transform="rotate(45 256 256)" rx="8"></rect>
                            <circle cx="256" cy="256" r="14" fill="#09090b"></circle>
                        </g>
                    </svg>
                </div>
                {!sidebarCollapsed && (
                    <div className="text-[20px] font-extrabold tracking-[-0.03em] text-pearl">
                        Co<span className="text-crimson">thon</span>
                    </div>
                )}
            </button>

            {/* Nav Sections - min-h-0 is crucial for flex children with overflow */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 flex flex-col gap-6 scrollbar-none pb-4">
                {/* Control Center */}
                {visibleControlCenter.length > 0 && (
                    <div className="flex flex-col gap-[2px]">
                        {!sidebarCollapsed && (
                            <span className="text-[10px] font-bold tracking-[0.12em] uppercase text-[#5c5856] px-[10px] mb-[6px]">
                                Control Center
                            </span>
                        )}
                        {visibleControlCenter.map(renderNavItem)}
                    </div>
                )}

                {/* Productivity & Focus */}
                {visibleProductivity.length > 0 && (
                    <div className="flex flex-col gap-[2px]">
                        {!sidebarCollapsed && (
                            <span className="text-[10px] font-bold tracking-[0.12em] uppercase text-[#5c5856] px-[10px] mb-[6px]">
                                Productivity & Focus
                            </span>
                        )}
                        {visibleProductivity.map(renderNavItem)}
                    </div>
                )}

                {/* Media Vaults */}
                {visibleMediaVaults.length > 0 && (
                    <div className="flex flex-col gap-[2px]">
                        {!sidebarCollapsed && (
                            <span className="text-[10px] font-bold tracking-[0.12em] uppercase text-[#5c5856] px-[10px] mb-[6px]">
                                Media Vaults
                            </span>
                        )}
                        {visibleMediaVaults.map(renderNavItem)}
                    </div>
                )}
            </div>

            {/* Footer — User Card */}
            <div className={cn("p-4 shrink-0 mt-auto", sidebarCollapsed && "px-2 py-4")}>
                <button
                    onClick={() => setActiveView('settings')}
                    className={cn(
                        'flex items-center gap-[10px] w-full p-[10px] rounded-[10px] cursor-pointer transition-all duration-200',
                        'bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)]',
                        'hover:bg-[rgba(255,255,255,0.055)] hover:border-[rgba(255,255,255,0.14)]',
                        sidebarCollapsed && 'p-1.5 justify-center'
                    )}
                >
                    {/* Profile Picture Placeholder or Initial */}
                    <div className="w-8 h-8 rounded-[8px] overflow-hidden shrink-0 border border-[rgba(255,255,255,0.1)] relative flex items-center justify-center">
                        {profilePicture ? (
                            <img src={profilePicture} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <>
                                <div className="absolute inset-0 bg-gradient-to-br from-abyss to-crimson/30" />
                                <span className="relative z-10 text-pearl font-bold text-xs flex items-center justify-center w-full h-full">
                                    {userName ? userName.charAt(0).toUpperCase() : <User size={14} />}
                                </span>
                            </>
                        )}
                    </div>
                    {!sidebarCollapsed && (
                        <div className="flex-1 min-w-0 text-left pl-1">
                            <div className="text-[12px] font-semibold text-pearl leading-tight truncate">{userName || 'Cothon User'}</div>
                            <div className="text-[10px] text-[#5c5856] mt-[2px] font-medium tracking-[0.02em]">Engineering</div>
                        </div>
                    )}
                    {!sidebarCollapsed && (
                        <Settings size={14} className="text-[#5c5856] shrink-0" />
                    )}
                </button>
            </div>
        </motion.aside>
    );
}
