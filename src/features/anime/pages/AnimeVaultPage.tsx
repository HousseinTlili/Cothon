import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, fadeUp } from '../../../lib/animations';
import { invoke } from '@tauri-apps/api/core';
import { jikanApi, JikanAnime, SearchFilters, AnimeType, POPULAR_GENRES } from '../../../services/jikanApi';
import { Anime, AnimeStatus } from '../anime.types';
import { Search, Plus, Tv, CheckCircle, PauseCircle, XCircle, Star, ChevronLeft, ChevronRight, Filter, PlayCircle, Check, Ban } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { AnimeDetailPage } from './AnimeDetailPage';
import { PageHeader } from '../../../components/ui/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Skeleton } from '../../../components/ui/Skeleton';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<AnimeStatus, { label: string; icon: typeof Tv; color: string }> = {
    WATCHING: { label: 'Watching', icon: Tv, color: 'text-purple-400 border-purple-400' },
    COMPLETED: { label: 'Completed', icon: CheckCircle, color: 'text-emerald-400 border-emerald-400' },
    PAUSED: { label: 'On Hold', icon: PauseCircle, color: 'text-amber border-amber' },
    DROPPED: { label: 'Dropped', icon: XCircle, color: 'text-flame border-flame' },
    PLAN_TO_WATCH: { label: 'Plan to Watch', icon: PlayCircle, color: 'text-gold border-gold' },
};
const STATUSES = Object.keys(STATUS_CONFIG) as AnimeStatus[];

const TYPES: { value: AnimeType; label: string }[] = [
    { value: 'tv', label: 'TV Series' },
    { value: 'movie', label: 'Movie' },
    { value: 'ova', label: 'OVA' },
    { value: 'special', label: 'Special' },
    { value: 'ona', label: 'ONA' },
    { value: 'music', label: 'Music Video' },
];

type View = 'shelf' | 'search';

export function AnimeVaultPage() {
    const [view, setView] = useState<View>('shelf');
    const [library, setLibrary] = useState<Anime[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedAnime, setSelectedAnime] = useState<Anime | null>(null);

    // Search state
    const [query, setQuery] = useState('');
    const [searchResults, setSearchResults] = useState<JikanAnime[]>([]);
    const [searching, setSearching] = useState(false);
    const [hasNextPage, setHasNextPage] = useState(false);
    const [page, setPage] = useState(1);
    const [apiError, setApiError] = useState<string | null>(null);

    // Library filter
    const [statusFilter, setStatusFilter] = useState<AnimeStatus | 'ALL'>('ALL');

    // Discovery filters
    const [typeFilters, setTypeFilters] = useState<Record<string, 'allowed' | 'required' | 'blocked'>>({
        tv: 'allowed',
        movie: 'allowed',
        ova: 'allowed',
        special: 'allowed',
        ona: 'allowed',
        music: 'allowed',
    });
    const [selectedGenres, setSelectedGenres] = useState<number[]>([]);
    const [sfw, setSfw] = useState(true);
    const [minScore, setMinScore] = useState<number>(0);
    const [showGenrePanel, setShowGenrePanel] = useState(false);

    const fetchLibrary = async () => {
        setLoading(true);
        try {
            const data = await invoke<Anime[]>('get_anime_list');
            setLibrary(data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLibrary();
    }, []);

    const filterSearchResults = (data: JikanAnime[]) => {
        const requiredTypes = Object.entries(typeFilters).filter(([_, s]) => s === 'required').map(([t]) => t);
        const blockedTypes = Object.entries(typeFilters).filter(([_, s]) => s === 'blocked').map(([t]) => t);

        return data.filter(item => {
            const itemType = item.type?.toLowerCase() || '';
            if (blockedTypes.includes(itemType)) return false;
            if (requiredTypes.length > 0 && !requiredTypes.includes(itemType)) return false;
            return true;
        });
    };

    const buildFilters = (overridePage?: number): SearchFilters => {
        const requiredTypes = Object.entries(typeFilters).filter(([_, s]) => s === 'required').map(([t]) => t);
        const type = requiredTypes.length === 1 ? requiredTypes[0] as AnimeType : undefined;

        return {
            type,
            genres: selectedGenres.length > 0 ? selectedGenres : undefined,
            sfw,
            minScore: minScore > 0 ? minScore : undefined,
            page: overridePage ?? page,
        };
    };

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        setApiError(null);
        setSearching(true);
        try {
            const res = await jikanApi.searchAnime(query, buildFilters(1));
            const filtered = filterSearchResults(res.data);
            setSearchResults(filtered);
            setHasNextPage(res.pagination.has_next_page);
        } catch (e) {
            console.error(e);
            setApiError('Jikan API is temporarily unavailable. Please try again in a moment.');
        } finally {
            setSearching(false);
        }
    };

    const handlePageChange = async (newPage: number) => {
        setPage(newPage);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setSearching(true);
        try {
            const res = await jikanApi.searchAnime(query, buildFilters(newPage));
            const filtered = filterSearchResults(res.data);
            setSearchResults(filtered);
            setHasNextPage(res.pagination.has_next_page);
        } catch (e) {
            console.error(e);
        } finally {
            setSearching(false);
        }
    };

    const handleLoadTop = async () => {
        setSearching(true);
        setPage(1);
        setApiError(null);
        try {
            const res = await jikanApi.getTopAnime(1);
            const filtered = filterSearchResults(res.data);
            setSearchResults(filtered);
            setHasNextPage(res.pagination.has_next_page);
        } catch (e) {
            console.error(e);
            setApiError('Jikan API is temporarily unavailable. Please try again in a moment.');
        } finally {
            setSearching(false);
        }
    };

    const cleanDropDay = (broadcastDay: string | null): string | null => {
        if (!broadcastDay) return null;
        // Jikan returns "Saturdays", "Sundays", etc. Map to "Saturday", "Sunday".
        const cleaned = broadcastDay.trim();
        if (cleaned.endsWith('s')) {
            return cleaned.substring(0, cleaned.length - 1);
        }
        return cleaned;
    };

    const handleAddToLibrary = async (a: JikanAnime) => {
        try {
            const genres = [
                ...a.genres.map(g => g.name),
                ...(a.themes ?? []).map(t => t.name),
                ...(a.demographics ?? []).map(d => d.name),
            ].join(',');

            const parsedDropDay = a.broadcast ? cleanDropDay(a.broadcast.day) : null;

            const added = await invoke<Anime>('add_anime', {
                input: {
                    malId: a.mal_id,
                    title: a.title,
                    titleJapanese: a.title_japanese,
                    synopsis: a.synopsis,
                    coverUrl: a.images.jpg.large_image_url,
                    status: 'PLAN_TO_WATCH',
                    totalEpisodes: a.episodes,
                    genres,
                    publishStatus: a.status,
                    dropDay: parsedDropDay,
                },
            });
            setLibrary((prev) => [...prev, added]);
            toast.success(`Added ${a.title} to Anime Vault`);
        } catch (e) {
            console.error('add_anime error', e);
            toast.error('Failed to add anime');
        }
    };

    const handleUpdate = (updated: Anime) => {
        setLibrary(prev => prev.map(a => a.id === updated.id ? updated : a));
        if (selectedAnime?.id === updated.id) setSelectedAnime(updated);
    };

    const toggleGenre = (id: number) => {
        setSelectedGenres(prev =>
            prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]
        );
    };

    const handleTypeCycle = (type: string) => {
        setTypeFilters(prev => {
            const current = prev[type] || 'allowed';
            const next = current === 'allowed' ? 'required' : current === 'required' ? 'blocked' : 'allowed';
            return { ...prev, [type]: next };
        });
    };

    const filteredLibrary = statusFilter === 'ALL' ? library : library.filter(a => a.status === statusFilter);
    const malIds = new Set(library.map(a => a.malId));

    // Show detail page
    if (selectedAnime) {
        return (
            <AnimeDetailPage
                anime={selectedAnime}
                onBack={() => {
                    setSelectedAnime(null);
                    fetchLibrary(); // reload to sync progress bars/statuses
                }}
                onUpdate={handleUpdate}
            />
        );
    }

    return (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="flex flex-col gap-5 h-full p-6 overflow-y-auto scrollbar-thin pb-12">
            {/* Header */}
            <motion.div variants={fadeUp}>
                <PageHeader
                    title={
                        <span className="flex items-center gap-3 text-purple-400">
                            <Tv size={32} />Anime Vault
                        </span>
                    }
                    subtitle={`${library.length} titles tracked`}
                    action={
                        <div className="flex bg-abyss rounded-pill p-1 border border-glass-border shadow-lg">
                            {(['shelf', 'search'] as View[]).map((v) => (
                                <button key={v} onClick={() => setView(v)}
                                    className={cn('px-4 py-1.5 rounded-pill text-sm font-bold transition-colors interactive cursor-pointer',
                                        view === v ? 'bg-purple-500 text-pearl shadow-[0_0_12px_rgba(168,85,247,0.25)]' : 'text-ash hover:text-pearl')}>
                                    {v === 'shelf' ? `My Shelf (${library.length})` : 'Discover'}
                                </button>
                            ))}
                        </div>
                    }
                />
            </motion.div>

            {/* ── SHELF VIEW ── */}
            {view === 'shelf' && (
                <motion.div variants={fadeUp} className="space-y-4">
                    <div className="flex gap-2 flex-wrap text-left">
                        <button onClick={() => setStatusFilter('ALL')}
                            className={cn('px-3 py-1 rounded-pill text-xs font-medium border transition-colors cursor-pointer',
                                statusFilter === 'ALL' ? 'bg-purple-500 text-pearl border-purple-500' : 'border-glass-border text-ash hover:text-pearl')}
                        >
                            All
                        </button>
                        {STATUSES.map((s) => {
                            const cfg = STATUS_CONFIG[s];
                            return (
                                <button key={s} onClick={() => setStatusFilter(s)}
                                    className={cn('px-3 py-1 rounded-pill text-xs font-medium border transition-colors cursor-pointer',
                                        statusFilter === s ? `${cfg.color} bg-purple-500/10` : 'border-glass-border text-ash hover:text-pearl')}
                                >
                                    {cfg.label} ({library.filter(a => a.status === s).length})
                                </button>
                            );
                        })}
                    </div>

                    {loading && (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                            {[1, 2, 3, 4, 5, 6].map(i => (
                                <Skeleton key={i} className="aspect-[2/3] rounded-xl w-full animate-pulse" />
                            ))}
                        </div>
                    )}

                    {filteredLibrary.length === 0 && !loading && (
                        <EmptyState
                            icon={<Tv />}
                            title="Your Anime shelf is empty"
                            subtitle="Switch to Discover to find and add anime series."
                        />
                    )}

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                        {filteredLibrary.map((a) => {
                            const cfg = STATUS_CONFIG[a.status as AnimeStatus] ?? STATUS_CONFIG.PLAN_TO_WATCH;
                            const StatusIcon = cfg.icon;
                            return (
                                <div
                                    key={a.id}
                                    onClick={() => setSelectedAnime(a)}
                                    className="group relative rounded-xl overflow-hidden bg-abyss border border-glass-border hover:border-purple-500/50 transition-all cursor-pointer hover:scale-[1.02] hover:shadow-xl flex flex-col justify-between"
                                >
                                    <div className="aspect-[2/3] bg-midnight relative overflow-hidden flex-1">
                                        {a.coverUrl ? (
                                            <img src={a.coverUrl} alt={a.title} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-ash/30">
                                                <Tv size={40} />
                                            </div>
                                        )}
                                        {/* Hover overlay */}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                                            <span className="text-xs text-pearl font-medium">View Details →</span>
                                        </div>
                                        {/* Rating badge */}
                                        {a.rating && (
                                            <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm flex items-center gap-0.5 px-1.5 py-0.5 rounded-md">
                                                <Star size={10} className="fill-amber text-amber" />
                                                <span className="text-xs text-amber font-bold">{a.rating}</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="p-3 text-left">
                                        <h4 className="text-xs font-semibold text-pearl line-clamp-2 leading-tight group-hover:text-purple-300 transition-colors" title={a.title}>{a.title}</h4>
                                        <div className={cn('flex items-center gap-1.5 mt-2', cfg.color)}>
                                            <StatusIcon size={11} />
                                            <span className="text-[10px] font-bold uppercase tracking-wider">{cfg.label}</span>
                                        </div>
                                        {/* Episode progress bar */}
                                        {a.totalEpisodes && (
                                            <div className="mt-2.5 space-y-1">
                                                <div className="h-1 bg-midnight rounded-full overflow-hidden">
                                                    <div className="h-full bg-purple-400 rounded-full"
                                                        style={{ width: `${Math.min((a.currentEpisode / a.totalEpisodes) * 100, 100)}%` }} />
                                                </div>
                                                <div className="flex justify-between text-[9px] text-ash/60 font-bold">
                                                    <span>Ep. {a.currentEpisode} / {a.totalEpisodes}</span>
                                                </div>
                                            </div>
                                        )}
                                        {!a.totalEpisodes && (
                                            <div className="mt-2 text-[9px] text-ash/60 font-bold">
                                                <span>Ep. {a.currentEpisode} / ??</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </motion.div>
            )}

            {/* ── DISCOVER VIEW ── */}
            {view === 'search' && (
                <motion.div variants={fadeUp} className="space-y-5">
                    {/* Search form */}
                    <form onSubmit={handleSearch} className="flex gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ash" size={18} />
                            <input value={query} onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search anime series, movies, OVAs..."
                                className="input-cothon pl-10 w-full" />
                        </div>
                        <button type="submit" className="px-5 bg-purple-500 hover:bg-purple-600 text-pearl font-bold text-sm rounded-xl transition-colors interactive cursor-pointer shadow-[0_0_10px_rgba(168,85,247,0.15)]">
                            Search
                        </button>
                        <button type="button" onClick={handleLoadTop} className="px-4 border border-glass-border hover:bg-white/5 text-ash hover:text-pearl font-semibold text-sm rounded-xl transition-colors interactive cursor-pointer">
                            Popular
                        </button>
                    </form>

                    {/* Filter Bar */}
                    <div className="glass-surface border border-glass-border p-4 rounded-xl space-y-4 text-left">
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-1.5">
                                <Filter size={14} className="text-ash" />
                                <span className="text-xs font-bold text-ash uppercase tracking-wider">Discovery Filters</span>
                            </div>
                            {/* SFW toggle */}
                            <label className="flex items-center gap-2 text-xs font-semibold text-ash cursor-pointer select-none">
                                <input type="checkbox" checked={sfw} onChange={(e) => setSfw(e.target.checked)}
                                    className="rounded border-glass-border bg-abyss text-purple-500 focus:ring-purple-500/30 w-3.5 h-3.5" />
                                Safe Search (SFW)
                            </label>
                        </div>

                        {/* Type pills (3-State Selector) */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <p className="text-xs text-ash/50">Type Filter <span className="text-[10px] text-ash/40 font-mono">(Click to cycle: Allow → Require → Exclude)</span></p>
                                <button 
                                    type="button"
                                    onClick={() => setTypeFilters({
                                        tv: 'allowed',
                                        movie: 'allowed',
                                        ova: 'allowed',
                                        special: 'allowed',
                                        ona: 'allowed',
                                        music: 'allowed',
                                    })}
                                    className="text-[10px] text-purple-400 hover:underline cursor-pointer"
                                >
                                    Reset Types
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {TYPES.map(t => {
                                    const state = typeFilters[t.value] || 'allowed';
                                    return (
                                        <button
                                            key={t.value}
                                            type="button"
                                            onClick={() => handleTypeCycle(t.value)}
                                            className={cn(
                                                'px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-150 flex items-center gap-1 cursor-pointer',
                                                state === 'allowed' && 'border-glass-border text-ash hover:text-pearl hover:border-ash',
                                                state === 'required' && 'bg-purple-500/10 border-purple-500/40 text-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.15)]',
                                                state === 'blocked' && 'bg-flame/10 border-flame/40 text-flame line-through opacity-85 shadow-[0_0_8px_rgba(239,68,68,0.15)]'
                                            )}
                                        >
                                            {state === 'required' && <Check size={11} />}
                                            {state === 'blocked' && <Ban size={11} />}
                                            {t.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Minimum Score Slider & Genre Dropdown trigger */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <p className="text-xs text-ash/50">Minimum Rating Score</p>
                                    <span className="text-xs text-purple-400 font-mono font-bold">{minScore > 0 ? `${minScore.toFixed(1)} / 10` : 'Any rating'}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <input 
                                        type="range" 
                                        min="0" 
                                        max="10" 
                                        step="0.5" 
                                        value={minScore} 
                                        onChange={(e) => setMinScore(parseFloat(e.target.value))}
                                        className="flex-1 accent-purple-500 h-1 bg-midnight rounded-lg appearance-none cursor-pointer"
                                    />
                                    {minScore > 0 && (
                                        <button 
                                            type="button" 
                                            onClick={() => setMinScore(0)}
                                            className="text-[10px] text-ash hover:text-pearl cursor-pointer"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-end">
                                <button onClick={() => setShowGenrePanel(!showGenrePanel)}
                                    className={cn('w-full py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer transition',
                                        selectedGenres.length > 0 ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' : 'border-glass-border text-ash hover:text-pearl hover:bg-white/5')}>
                                    Genres Filter {selectedGenres.length > 0 && `(${selectedGenres.length} selected)`}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Genre selection panel */}
                    {showGenrePanel && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                            className="glass-surface border border-glass-border p-4 rounded-xl flex flex-wrap gap-1.5 justify-start">
                            {POPULAR_GENRES.map((g) => {
                                const selected = selectedGenres.includes(g.id);
                                return (
                                    <button key={g.id} type="button" onClick={() => toggleGenre(g.id)}
                                        className={cn('px-2.5 py-1 text-xs rounded-lg border transition-all cursor-pointer',
                                            selected ? 'bg-purple-500 border-purple-500 text-pearl font-semibold' : 'border-glass-border bg-white/5 text-ash hover:text-pearl hover:bg-white/10')}>
                                        {g.name}
                                    </button>
                                );
                            })}
                        </motion.div>
                    )}

                    {/* API error alert */}
                    {apiError && (
                        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-semibold text-center leading-normal">
                            {apiError}
                        </div>
                    )}

                    {/* Searching spinner */}
                    {searching && (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                            {[1, 2, 3, 4, 5, 6].map(i => (
                                <Skeleton key={i} className="aspect-[2/3] rounded-xl w-full animate-pulse" />
                            ))}
                        </div>
                    )}

                    {/* Search results catalog */}
                    {!searching && searchResults.length > 0 && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                                {searchResults.map((a) => {
                                    const inLibrary = malIds.has(a.mal_id);
                                    return (
                                        <div key={a.mal_id}
                                            className="group relative rounded-xl overflow-hidden bg-abyss border border-glass-border hover:border-purple-500/50 transition-all flex flex-col justify-between">
                                            <div className="aspect-[2/3] bg-midnight relative overflow-hidden flex-1">
                                                <img src={a.images.jpg.image_url} alt={a.title} className="w-full h-full object-cover" loading="lazy" />
                                                {a.score && (
                                                    <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm flex items-center gap-0.5 px-1.5 py-0.5 rounded-md">
                                                        <Star size={10} className="fill-amber text-amber" />
                                                        <span className="text-xs text-amber font-bold">{a.score}</span>
                                                    </div>
                                                )}
                                                {/* Add button overlay */}
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-3">
                                                    {inLibrary ? (
                                                        <span className="px-3 py-1.5 bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs font-bold rounded-lg shadow-sm">
                                                            In Library
                                                        </span>
                                                    ) : (
                                                        <button onClick={() => handleAddToLibrary(a)}
                                                            className="flex items-center gap-1 px-4 py-2 bg-purple-500 hover:bg-purple-600 text-pearl text-xs font-bold rounded-lg shadow-md hover:scale-105 transition cursor-pointer">
                                                            <Plus size={13} /> Add to Vault
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="p-3 text-left">
                                                <h4 className="text-xs font-semibold text-pearl line-clamp-2 leading-tight" title={a.title}>{a.title}</h4>
                                                <div className="flex justify-between items-center mt-2.5 text-[10px] text-ash/60 font-bold uppercase tracking-wider">
                                                    <span>{a.type || 'TV'}</span>
                                                    <span>{a.episodes ? `${a.episodes} Eps` : 'Ongoing'}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Pagination controls */}
                            <div className="flex items-center justify-center gap-4 border-t border-glass-border/40 pt-4">
                                <button disabled={page === 1} onClick={() => handlePageChange(page - 1)}
                                    className="p-2 border border-glass-border rounded-lg text-ash hover:text-pearl hover:bg-white/5 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer transition">
                                    <ChevronLeft size={16} />
                                </button>
                                <span className="text-xs text-ash font-bold">Page {page}</span>
                                <button disabled={!hasNextPage} onClick={() => handlePageChange(page + 1)}
                                    className="p-2 border border-glass-border rounded-lg text-ash hover:text-pearl hover:bg-white/5 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer transition">
                                    <ChevronRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Empty search */}
                    {!searching && searchResults.length === 0 && (
                        <div className="text-center py-20 text-ash">
                            <Tv size={48} className="mx-auto text-ash/30 animate-pulse mb-3" />
                            <h3 className="text-sm font-semibold text-pearl">Search Anime Vault</h3>
                            <p className="text-xs text-ash/70 max-w-sm mx-auto leading-normal mt-1">
                                Search for anime series via MyAnimeList index, or browse top trending anime series using the filters.
                            </p>
                        </div>
                    )}
                </motion.div>
            )}
        </motion.div>
    );
}
