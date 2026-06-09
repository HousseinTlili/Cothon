import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, fadeUp } from '../../../lib/animations';
import { invoke } from '@tauri-apps/api/core';
import { tvmazeApi, TVmazeShow } from '../../../services/tvmazeApi';
import { Series, SeriesStatus } from '../series.types';
import { Search, Plus, Clapperboard, CheckCircle, PauseCircle, XCircle, Star, PlayCircle, Film } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SeriesDetailPage } from './SeriesDetailPage';
import { PageHeader } from '../../../components/ui/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Skeleton } from '../../../components/ui/Skeleton';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<SeriesStatus, { label: string; icon: typeof Clapperboard; color: string }> = {
    WATCHING: { label: 'Watching', icon: Clapperboard, color: 'text-indigo-400 border-indigo-400' },
    COMPLETED: { label: 'Completed', icon: CheckCircle, color: 'text-emerald-400 border-emerald-400' },
    PAUSED: { label: 'On Hold', icon: PauseCircle, color: 'text-amber border-amber' },
    DROPPED: { label: 'Dropped', icon: XCircle, color: 'text-flame border-flame' },
    PLAN_TO_WATCH: { label: 'Plan to Watch', icon: PlayCircle, color: 'text-gold border-gold' },
};
const STATUSES = Object.keys(STATUS_CONFIG) as SeriesStatus[];

type View = 'shelf' | 'search';

export function SeriesVaultPage() {
    const [view, setView] = useState<View>('shelf');
    const [library, setLibrary] = useState<Series[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedSeries, setSelectedSeries] = useState<Series | null>(null);

    // Search state
    const [query, setQuery] = useState('');
    const [searchResults, setSearchResults] = useState<TVmazeShow[]>([]);
    const [searching, setSearching] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);

    // Library filter
    const [statusFilter, setStatusFilter] = useState<SeriesStatus | 'ALL'>('ALL');

    const fetchLibrary = async () => {
        setLoading(true);
        try {
            const data = await invoke<Series[]>('get_series_list');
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

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        setApiError(null);
        setSearching(true);
        try {
            const res = await tvmazeApi.searchSeries(query);
            setSearchResults(res.map(item => item.show));
        } catch (e) {
            console.error(e);
            setApiError('TVmaze API is temporarily unavailable. Please try again in a moment.');
        } finally {
            setSearching(false);
        }
    };

    const handleLoadTop = async () => {
        setSearching(true);
        setApiError(null);
        try {
            const res = await tvmazeApi.getTopSeries(0);
            setSearchResults(res);
        } catch (e) {
            console.error(e);
            setApiError('TVmaze API is temporarily unavailable. Please try again in a moment.');
        } finally {
            setSearching(false);
        }
    };

    const handleAddToLibrary = async (show: TVmazeShow) => {
        try {
            const genres = show.genres.join(',');
            const network = show.network ? show.network.name : (show.webChannel ? show.webChannel.name : null);

            const added = await invoke<Series>('add_series', {
                input: {
                    tvmazeId: show.id,
                    title: show.name,
                    synopsis: show.summary,
                    coverUrl: show.image ? show.image.medium : null,
                    status: 'PLAN_TO_WATCH',
                    totalEpisodes: null, // TVmaze has complex season lists, set null and track manually
                    genres,
                    network,
                },
            });
            setLibrary((prev) => [...prev, added]);
            toast.success(`Added ${show.name} to Series Vault`);
        } catch (e) {
            console.error('add_series error', e);
            toast.error('Failed to add series');
        }
    };

    const handleUpdate = (updated: Series) => {
        setLibrary(prev => prev.map(s => s.id === updated.id ? updated : s));
        if (selectedSeries?.id === updated.id) setSelectedSeries(updated);
    };

    const filteredLibrary = statusFilter === 'ALL' ? library : library.filter(s => s.status === statusFilter);
    const tvmazeIds = new Set(library.map(s => s.tvmazeId));

    // Show detail page
    if (selectedSeries) {
        return (
            <SeriesDetailPage
                series={selectedSeries}
                onBack={() => {
                    setSelectedSeries(null);
                    fetchLibrary(); // reload to sync progress/statuses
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
                        <span className="flex items-center gap-3 text-indigo-400">
                            <Clapperboard size={32} />Series Vault
                        </span>
                    }
                    subtitle={`${library.length} TV / Web shows tracked`}
                    action={
                        <div className="flex bg-abyss rounded-pill p-1 border border-glass-border shadow-lg">
                            {(['shelf', 'search'] as View[]).map((v) => (
                                <button key={v} onClick={() => setView(v)}
                                    className={cn('px-4 py-1.5 rounded-pill text-sm font-bold transition-colors interactive cursor-pointer',
                                        view === v ? 'bg-indigo-500 text-pearl shadow-[0_0_12px_rgba(99,102,241,0.25)]' : 'text-ash hover:text-pearl')}>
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
                                statusFilter === 'ALL' ? 'bg-indigo-500 text-pearl border-indigo-500' : 'border-glass-border text-ash hover:text-pearl')}
                        >
                            All
                        </button>
                        {STATUSES.map((s) => {
                            const cfg = STATUS_CONFIG[s];
                            return (
                                <button key={s} onClick={() => setStatusFilter(s)}
                                    className={cn('px-3 py-1 rounded-pill text-xs font-medium border transition-colors cursor-pointer',
                                        statusFilter === s ? `${cfg.color} bg-indigo-500/10` : 'border-glass-border text-ash hover:text-pearl')}
                                >
                                    {cfg.label} ({library.filter(item => item.status === s).length})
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
                            icon={<Film />}
                            title="Your Series shelf is empty"
                            subtitle="Switch to Discover to find and add TV shows."
                        />
                    )}

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                        {filteredLibrary.map((s) => {
                            const cfg = STATUS_CONFIG[s.status as SeriesStatus] ?? STATUS_CONFIG.PLAN_TO_WATCH;
                            const StatusIcon = cfg.icon;
                            return (
                                <div
                                    key={s.id}
                                    onClick={() => setSelectedSeries(s)}
                                    className="group relative rounded-xl overflow-hidden bg-abyss border border-glass-border hover:border-indigo-500/50 transition-all cursor-pointer hover:scale-[1.02] hover:shadow-xl flex flex-col justify-between"
                                >
                                    <div className="aspect-[2/3] bg-midnight relative overflow-hidden flex-1">
                                        {s.coverUrl ? (
                                            <img src={s.coverUrl} alt={s.title} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-ash/30">
                                                <Clapperboard size={40} />
                                            </div>
                                        )}
                                        {/* Hover overlay */}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                                            <span className="text-xs text-pearl font-medium">View Details →</span>
                                        </div>
                                        {/* Rating badge */}
                                        {s.rating && (
                                            <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm flex items-center gap-0.5 px-1.5 py-0.5 rounded-md">
                                                <Star size={10} className="fill-amber text-amber" />
                                                <span className="text-xs text-amber font-bold">{s.rating}</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="p-3 text-left">
                                        <h4 className="text-xs font-semibold text-pearl line-clamp-2 leading-tight group-hover:text-indigo-300 transition-colors" title={s.title}>{s.title}</h4>
                                        <div className={cn('flex items-center gap-1.5 mt-2', cfg.color)}>
                                            <StatusIcon size={11} />
                                            <span className="text-[10px] font-bold uppercase tracking-wider">{cfg.label}</span>
                                        </div>
                                        <div className="mt-2.5 text-[10px] text-ash/60 font-bold">
                                            <span>Season {s.currentSeason}, Ep. {s.currentEpisode}</span>
                                        </div>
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
                                placeholder="Search Western TV shows, web series, platform originals..."
                                className="input-cothon pl-10 w-full" />
                        </div>
                        <button type="submit" className="px-5 bg-indigo-500 hover:bg-indigo-600 text-pearl font-bold text-sm rounded-xl transition-colors interactive cursor-pointer shadow-[0_0_10px_rgba(99,102,241,0.15)]">
                            Search
                        </button>
                        <button type="button" onClick={handleLoadTop} className="px-4 border border-glass-border hover:bg-white/5 text-ash hover:text-pearl font-semibold text-sm rounded-xl transition-colors interactive cursor-pointer">
                            Popular
                        </button>
                    </form>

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
                                {searchResults.map((s) => {
                                    const inLibrary = tvmazeIds.has(s.id);
                                    return (
                                        <div key={s.id}
                                            className="group relative rounded-xl overflow-hidden bg-abyss border border-glass-border hover:border-indigo-500/50 transition-all flex flex-col justify-between">
                                            <div className="aspect-[2/3] bg-midnight relative overflow-hidden flex-1">
                                                {s.image ? (
                                                    <img src={s.image.medium} alt={s.name} className="w-full h-full object-cover" loading="lazy" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-ash/30">
                                                        <Clapperboard size={40} />
                                                    </div>
                                                )}
                                                {s.rating?.average && (
                                                    <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm flex items-center gap-0.5 px-1.5 py-0.5 rounded-md">
                                                        <Star size={10} className="fill-amber text-amber" />
                                                        <span className="text-xs text-amber font-bold">{s.rating.average}</span>
                                                    </div>
                                                )}
                                                {/* Add button overlay */}
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-3">
                                                    {inLibrary ? (
                                                        <span className="px-3 py-1.5 bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-xs font-bold rounded-lg shadow-sm">
                                                            In Library
                                                        </span>
                                                    ) : (
                                                        <button onClick={() => handleAddToLibrary(s)}
                                                            className="flex items-center gap-1 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-pearl text-xs font-bold rounded-lg shadow-md hover:scale-105 transition cursor-pointer">
                                                            <Plus size={13} /> Add to Vault
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="p-3 text-left">
                                                <h4 className="text-xs font-semibold text-pearl line-clamp-2 leading-tight" title={s.name}>{s.name}</h4>
                                                <div className="flex justify-between items-center mt-2.5 text-[10px] text-ash/60 font-bold uppercase tracking-wider">
                                                    <span className="truncate max-w-28">{s.network ? s.network.name : (s.webChannel ? s.webChannel.name : 'TV')}</span>
                                                    <span>{s.status}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Empty search */}
                    {!searching && searchResults.length === 0 && (
                        <div className="text-center py-20 text-ash">
                            <Clapperboard size={48} className="mx-auto text-ash/30 animate-pulse mb-3" />
                            <h3 className="text-sm font-semibold text-pearl">Search Series Vault</h3>
                            <p className="text-xs text-ash/70 max-w-sm mx-auto leading-normal mt-1">
                                Search for TV shows and series via TVmaze API, or browse popular network releases.
                            </p>
                        </div>
                    )}
                </motion.div>
            )}
        </motion.div>
    );
}
