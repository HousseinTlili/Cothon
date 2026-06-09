import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Anime, AnimeStatus } from '../anime.types';
import { ArrowLeft, Star, Tv, CheckCircle, PauseCircle, XCircle, ExternalLink, Save, Loader2, PlayCircle } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<AnimeStatus, { label: string; icon: typeof Tv; color: string }> = {
    WATCHING: { label: 'Watching', icon: Tv, color: 'text-purple-400' },
    COMPLETED: { label: 'Completed', icon: CheckCircle, color: 'text-emerald-400' },
    PAUSED: { label: 'On Hold', icon: PauseCircle, color: 'text-amber' },
    DROPPED: { label: 'Dropped', icon: XCircle, color: 'text-flame' },
    PLAN_TO_WATCH: { label: 'Plan to Watch', icon: PlayCircle, color: 'text-gold' },
};
const STATUSES = Object.keys(STATUS_CONFIG) as AnimeStatus[];

interface Props {
    anime: Anime;
    onBack: () => void;
    onUpdate: (updated: Anime) => void;
}

export function AnimeDetailPage({ anime, onBack, onUpdate }: Props) {
    const [notes, setNotes] = useState(anime.notes ?? '');
    const [rating, setRating] = useState(anime.rating ?? 0);
    const [dropDay, setDropDay] = useState(anime.dropDay ?? '');
    const [hoveredStar, setHoveredStar] = useState(0);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [status, setStatus] = useState<AnimeStatus>(anime.status as AnimeStatus);

    const [tempEpisode, setTempEpisode] = useState(anime.currentEpisode);

    useEffect(() => {
        setNotes(anime.notes ?? '');
        setRating(anime.rating ?? 0);
        setDropDay(anime.dropDay ?? '');
        setStatus(anime.status as AnimeStatus);
        setTempEpisode(anime.currentEpisode);
    }, [anime]);

    const genreList = anime.genres ? anime.genres.split(',').filter(Boolean) : [];

    const progress = anime.totalEpisodes && anime.currentEpisode
        ? Math.min((anime.currentEpisode / anime.totalEpisodes) * 100, 100)
        : 0;

    const handleSave = async () => {
        setSaving(true);
        try {
            const updated = await invoke<Anime>('update_anime_notes_rating', {
                id: anime.id,
                notes: notes || null,
                rating: rating || null,
                dropDay: dropDay || null,
            });
            onUpdate(updated);
            setSaved(true);
            toast.success('Review saved successfully');
            setTimeout(() => setSaved(false), 2000);
        } catch (e) {
            console.error('Failed to save:', e);
            toast.error('Failed to save review');
        } finally {
            setSaving(false);
        }
    };

    const handleStatusChange = async (newStatus: AnimeStatus) => {
        try {
            const updated = await invoke<Anime>('update_anime_status', { id: anime.id, status: newStatus });
            setStatus(updated.status as AnimeStatus);
            onUpdate(updated);
            toast.success(`Status changed to ${STATUS_CONFIG[newStatus].label}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update status');
        }
    };

    const handleProgressChange = async () => {
        if (tempEpisode === anime.currentEpisode) return;
        try {
            const updated = await invoke<Anime>('update_anime_progress', {
                id: anime.id,
                episode: tempEpisode,
            });
            onUpdate(updated);
            toast.success(`Progress updated to Ep. ${tempEpisode}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
            setTempEpisode(anime.currentEpisode);
        }
    };

    const handleEpisodeInc = async () => {
        try {
            const updated = await invoke<Anime>('update_anime_progress', {
                id: anime.id,
                episode: anime.currentEpisode + 1,
            });
            onUpdate(updated);
            setTempEpisode(anime.currentEpisode + 1);
            toast.success(`Episode updated to ${anime.currentEpisode + 1}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
        }
    };

    const handleEpisodeDec = async () => {
        if (anime.currentEpisode <= 0) return;
        try {
            const updated = await invoke<Anime>('update_anime_progress', {
                id: anime.id,
                episode: anime.currentEpisode - 1,
            });
            onUpdate(updated);
            setTempEpisode(anime.currentEpisode - 1);
            toast.success(`Episode updated to ${anime.currentEpisode - 1}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="animate-fade-in h-full overflow-y-auto p-6 scrollbar-thin pb-12 text-left"
        >
            {/* Back button */}
            <button
                onClick={onBack}
                className="flex items-center gap-2 text-ash hover:text-pearl text-sm transition-colors mb-6 group cursor-pointer"
            >
                <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
                Back to Library
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8">
                {/* ── LEFT: Cover + Quick Stats ── */}
                <div className="flex flex-col gap-4">
                    <div className="rounded-2xl overflow-hidden border border-glass-border aspect-[2/3] bg-midnight relative group">
                        {anime.coverUrl ? (
                            <img src={anime.coverUrl} alt={anime.title} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-ash/30">
                                <Tv size={64} />
                            </div>
                        )}
                    </div>

                    {/* Status selector */}
                    <div className="glass-surface rounded-xl border border-glass-border p-4 space-y-3">
                        <p className="text-xs uppercase text-ash/60 font-bold tracking-widest">Watching Status</p>
                        <div className="grid grid-cols-1 gap-1.5">
                            {STATUSES.map(s => {
                                const cfg = STATUS_CONFIG[s];
                                const Icon = cfg.icon;
                                const isActive = status === s;
                                return (
                                    <button
                                        key={s}
                                        onClick={() => handleStatusChange(s)}
                                        className={cn(
                                            "flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer",
                                            isActive
                                                ? "bg-purple-500/10 border-purple-500/40 text-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.15)]"
                                                : "border-glass-border bg-white/5 text-ash hover:text-pearl hover:bg-white/10"
                                        )}
                                    >
                                        <Icon size={13} />
                                        {cfg.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* ── RIGHT: Details & Metadata ── */}
                <div className="space-y-6">
                    {/* Titles */}
                    <div>
                        <div className="flex items-start justify-between gap-4">
                            <h1 className="font-display font-bold text-2xl lg:text-3xl text-pearl leading-tight">{anime.title}</h1>
                            {anime.malId && (
                                <a
                                    href={`https://myanimelist.net/anime/${anime.malId}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 font-bold shrink-0 mt-2 hover:underline"
                                >
                                    MyAnimeList <ExternalLink size={12} />
                                </a>
                            )}
                        </div>
                        {anime.titleJapanese && (
                            <p className="text-sm text-ash/60 font-medium mt-1">{anime.titleJapanese}</p>
                        )}
                    </div>

                    {/* Progress tracking */}
                    <div className="glass-surface border border-glass-border rounded-2xl p-5 space-y-4">
                        <div className="flex justify-between items-center flex-wrap gap-4">
                            <div>
                                <h3 className="font-bold text-sm text-pearl">Progress Counter</h3>
                                <p className="text-xs text-ash/80 mt-0.5">Increment watched episodes</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handleEpisodeDec}
                                    className="w-8 h-8 rounded-lg bg-white/5 border border-glass-border text-pearl font-bold hover:bg-white/10 cursor-pointer flex items-center justify-center transition"
                                >
                                    -
                                </button>
                                <div className="flex items-baseline gap-1 bg-black/30 border border-glass-border rounded-lg px-4 py-1.5">
                                    <input
                                        type="number"
                                        min={0}
                                        max={anime.totalEpisodes || undefined}
                                        value={tempEpisode}
                                        onChange={e => setTempEpisode(Math.max(0, parseInt(e.target.value) || 0))}
                                        onBlur={handleProgressChange}
                                        className="w-10 bg-transparent text-center font-bold text-pearl text-sm border-none outline-none focus:ring-0 p-0"
                                    />
                                    <span className="text-ash/60 text-xs font-semibold">
                                        / {anime.totalEpisodes || '??'}
                                    </span>
                                </div>
                                <button
                                    onClick={handleEpisodeInc}
                                    className="w-8 h-8 rounded-lg bg-purple-500 hover:bg-purple-600 text-pearl font-bold cursor-pointer flex items-center justify-center transition shadow-[0_0_8px_rgba(168,85,247,0.2)]"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        {anime.totalEpisodes && (
                            <div className="space-y-1.5">
                                <div className="h-1.5 bg-black/40 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-purple-400 rounded-full shadow-[0_0_8px_rgba(168,85,247,0.3)] transition-all duration-300"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                                <div className="flex justify-between text-[10px] text-ash/80 font-bold uppercase tracking-wider">
                                    <span>Progress</span>
                                    <span>{Math.round(progress)}% Completed</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Metadata grids */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        <div className="glass-surface border border-glass-border rounded-xl p-3 text-left">
                            <span className="text-[10px] uppercase font-bold text-ash/60 tracking-wider">Weekly Airing Drop</span>
                            <select
                                value={dropDay}
                                onChange={e => setDropDay(e.target.value)}
                                className="w-full bg-transparent border-none text-xs text-pearl font-semibold p-0 mt-1 select-cothon outline-none cursor-pointer focus:ring-0"
                            >
                                <option value="">None (Select day)</option>
                                <option value="Monday">Monday</option>
                                <option value="Tuesday">Tuesday</option>
                                <option value="Wednesday">Wednesday</option>
                                <option value="Thursday">Thursday</option>
                                <option value="Friday">Friday</option>
                                <option value="Saturday">Saturday</option>
                                <option value="Sunday">Sunday</option>
                            </select>
                        </div>
                        <div className="glass-surface border border-glass-border rounded-xl p-3 text-left">
                            <span className="text-[10px] uppercase font-bold text-ash/60 tracking-wider">Broadcast Status</span>
                            <p className="text-xs text-pearl font-semibold mt-1.5">{anime.publishStatus || 'Unknown'}</p>
                        </div>
                        <div className="glass-surface border border-glass-border rounded-xl p-3 text-left col-span-2 sm:col-span-1">
                            <span className="text-[10px] uppercase font-bold text-ash/60 tracking-wider">MAL Rating Score</span>
                            <p className="text-xs text-pearl font-semibold mt-1.5">{anime.malId ? 'Synced from MAL' : 'Manual Entry'}</p>
                        </div>
                    </div>

                    {/* Genres */}
                    {genreList.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {genreList.map((g, idx) => (
                                <span key={idx} className="px-2.5 py-1 bg-white/5 border border-glass-border text-ash text-[10px] font-bold rounded-lg uppercase tracking-wider">
                                    {g}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Synopsis */}
                    {anime.synopsis && (
                        <div className="space-y-1.5 text-left">
                            <h4 className="font-bold text-xs uppercase tracking-wider text-ash/60">Synopsis</h4>
                            <p className="text-xs text-ash leading-relaxed whitespace-pre-wrap">{anime.synopsis}</p>
                        </div>
                    )}

                    {/* Rating & Notes Card */}
                    <div className="glass-surface border border-glass-border rounded-2xl p-5 space-y-4">
                        <div className="flex justify-between items-center border-b border-glass-border/40 pb-3 flex-wrap gap-4">
                            <div>
                                <h3 className="font-bold text-sm text-pearl">Personal Review</h3>
                                <p className="text-xs text-ash/80 mt-0.5">Rate and jot down thoughts</p>
                            </div>
                            {/* Stars rating */}
                            <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((starVal) => {
                                    const fillStar = hoveredStar >= starVal || (!hoveredStar && rating >= starVal);
                                    return (
                                        <button
                                            key={starVal}
                                            type="button"
                                            onClick={() => setRating(starVal === rating ? 0 : starVal)}
                                            onMouseEnter={() => setHoveredStar(starVal)}
                                            onMouseLeave={() => setHoveredStar(0)}
                                            className="text-amber hover:scale-110 transition cursor-pointer p-0.5"
                                        >
                                            <Star size={14} className={fillStar ? "fill-amber" : "text-ash/40"} />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Notes input */}
                        <div className="space-y-1.5">
                            <textarea
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Write down your theories, favorite moments, character reviews..."
                                className="w-full min-h-24 input-cothon text-xs !py-2.5 !px-3.5 resize-none leading-relaxed"
                            />
                        </div>

                        {/* Save reviews button */}
                        <div className="flex justify-end pt-1">
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className={cn(
                                    "flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer",
                                    saved
                                        ? "bg-emerald-500 hover:bg-emerald-600 text-pearl shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                                        : "bg-purple-500 hover:bg-purple-600 text-pearl shadow-[0_0_12px_rgba(168,85,247,0.2)]"
                                )}
                            >
                                {saving ? (
                                    <Loader2 size={13} className="animate-spin" />
                                ) : (
                                    <Save size={13} />
                                )}
                                {saved ? 'Review Saved!' : 'Save Review'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
