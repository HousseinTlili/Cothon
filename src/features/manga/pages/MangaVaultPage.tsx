import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, fadeUp } from '../../../lib/animations';
import { invoke } from '@tauri-apps/api/core';
import { jikanApi, JikanManga, SearchFilters, MangaType, POPULAR_GENRES } from '../../../services/jikanApi';
import { Manga, MangaStatus } from '../manga.types';
import { Search, Plus, BookOpen, CheckCircle, PauseCircle, XCircle, BookMarked, Star, ChevronLeft, ChevronRight, Filter, Check, Ban } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { MangaDetailPage } from './MangaDetailPage';
import { PageHeader } from '../../../components/ui/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Skeleton } from '../../../components/ui/Skeleton';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<MangaStatus, { label: string; icon: typeof BookOpen; color: string }> = {
    READING: { label: 'Reading', icon: BookOpen, color: 'text-crimson border-crimson' },
    COMPLETED: { label: 'Completed', icon: CheckCircle, color: 'text-emerald-400 border-emerald-400' },
    PAUSED: { label: 'On Hold', icon: PauseCircle, color: 'text-amber border-amber' },
    DROPPED: { label: 'Dropped', icon: XCircle, color: 'text-flame border-flame' },
    PLAN_TO_READ: { label: 'Plan to Read', icon: BookMarked, color: 'text-gold border-gold' },
};
const STATUSES = Object.keys(STATUS_CONFIG) as MangaStatus[];

const TYPES: { value: MangaType; label: string }[] = [
    { value: 'manga', label: 'Manga' },
    { value: 'manhwa', label: 'Manhwa' },
    { value: 'manhua', label: 'Manhua' },
    { value: 'webtoon', label: 'Webtoon' },
    { value: 'novel', label: 'Novel' },
    { value: 'oneshot', label: 'One-Shot' },
    { value: 'doujin', label: 'Doujin' },
];

type View = 'shelf' | 'search';

export function MangaVaultPage() {
    const [view, setView] = useState<View>('shelf');
    const [library, setLibrary] = useState<Manga[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedManga, setSelectedManga] = useState<Manga | null>(null);

    // Search state
    const [query, setQuery] = useState('');
    const [searchResults, setSearchResults] = useState<JikanManga[]>([]);
    const [searching, setSearching] = useState(false);
    const [hasNextPage, setHasNextPage] = useState(false);
    const [page, setPage] = useState(1);
    const [apiError, setApiError] = useState<string | null>(null);

    // Library filter
    const [statusFilter, setStatusFilter] = useState<MangaStatus | 'ALL'>('ALL');

    // Discovery filters
    const [typeFilters, setTypeFilters] = useState<Record<string, 'allowed' | 'required' | 'blocked'>>({
        manga: 'allowed',
        manhwa: 'allowed',
        manhua: 'allowed',
        webtoon: 'allowed',
        novel: 'allowed',
        oneshot: 'allowed',
        doujin: 'allowed',
    });
    const [selectedGenres, setSelectedGenres] = useState<number[]>([]);
    const [sfw, setSfw] = useState(true);
    const [minScore, setMinScore] = useState<number>(0);
    const [showGenrePanel, setShowGenrePanel] = useState(false);

    const fetchLibrary = async () => {
        setLoading(true);
        try {
            const data = await invoke<Manga[]>('get_manga_list');
            setLibrary(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchLibrary(); }, []);

    const filterSearchResults = (data: JikanManga[]) => {
        const requiredTypes = Object.entries(typeFilters).filter(([_, s]) => s === 'required').map(([t]) => t);
        const blockedTypes = Object.entries(typeFilters).filter(([_, s]) => s === 'blocked').map(([t]) => t);

        return data.filter(item => {
            const itemType = item.type?.toLowerCase() || '';
            if (blockedTypes.includes(itemType)) return false;
            if (requiredTypes.length > 0 && !requiredTypes.includes(itemType)) return false;

            // Title check for webtoon if blocked
            if (blockedTypes.includes('webtoon')) {
                const titleLower = item.title.toLowerCase();
                const synLower = (item.synopsis || '').toLowerCase();
                if (titleLower.includes('webtoon') || synLower.includes('webtoon')) return false;
            }

            return true;
        });
    };

    const buildFilters = (overridePage?: number): SearchFilters => {
        const requiredTypes = Object.entries(typeFilters).filter(([_, s]) => s === 'required').map(([t]) => t);
        const type = requiredTypes.length === 1 ? requiredTypes[0] as MangaType : undefined;
        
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
            const res = await jikanApi.searchManga(query, buildFilters(1));
            const filtered = filterSearchResults(res.data);
            setSearchResults(filtered);
            setHasNextPage(res.pagination.has_next_page);
        } catch (e) {
            console.error(e);
            setApiError('Jikan API is temporarily unavailable. Please try again in a moment.');
        }
        finally { setSearching(false); }
    };

    const handlePageChange = async (newPage: number) => {
        setPage(newPage);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setSearching(true);
        try {
            const res = await jikanApi.searchManga(query, buildFilters(newPage));
            const filtered = filterSearchResults(res.data);
            setSearchResults(filtered);
            setHasNextPage(res.pagination.has_next_page);
        } catch (e) { console.error(e); }
        finally { setSearching(false); }
    };

    const handleLoadTop = async () => {
        setSearching(true);
        setPage(1);
        setApiError(null);
        try {
            const res = await jikanApi.getTopManga(1);
            const filtered = filterSearchResults(res.data);
            setSearchResults(filtered);
            setHasNextPage(res.pagination.has_next_page);
        } catch (e) {
            console.error(e);
            setApiError('Jikan API is temporarily unavailable. Please try again in a moment.');
        }
        finally { setSearching(false); }
    };

    const handleAddToLibrary = async (m: JikanManga) => {
        try {
            const genres = [
                ...m.genres.map(g => g.name),
                ...(m.themes ?? []).map(t => t.name),
                ...(m.demographics ?? []).map(d => d.name),
            ].join(',');
            const added = await invoke<Manga>('add_manga', {
                input: {
                    malId: m.mal_id,
                    title: m.title,
                    titleJapanese: m.title_japanese,
                    synopsis: m.synopsis,
                    coverUrl: m.images.jpg.large_image_url,
                    status: 'PLAN_TO_READ',
                    totalChapters: m.chapters,
                    totalVolumes: m.volumes,
                    genres,
                    publishStatus: m.status,
                },
            });
            setLibrary((prev) => [...prev, added]);
            toast.success(`Added ${m.title} to library`);
        } catch (e) {
            console.error('add_manga error', e);
            toast.error('Failed to add manga');
        }
    };

    const handleUpdate = (updated: Manga) => {
        setLibrary(prev => prev.map(m => m.id === updated.id ? updated : m));
        if (selectedManga?.id === updated.id) setSelectedManga(updated);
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

    const filteredLibrary = statusFilter === 'ALL' ? library : library.filter(m => m.status === statusFilter);
    const malIds = new Set(library.map(m => m.malId));

    // Show detail page
    if (selectedManga) {
        return (
            <MangaDetailPage
                manga={selectedManga}
                onBack={() => setSelectedManga(null)}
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
                        <span className="flex items-center gap-3 text-amber">
                            <BookOpen size={32} />Manga Vault
                        </span>
                    }
                    subtitle={`${library.length} titles in library`}
                    action={
                        <div className="flex bg-abyss rounded-pill p-1 border border-glass-border shadow-lg">
                            {(['shelf', 'search'] as View[]).map((v) => (
                                <button key={v} onClick={() => setView(v)}
                                    className={cn('px-4 py-1.5 rounded-pill text-sm font-bold transition-colors interactive',
                                        view === v ? 'bg-amber text-obsidian shadow-glow-amber' : 'text-ash hover:text-pearl')}>
                                    {v === 'shelf' ? `My Library (${library.length})` : 'Discover'}
                                </button>
                            ))}
                        </div>
                    }
                />
            </motion.div>

            {/* ── SHELF VIEW ── */}
            {view === 'shelf' && (
                <motion.div variants={fadeUp} className="space-y-4">
                    <div className="flex gap-2 flex-wrap">
                        <button onClick={() => setStatusFilter('ALL')}
                            className={cn('px-3 py-1 rounded-pill text-xs font-medium border transition-colors',
                                statusFilter === 'ALL' ? 'bg-amber text-obsidian border-amber' : 'border-glass-border text-ash hover:text-pearl')}>
                            All
                        </button>
                        {STATUSES.map((s) => {
                            const cfg = STATUS_CONFIG[s];
                            return (
                                <button key={s} onClick={() => setStatusFilter(s)}
                                    className={cn('px-3 py-1 rounded-pill text-xs font-medium border transition-colors',
                                        statusFilter === s ? `${cfg.color} bg-abyss` : 'border-glass-border text-ash hover:text-pearl')}>
                                    {cfg.label} ({library.filter(m => m.status === s).length})
                                </button>
                            );
                        })}
                    </div>

                    {loading && (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                            {[1, 2, 3, 4, 5, 6].map(i => (
                                <Skeleton key={i} className="aspect-[2/3] rounded-xl w-full" />
                            ))}
                        </div>
                    )}

                    {filteredLibrary.length === 0 && !loading && (
                        <EmptyState
                            icon={<BookMarked />}
                            title="Your shelf is empty"
                            subtitle="Switch to Discover to find and add manga."
                        />
                    )}

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                        {filteredLibrary.map((m) => {
                            const cfg = STATUS_CONFIG[m.status as MangaStatus] ?? STATUS_CONFIG.PLAN_TO_READ;
                            const StatusIcon = cfg.icon;
                            return (
                                <div
                                    key={m.id}
                                    onClick={() => setSelectedManga(m)}
                                    className="group relative rounded-xl overflow-hidden bg-abyss border border-glass-border hover:border-amber/50 transition-all cursor-pointer hover:scale-[1.02] hover:shadow-xl"
                                >
                                    <div className="aspect-[2/3] bg-midnight relative overflow-hidden">
                                        {m.coverUrl ? (
                                            <img src={m.coverUrl} alt={m.title} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-ash/30">
                                                <BookOpen size={40} />
                                            </div>
                                        )}
                                        {/* Hover overlay */}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                                            <span className="text-xs text-pearl font-medium">View Details →</span>
                                        </div>
                                        {/* Rating badge */}
                                        {m.rating && (
                                            <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm flex items-center gap-0.5 px-1.5 py-0.5 rounded-md">
                                                <Star size={10} className="fill-amber text-amber" />
                                                <span className="text-xs text-amber font-bold">{m.rating}</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="p-2">
                                        <h4 className="text-xs font-semibold text-pearl line-clamp-2 leading-tight">{m.title}</h4>
                                        <div className={cn('flex items-center gap-1 mt-1', cfg.color)}>
                                            <StatusIcon size={11} />
                                            <span className="text-xs">{cfg.label}</span>
                                        </div>
                                        {m.totalChapters && (
                                            <div className="mt-1.5 h-1 bg-midnight rounded-full overflow-hidden">
                                                <div className="h-full bg-crimson rounded-full"
                                                    style={{ width: `${Math.min((m.currentChapter / m.totalChapters) * 100, 100)}%` }} />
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
                                placeholder="Search titles, or leave empty to browse by filters…"
                                className="input-cothon pl-10 w-full" />
                        </div>
                        <button type="submit" className="px-5 bg-amber text-obsidian font-bold text-sm rounded-xl hover:bg-gold transition-colors interactive">
                            Search
                        </button>
                        <button type="button" onClick={handleLoadTop} className="px-4 bg-abyss text-ash border border-glass-border font-medium text-sm rounded-xl hover:text-pearl transition-colors interactive">
                            Top Rated
                        </button>
                    </form>

                    {/* ── Filter Bar ── */}
                    <div className="glass-surface rounded-xl border border-glass-border p-4 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs uppercase text-ash/60 font-bold tracking-widest flex items-center gap-2">
                                <Filter size={13} /> Filters
                            </h3>
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-ash">Allow +18</span>
                                <button
                                    onClick={() => setSfw(prev => !prev)}
                                    className={cn(
                                        'relative inline-flex h-5 w-9 rounded-full transition-colors',
                                        !sfw ? 'bg-flame' : 'bg-glass-border'
                                    )}
                                >
                                    <span className={cn(
                                        'inline-block h-4 w-4 rounded-full bg-pearl shadow transition-transform mt-0.5',
                                        !sfw ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
                                    )} />
                                </button>
                            </div>
                        </div>

                        {/* Type pills (3-State Selector) */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <p className="text-xs text-ash/50">Type Filter <span className="text-[10px] text-ash/40 font-mono">(Click to cycle: Allow → Require → Exclude)</span></p>
                                <button 
                                    type="button"
                                    onClick={() => setTypeFilters({
                                        manga: 'allowed',
                                        manhwa: 'allowed',
                                        manhua: 'allowed',
                                        webtoon: 'allowed',
                                        novel: 'allowed',
                                        oneshot: 'allowed',
                                        doujin: 'allowed',
                                    })}
                                    className="text-[10px] text-crimson hover:underline cursor-pointer"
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
                                                state === 'required' && 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.15)]',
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

                        {/* Minimum Score Slider */}
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <p className="text-xs text-ash/50">Minimum Rating Score</p>
                                <span className="text-xs text-amber font-mono font-bold">{minScore > 0 ? `${minScore.toFixed(1)} / 10` : 'Any rating'}</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <input 
                                    type="range" 
                                    min="0" 
                                    max="10" 
                                    step="0.5" 
                                    value={minScore} 
                                    onChange={(e) => setMinScore(parseFloat(e.target.value))}
                                    className="flex-1 accent-amber h-1 bg-midnight rounded-lg appearance-none cursor-pointer"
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

                        {/* Genre accordion */}
                        <div>
                            <button
                                onClick={() => setShowGenrePanel(p => !p)}
                                className="flex items-center gap-2 text-xs text-ash/50 hover:text-pearl transition-colors"
                            >
                                <span>Genres</span>
                                {selectedGenres.length > 0 && (
                                    <span className="bg-amber text-obsidian rounded-full px-1.5 py-0.5 font-bold">{selectedGenres.length}</span>
                                )}
                                <ChevronRight size={13} className={cn('transition-transform', showGenrePanel && 'rotate-90')} />
                            </button>
                            {showGenrePanel && (
                                <div className="flex flex-wrap gap-2 mt-3">
                                    {POPULAR_GENRES.map(g => (
                                        <button
                                            key={g.id}
                                            onClick={() => toggleGenre(g.id)}
                                            className={cn(
                                                'px-3 py-1 rounded-full text-xs font-medium border transition-colors',
                                                selectedGenres.includes(g.id)
                                                    ? 'bg-crimson/20 text-crimson border-crimson/50'
                                                    : 'border-glass-border text-ash hover:text-pearl'
                                            )}
                                        >
                                            {g.name}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {searching && (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                            {[1, 2, 3, 4, 5, 6].map(i => (
                                <Skeleton key={i} className="aspect-[2/3] rounded-xl w-full" />
                            ))}
                        </div>
                    )}

                    {apiError && (
                        <div className="flex items-center gap-3 bg-flame/10 border border-flame/30 text-flame text-sm rounded-xl px-4 py-3">
                            <span>⚠️</span> {apiError}
                        </div>
                    )}

                    {searchResults.length === 0 && !searching && (
                        <EmptyState
                            icon={<Search />}
                            title="Discover New Titles"
                            subtitle="Search or pick filters above to discover new titles."
                        />
                    )}

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                        {searchResults.map((m) => {
                            const inLibrary = malIds.has(m.mal_id);
                            const allGenres = [
                                ...m.genres.map(g => g.name),
                                ...(m.themes ?? []).map(t => t.name),
                            ];
                            return (
                                <div key={m.mal_id} className="rounded-xl overflow-hidden bg-abyss border border-glass-border hover:border-amber/50 transition-all group">
                                    <div className="aspect-[2/3] relative overflow-hidden bg-midnight">
                                        <img src={m.images.jpg.large_image_url} alt={m.title} className="w-full h-full object-cover" />
                                        {/* Score badge */}
                                        {m.score && (
                                            <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm flex items-center gap-0.5 px-1.5 py-0.5 rounded-md">
                                                <Star size={10} className="fill-amber text-amber" />
                                                <span className="text-xs text-amber font-bold">{m.score.toFixed(1)}</span>
                                            </div>
                                        )}
                                        {/* Type badge */}
                                        {m.type && (
                                            <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm px-1.5 py-0.5 rounded-md">
                                                <span className="text-xs text-ash font-medium">{m.type}</span>
                                            </div>
                                        )}
                                        <div className="absolute inset-x-0 bottom-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {inLibrary ? (
                                                <span className="block text-center bg-pearl text-obsidian text-xs px-2 py-1 rounded font-bold">In Library</span>
                                            ) : (
                                                <button onClick={() => handleAddToLibrary(m)}
                                                    className="w-full bg-amber text-obsidian text-xs px-2 py-1.5 rounded font-bold flex items-center justify-center gap-1 hover:bg-gold transition-colors">
                                                    <Plus size={12} /> Add to Library
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="p-2">
                                        <h4 className="text-xs font-semibold text-pearl line-clamp-2 leading-tight">{m.title}</h4>
                                        <div className="flex gap-1 mt-1.5 flex-wrap">
                                            {allGenres.slice(0, 2).map((g) => (
                                                <span key={g} className="text-[10px] bg-midnight border border-glass-border px-1.5 py-0.5 rounded text-ash">{g}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Pagination */}
                    {searchResults.length > 0 && (
                        <div className="flex items-center justify-center gap-4 pt-4">
                            <button
                                onClick={() => handlePageChange(page - 1)}
                                disabled={page <= 1 || searching}
                                className="flex items-center gap-1 px-4 py-2 bg-abyss border border-glass-border rounded-xl text-sm text-ash hover:text-pearl disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronLeft size={16} /> Previous
                            </button>
                            <span className="text-sm text-ash">Page {page}</span>
                            <button
                                onClick={() => handlePageChange(page + 1)}
                                disabled={!hasNextPage || searching}
                                className="flex items-center gap-1 px-4 py-2 bg-abyss border border-glass-border rounded-xl text-sm text-ash hover:text-pearl disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                Next <ChevronRight size={16} />
                            </button>
                        </div>
                    )}
                </motion.div>
            )}
        </motion.div>
    );
}
