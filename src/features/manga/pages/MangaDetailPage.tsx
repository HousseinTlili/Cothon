import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Manga, MangaStatus } from '../manga.types';
import { ArrowLeft, Star, BookOpen, CheckCircle, PauseCircle, XCircle, BookMarked, ExternalLink, Save, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<MangaStatus, { label: string; icon: typeof BookOpen; color: string }> = {
    READING: { label: 'Reading', icon: BookOpen, color: 'text-crimson' },
    COMPLETED: { label: 'Completed', icon: CheckCircle, color: 'text-emerald-400' },
    PAUSED: { label: 'On Hold', icon: PauseCircle, color: 'text-amber' },
    DROPPED: { label: 'Dropped', icon: XCircle, color: 'text-flame' },
    PLAN_TO_READ: { label: 'Plan to Read', icon: BookMarked, color: 'text-gold' },
};
const STATUSES = Object.keys(STATUS_CONFIG) as MangaStatus[];

interface Props {
    manga: Manga;
    onBack: () => void;
    onUpdate: (updated: Manga) => void;
}

export function MangaDetailPage({ manga, onBack, onUpdate }: Props) {
    const [notes, setNotes] = useState(manga.notes ?? '');
    const [rating, setRating] = useState(manga.rating ?? 0);
    const [dropDay, setDropDay] = useState(manga.dropDay ?? '');
    const [hoveredStar, setHoveredStar] = useState(0);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [status, setStatus] = useState<MangaStatus>(manga.status as MangaStatus);

    const [tempChapter, setTempChapter] = useState(manga.currentChapter);
    const [tempVolume, setTempVolume] = useState(manga.currentVolume);

    useEffect(() => {
        setNotes(manga.notes ?? '');
        setRating(manga.rating ?? 0);
        setDropDay(manga.dropDay ?? '');
        setStatus(manga.status as MangaStatus);
        setTempChapter(manga.currentChapter);
        setTempVolume(manga.currentVolume);
    }, [manga]);

    const genreList = manga.genres ? manga.genres.split(',').filter(Boolean) : [];

    const progress = manga.totalChapters && manga.currentChapter
        ? Math.min((manga.currentChapter / manga.totalChapters) * 100, 100)
        : 0;

    const handleSave = async () => {
        setSaving(true);
        try {
            const updated = await invoke<Manga>('update_manga_notes_rating', {
                id: manga.id,
                notes: notes || null,
                rating: rating || null,
                drop_day: dropDay || null,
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

    const handleStatusChange = async (newStatus: MangaStatus) => {
        try {
            const updated = await invoke<Manga>('update_manga_status', { id: manga.id, status: newStatus });
            setStatus(updated.status as MangaStatus);
            onUpdate(updated);
            toast.success(`Status changed to ${STATUS_CONFIG[newStatus].label}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update status');
        }
    };

    const handleProgressChange = async () => {
        if (tempChapter === manga.currentChapter && tempVolume === manga.currentVolume) return;
        try {
            const updated = await invoke<Manga>('update_manga_progress', {
                id: manga.id,
                chapter: tempChapter,
                volume: tempVolume,
            });
            onUpdate(updated);
            toast.success(`Progress updated to Ch. ${tempChapter}, Vol. ${tempVolume}`);
        } catch (e) {
            console.error(e);
            toast.error('Failed to update progress');
            setTempChapter(manga.currentChapter);
            setTempVolume(manga.currentVolume);
        }
    };

    const handleChapterInc = async () => {
        try {
            const updated = await invoke<Manga>('update_manga_progress', {
                id: manga.id,
                chapter: manga.currentChapter + 1,
                volume: manga.currentVolume,
            });
            onUpdate(updated);
            setTempChapter(manga.currentChapter + 1);
            toast.success(`Chapter updated to ${manga.currentChapter + 1}`);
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
                className="flex items-center gap-2 text-ash hover:text-pearl text-sm transition-colors mb-6 group"
            >
                <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
                Back to Library
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8">
                {/* ── LEFT: Cover + Quick Stats ── */}
                <div className="flex flex-col gap-4">
                    <div className="rounded-2xl overflow-hidden border border-glass-border aspect-[2/3] bg-midnight">
                        {manga.coverUrl ? (
                            <img src={manga.coverUrl} alt={manga.title} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-ash/30">
                                <BookOpen size={64} />
                            </div>
                        )}
                    </div>

                    {/* Status selector */}
                    <div className="glass-surface rounded-xl border border-glass-border p-4 space-y-3">
                        <p className="text-xs uppercase text-ash/60 font-bold tracking-widest">Reading Status</p>
                        <div className="grid grid-cols-1 gap-1.5">
                            {STATUSES.map(s => {
                                const c = STATUS_CONFIG[s];
                                const Icon = c.icon;
                                return (
                                    <button
                                        key={s}
                                        onClick={() => handleStatusChange(s)}
                                        className={cn(
                                            'flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors border',
                                            status === s
                                                ? `${c.color} bg-white/5 border-current`
                                                : 'border-transparent text-ash hover:text-pearl hover:bg-white/5'
                                        )}
                                    >
                                        <Icon size={13} /> {c.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Progress */}
                    <div className="glass-surface rounded-xl border border-glass-border p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <p className="text-xs uppercase text-ash/60 font-bold tracking-widest">Progress</p>
                            <button
                                onClick={handleChapterInc}
                                className="text-xs bg-crimson/20 text-crimson border border-crimson/30 px-2 py-0.5 rounded-md hover:bg-crimson/30 transition-colors font-medium"
                            >
                                +1 Ch
                            </button>
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-ash font-medium">Chapter</span>
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="number"
                                        min={0}
                                        value={tempChapter}
                                        onChange={(e) => setTempChapter(parseInt(e.target.value) || 0)}
                                        onBlur={handleProgressChange}
                                        onKeyDown={(e) => e.key === 'Enter' && handleProgressChange()}
                                        className="w-16 px-1.5 py-0.5 rounded bg-black/30 border border-glass-border text-pearl text-xs text-center focus:border-crimson focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    />
                                    <span className="text-xs text-ash/40">
                                        {manga.totalChapters ? `/ ${manga.totalChapters}` : ''}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-ash font-medium">Volume</span>
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="number"
                                        min={0}
                                        value={tempVolume}
                                        onChange={(e) => setTempVolume(parseInt(e.target.value) || 0)}
                                        onBlur={handleProgressChange}
                                        onKeyDown={(e) => e.key === 'Enter' && handleProgressChange()}
                                        className="w-16 px-1.5 py-0.5 rounded bg-black/30 border border-glass-border text-pearl text-xs text-center focus:border-crimson focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    />
                                    <span className="text-xs text-ash/40">
                                        {manga.totalVolumes ? `/ ${manga.totalVolumes}` : ''}
                                    </span>
                                </div>
                            </div>
                        </div>
                        {manga.totalChapters ? (
                            <div className="h-1.5 bg-midnight rounded-full overflow-hidden mt-1">
                                <div className="h-full bg-crimson rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                            </div>
                        ) : null}
                    </div>

                    {/* Stats grid */}
                    <div className="glass-surface rounded-xl border border-glass-border p-4">
                        <p className="text-xs uppercase text-ash/60 font-bold tracking-widest mb-3">Details</p>
                        <div className="space-y-2 text-sm">
                            {manga.publishStatus && (
                                <div className="flex justify-between">
                                    <span className="text-ash">Status</span>
                                    <span className="text-pearl font-medium">{manga.publishStatus}</span>
                                </div>
                            )}
                            {manga.dropDay && (
                                <div className="flex justify-between">
                                    <span className="text-ash">Drops on</span>
                                    <span className="text-amber font-medium">{manga.dropDay}s</span>
                                </div>
                            )}
                            {manga.titleJapanese && (
                                <div className="flex justify-between">
                                    <span className="text-ash">JP Title</span>
                                    <span className="text-pearl font-medium text-right text-xs line-clamp-2 max-w-[140px]">{manga.titleJapanese}</span>
                                </div>
                            )}
                            <div className="flex justify-between">
                                <span className="text-ash">Added</span>
                                <span className="text-pearl font-medium">{new Date(manga.createdAt).toLocaleDateString()}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── RIGHT: Info + Your Review ── */}
                <div className="space-y-6">
                    {/* Title */}
                    <div>
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h1 className="text-3xl font-display font-bold text-pearl leading-tight">{manga.title}</h1>
                                {manga.titleJapanese && (
                                    <p className="text-ash text-base mt-1 font-japanese">{manga.titleJapanese}</p>
                                )}
                            </div>
                            <a
                                href={`https://myanimelist.net/manga/${manga.malId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="View on MAL"
                                className="flex items-center gap-1 text-xs text-ash hover:text-amber transition-colors shrink-0 mt-1"
                            >
                                <ExternalLink size={13} /> MAL
                            </a>
                        </div>

                        {/* Genres */}
                        {genreList.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-3">
                                {genreList.map(g => (
                                    <span key={g} className="text-xs bg-midnight border border-glass-border px-2.5 py-1 rounded-full text-ash">
                                        {g}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Synopsis */}
                    {manga.synopsis && (
                        <div className="glass-surface rounded-2xl border border-glass-border p-5">
                            <h3 className="text-xs uppercase text-ash/60 font-bold tracking-widest mb-3">Synopsis</h3>
                            <p className="text-ash leading-relaxed text-sm line-clamp-10">{manga.synopsis}</p>
                        </div>
                    )}

                    {/* ── Your Review ── */}
                    <div className="glass-surface rounded-2xl border border-amber/20 p-5 space-y-4">
                        <h3 className="text-sm font-display font-bold text-amber tracking-wide flex items-center gap-2">
                            <Star size={16} className="fill-amber text-amber" />
                            Your Review
                        </h3>

                        {/* Rating & Drop Day Row */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Star Rating */}
                            <div>
                                <p className="text-xs uppercase text-ash/60 font-bold tracking-widest mb-2">Rating</p>
                                <div className="flex items-center gap-1">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button
                                            key={star}
                                            onMouseEnter={() => setHoveredStar(star)}
                                            onMouseLeave={() => setHoveredStar(0)}
                                            onClick={() => setRating(star === rating ? 0 : star)}
                                            className="transition-transform hover:scale-110"
                                        >
                                            <Star
                                                size={28}
                                                className={cn(
                                                    'transition-colors',
                                                    star <= (hoveredStar || rating)
                                                        ? 'fill-amber text-amber'
                                                        : 'text-ash/30 fill-transparent'
                                                )}
                                            />
                                        </button>
                                    ))}
                                    {rating > 0 && (
                                        <span className="ml-2 text-sm font-bold text-amber">{rating}/5</span>
                                    )}
                                </div>
                            </div>

                            {/* Drop Day Selection */}
                            <div>
                                <p className="text-xs uppercase text-ash/60 font-bold tracking-widest mb-2">Drop Day (Release Schedule)</p>
                                <select
                                    value={dropDay}
                                    onChange={(e) => setDropDay(e.target.value)}
                                    className="w-full bg-midnight border border-glass-border rounded-lg px-3 py-2 text-xs text-pearl focus:border-amber focus:outline-none"
                                >
                                    <option value="">No Scheduled Drop Day</option>
                                    <option value="Monday">Monday</option>
                                    <option value="Tuesday">Tuesday</option>
                                    <option value="Wednesday">Wednesday</option>
                                    <option value="Thursday">Thursday</option>
                                    <option value="Friday">Friday</option>
                                    <option value="Saturday">Saturday</option>
                                    <option value="Sunday">Sunday</option>
                                </select>
                            </div>
                        </div>

                        {/* Notes */}
                        <div>
                            <p className="text-xs uppercase text-ash/60 font-bold tracking-widest mb-2">Personal Notes & Remarks</p>
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                rows={6}
                                placeholder="Write your thoughts, favorite arcs, characters you love, what you'd rate it and why..."
                                className="w-full input-cothon resize-none leading-relaxed"
                            />
                        </div>

                        {/* Save Button */}
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className={cn(
                                'flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all',
                                saved
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-amber text-obsidian hover:bg-gold shadow-glow-amber'
                            )}
                        >
                            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                            {saved ? 'Saved!' : saving ? 'Saving…' : 'Save Review'}
                        </button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
