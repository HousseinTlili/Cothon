import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Series, SeriesStatus } from '../series.types';
import { ArrowLeft, Star, Clapperboard, CheckCircle, PauseCircle, XCircle, PlayCircle, ExternalLink, Save, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<SeriesStatus, { label: string; icon: typeof Clapperboard; color: string }> = {
    WATCHING: { label: 'Watching', icon: Clapperboard, color: 'text-indigo-400' },
    COMPLETED: { label: 'Completed', icon: CheckCircle, color: 'text-emerald-400' },
    PAUSED: { label: 'On Hold', icon: PauseCircle, color: 'text-amber' },
    DROPPED: { label: 'Dropped', icon: XCircle, color: 'text-flame' },
    PLAN_TO_WATCH: { label: 'Plan to Watch', icon: PlayCircle, color: 'text-gold' },
};
const STATUSES = Object.keys(STATUS_CONFIG) as SeriesStatus[];

interface Props {
    series: Series;
    onBack: () => void;
    onUpdate: (updated: Series) => void;
}

export function SeriesDetailPage({ series, onBack, onUpdate }: Props) {
    const [notes, setNotes] = useState(series.notes ?? '');
    const [rating, setRating] = useState(series.rating ?? 0);
    const [hoveredStar, setHoveredStar] = useState(0);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [status, setStatus] = useState<SeriesStatus>(series.status as SeriesStatus);

    const [tempSeason, setTempSeason] = useState(series.currentSeason);
    const [tempEpisode, setTempEpisode] = useState(series.currentEpisode);

    useEffect(() => {
        setNotes(series.notes ?? '');
        setRating(series.rating ?? 0);
        setStatus(series.status as SeriesStatus);
        setTempSeason(series.currentSeason);
        setTempEpisode(series.currentEpisode);
    }, [series]);

    const genreList = series.genres ? series.genres.split(',').filter(Boolean) : [];

    const handleSave = async () => {
        setSaving(true);
        try {
            const updated = await invoke<Series>('update_series_notes_rating', {
                id: series.id,
                notes: notes || null,
                rating: rating || null,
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

    const handleStatusChange = async (newStatus: SeriesStatus) => {
        try {
            const updated = await invoke<Series>('update_series_status', { id: series.id, status: newStatus });
            setStatus(updated.status as SeriesStatus);
            onUpdate(updated);
            toast.success(`Status changed to ${STATUS_CONFIG[newStatus].label}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update status');
        }
    };

    const handleProgressChange = async () => {
        if (tempSeason === series.currentSeason && tempEpisode === series.currentEpisode) return;
        try {
            const updated = await invoke<Series>('update_series_progress', {
                id: series.id,
                season: tempSeason,
                episode: tempEpisode,
            });
            onUpdate(updated);
            toast.success(`Progress updated to S${tempSeason} E${tempEpisode}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
            setTempSeason(series.currentSeason);
            setTempEpisode(series.currentEpisode);
        }
    };

    const handleEpisodeInc = async () => {
        try {
            const updated = await invoke<Series>('update_series_progress', {
                id: series.id,
                season: series.currentSeason,
                episode: series.currentEpisode + 1,
            });
            onUpdate(updated);
            setTempEpisode(series.currentEpisode + 1);
            toast.success(`Episode updated to ${series.currentEpisode + 1}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
        }
    };

    const handleEpisodeDec = async () => {
        if (series.currentEpisode <= 0) return;
        try {
            const updated = await invoke<Series>('update_series_progress', {
                id: series.id,
                season: series.currentSeason,
                episode: series.currentEpisode - 1,
            });
            onUpdate(updated);
            setTempEpisode(series.currentEpisode - 1);
            toast.success(`Episode updated to ${series.currentEpisode - 1}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
        }
    };

    const handleSeasonInc = async () => {
        try {
            const updated = await invoke<Series>('update_series_progress', {
                id: series.id,
                season: series.currentSeason + 1,
                episode: series.currentEpisode,
            });
            onUpdate(updated);
            setTempSeason(series.currentSeason + 1);
            toast.success(`Season updated to ${series.currentSeason + 1}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
        }
    };

    const handleSeasonDec = async () => {
        if (series.currentSeason <= 1) return;
        try {
            const updated = await invoke<Series>('update_series_progress', {
                id: series.id,
                season: series.currentSeason - 1,
                episode: series.currentEpisode,
            });
            onUpdate(updated);
            setTempSeason(series.currentSeason - 1);
            toast.success(`Season updated to ${series.currentSeason - 1}`);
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
                {/* ── LEFT: Cover + Status ── */}
                <div className="flex flex-col gap-4">
                    <div className="rounded-2xl overflow-hidden border border-glass-border aspect-[2/3] bg-midnight relative group">
                        {series.coverUrl ? (
                            <img src={series.coverUrl} alt={series.title} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-ash/30">
                                <Clapperboard size={64} />
                            </div>
                        )}
                    </div>

                    {/* Status selector */}
                    <div className="glass-surface rounded-xl border border-glass-border p-4 space-y-3">
                        <p className="text-xs uppercase text-ash/60 font-bold tracking-widest">Watch Status</p>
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
                                                ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.15)]"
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

                {/* ── RIGHT: Details ── */}
                <div className="space-y-6">
                    {/* Titles */}
                    <div>
                        <div className="flex items-start justify-between gap-4">
                            <h1 className="font-display font-bold text-2xl lg:text-3xl text-pearl leading-tight">{series.title}</h1>
                            {series.tvmazeId && (
                                <a
                                    href={`https://www.tvmaze.com/shows/${series.tvmazeId}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-bold shrink-0 mt-2 hover:underline"
                                >
                                    TVmaze <ExternalLink size={12} />
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Progress tracking */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Season counter */}
                        <div className="glass-surface border border-glass-border rounded-2xl p-4 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-xs uppercase tracking-wider text-ash/60">Season progress</h3>
                                <p className="text-[10px] text-ash/50 mt-0.5">Current Season</p>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <button
                                    onClick={handleSeasonDec}
                                    className="w-7 h-7 rounded-lg bg-white/5 border border-glass-border text-pearl font-bold hover:bg-white/10 cursor-pointer flex items-center justify-center transition"
                                >
                                    -
                                </button>
                                <div className="bg-black/30 border border-glass-border rounded-lg px-3 py-1 font-bold text-pearl text-xs">
                                    <input
                                        type="number"
                                        min={1}
                                        value={tempSeason}
                                        onChange={e => setTempSeason(Math.max(1, parseInt(e.target.value) || 1))}
                                        onBlur={handleProgressChange}
                                        className="w-8 bg-transparent text-center font-bold text-pearl text-xs border-none outline-none focus:ring-0 p-0"
                                    />
                                </div>
                                <button
                                    onClick={handleSeasonInc}
                                    className="w-7 h-7 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-pearl font-bold cursor-pointer flex items-center justify-center transition"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        {/* Episode counter */}
                        <div className="glass-surface border border-glass-border rounded-2xl p-4 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-xs uppercase tracking-wider text-ash/60">Episode progress</h3>
                                <p className="text-[10px] text-ash/50 mt-0.5">Current Episode</p>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <button
                                    onClick={handleEpisodeDec}
                                    className="w-7 h-7 rounded-lg bg-white/5 border border-glass-border text-pearl font-bold hover:bg-white/10 cursor-pointer flex items-center justify-center transition"
                                >
                                    -
                                </button>
                                <div className="bg-black/30 border border-glass-border rounded-lg px-3 py-1 font-bold text-pearl text-xs">
                                    <input
                                        type="number"
                                        min={0}
                                        value={tempEpisode}
                                        onChange={e => setTempEpisode(Math.max(0, parseInt(e.target.value) || 0))}
                                        onBlur={handleProgressChange}
                                        className="w-8 bg-transparent text-center font-bold text-pearl text-xs border-none outline-none focus:ring-0 p-0"
                                    />
                                </div>
                                <button
                                    onClick={handleEpisodeInc}
                                    className="w-7 h-7 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-pearl font-bold cursor-pointer flex items-center justify-center transition"
                                >
                                    +
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Metadata grids */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="glass-surface border border-glass-border rounded-xl p-3 text-left">
                            <span className="text-[10px] uppercase font-bold text-ash/60 tracking-wider">Network/Platform</span>
                            <p className="text-xs text-pearl font-semibold mt-1.5">{series.network || 'Unknown Network'}</p>
                        </div>
                        <div className="glass-surface border border-glass-border rounded-xl p-3 text-left">
                            <span className="text-[10px] uppercase font-bold text-ash/60 tracking-wider">Series Genres</span>
                            <p className="text-xs text-pearl font-semibold mt-1.5 truncate" title={series.genres || ''}>
                                {series.genres || 'No Genre Specified'}
                            </p>
                        </div>
                    </div>

                    {/* Genres pill */}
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
                    {series.synopsis && (
                        <div className="space-y-1.5 text-left">
                            <h4 className="font-bold text-xs uppercase tracking-wider text-ash/60">Synopsis</h4>
                            {/* TVmaze summaries can contain HTML, so we strip or render safely. Since TVmaze summaries have basic markup, we strip basic tags. */}
                            <p className="text-xs text-ash leading-relaxed whitespace-pre-wrap">
                                {series.synopsis.replace(/<[^>]*>/g, '')}
                            </p>
                        </div>
                    )}

                    {/* Rating & Notes Card */}
                    <div className="glass-surface border border-glass-border rounded-2xl p-5 space-y-4">
                        <div className="flex justify-between items-center border-b border-glass-border/40 pb-3 flex-wrap gap-4">
                            <div>
                                <h3 className="font-bold text-sm text-pearl">Personal Review</h3>
                                <p className="text-xs text-ash/80 mt-0.5">Rate and write reviews</p>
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
                                placeholder="Write down your thoughts, season reactions, favorite episodes..."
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
                                        : "bg-indigo-500 hover:bg-indigo-600 text-pearl shadow-[0_0_12px_rgba(99,102,241,0.25)]"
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
