import { useState, useEffect } from 'react';
import { useAppStore } from '../../../stores';
import { Track } from '../../../stores/musicSlice';
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { toast } from 'sonner';
import {
    Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, Volume2, VolumeX,
    FolderOpen, Plus, Trash2, ListMusic, Music, Search, Library, PlusCircle,
    Check, X, PlayCircle
} from 'lucide-react';
import { cn } from '../../../lib/utils';

export function MusicPlayerPage() {
    // UI Local Interactive States
    const [newPlaylistName, setNewPlaylistName] = useState('');
    const [showNewPlaylistInput, setShowNewPlaylistInput] = useState(false);
    const [activeAddToPlaylistTrackId, setActiveAddToPlaylistTrackId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    // Global Store States & Actions
    const {
        tracks,
        playlists,
        selectedPlaylistId,
        playlistTracks,
        searchQuery,
        setSearchQuery,
        setSelectedPlaylistId,
        currentTrack,
        isPlaying,
        volume,
        isMuted,
        currentTime,
        duration,
        isShuffle,
        repeatMode,
        audio,
        loadTracks,
        loadPlaylists,
        loadPlaylistTracks,
        playTrack,
        playPause,
        stopTrack,
        nextTrack,
        prevTrack,
        setVolume,
        setIsMuted,
        setCurrentTime,
        setIsShuffle,
        setRepeatMode
    } = useAppStore();

    // Load initial tracks and playlists on mount
    useEffect(() => {
        loadTracks();
        loadPlaylists();
    }, [loadTracks, loadPlaylists]);

    // Directory Picker & Import
    const handleImportFolder = async () => {
        try {
            const selected = await open({
                directory: true,
                multiple: false,
                title: 'Select Music Folder',
            });

            if (!selected) return;

            setLoading(true);
            toast.loading('Scanning folder and extracting tags...', { id: 'import-music' });

            const imported = await invoke<Track[]>('import_music_folder', { folderPath: selected });
            toast.success(`Imported ${imported.length} new tracks successfully!`, { id: 'import-music' });
            
            await loadTracks();
            await loadPlaylists();
        } catch (e: any) {
            console.error(e);
            toast.error(e.message || 'Failed to import folder', { id: 'import-music' });
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteTrack = async (id: string) => {
        try {
            await invoke('delete_track', { trackId: id });
            toast.success('Track removed from library');
            
            // If deleting the current track, stop playback
            if (currentTrack?.id === id) {
                stopTrack();
            }

            await loadTracks();
            await loadPlaylists();
        } catch (e) {
            toast.error('Failed to delete track');
        }
    };

    // Playlist CRUD
    const handleCreatePlaylist = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newPlaylistName.trim()) return;

        try {
            await invoke('create_playlist', { name: newPlaylistName.trim() });
            setNewPlaylistName('');
            setShowNewPlaylistInput(false);
            await loadPlaylists();
            toast.success(`Playlist "${newPlaylistName.trim()}" created`);
        } catch (e) {
            toast.error('Failed to create playlist');
        }
    };

    const handleDeletePlaylist = async (playlistId: string, name: string) => {
        try {
            await invoke('delete_playlist', { playlistId });
            if (selectedPlaylistId === playlistId) {
                setSelectedPlaylistId('all');
            }
            await loadPlaylists();
            toast.success(`Playlist "${name}" deleted`);
        } catch (e) {
            toast.error('Failed to delete playlist');
        }
    };

    const handleAddTrackToPlaylist = async (playlistId: string, trackId: string) => {
        try {
            await invoke('add_track_to_playlist', { playlistId, trackId });
            toast.success('Track added to playlist');
            await loadPlaylists(); // Refresh count
            if (selectedPlaylistId === playlistId) {
                await loadPlaylistTracks(playlistId);
            }
            setActiveAddToPlaylistTrackId(null);
        } catch (e) {
            toast.error('Failed to add track to playlist');
        }
    };

    const handleRemoveTrackFromPlaylist = async (playlistId: string, trackId: string) => {
        try {
            await invoke('remove_track_from_playlist', { playlistId, trackId });
            await loadPlaylists();
            await loadPlaylistTracks(playlistId);
            toast.success('Track removed from playlist');
        } catch (e) {
            toast.error('Failed to remove track');
        }
    };

    const formatTime = (seconds: number) => {
        if (isNaN(seconds) || seconds === null) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    // Computed filters
    const activeTracksList = selectedPlaylistId === 'all' ? tracks : playlistTracks;
    
    const filteredTracks = activeTracksList.filter(track => {
        const query = searchQuery.toLowerCase();
        return (
            track.title.toLowerCase().includes(query) ||
            (track.artist && track.artist.toLowerCase().includes(query)) ||
            (track.album && track.album.toLowerCase().includes(query))
        );
    });

    const activePlaylistName = selectedPlaylistId === 'all'
        ? 'All Tracks'
        : playlists.find(p => p.id === selectedPlaylistId)?.name || 'Playlist';

    return (
        <div className="flex h-full w-full bg-midnight overflow-hidden relative">

            {/* LEFT MUSIC SIDEBAR */}
            <div className="w-60 border-r border-glass-border bg-obsidian/40 flex flex-col h-full shrink-0">
                <div className="p-4 flex flex-col gap-4 border-b border-glass-border">
                    <div className="flex items-center gap-2 text-pearl">
                        <Library size={18} className="text-emerald-400" />
                        <span className="font-display font-bold text-sm tracking-wide">Library</span>
                    </div>

                    <button
                        onClick={handleImportFolder}
                        disabled={loading}
                        className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 text-xs font-bold transition-all cursor-pointer"
                    >
                        <FolderOpen size={14} />
                        Import Music
                    </button>
                </div>

                {/* Library Views list */}
                <div className="p-3 border-b border-glass-border">
                    <button
                        onClick={() => setSelectedPlaylistId('all')}
                        className={cn(
                            "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer",
                            selectedPlaylistId === 'all' ? "bg-white/5 text-pearl font-bold" : "text-ash hover:text-pearl"
                        )}
                    >
                        <Music size={14} />
                        All Tracks
                        <span className="ml-auto text-[10px] opacity-60 font-mono">{tracks.length}</span>
                    </button>
                </div>

                {/* Playlists Header */}
                <div className="p-3 flex items-center justify-between text-ash uppercase text-[10px] font-bold tracking-wider">
                    <span>Playlists</span>
                    <button 
                        onClick={() => setShowNewPlaylistInput(!showNewPlaylistInput)}
                        className="hover:text-pearl transition"
                    >
                        <PlusCircle size={14} />
                    </button>
                </div>

                {/* Create Playlist Inline Form */}
                {showNewPlaylistInput && (
                    <form onSubmit={handleCreatePlaylist} className="px-3 pb-3 flex gap-2">
                        <input
                            type="text"
                            placeholder="Playlist name..."
                            autoFocus
                            value={newPlaylistName}
                            onChange={e => setNewPlaylistName(e.target.value)}
                            className="flex-1 input-cothon !py-1 !px-2 text-xs"
                        />
                        <button type="submit" className="p-1 bg-emerald-500 hover:bg-emerald-600 text-obsidian rounded transition">
                            <Check size={12} />
                        </button>
                        <button type="button" onClick={() => setShowNewPlaylistInput(false)} className="p-1 bg-white/5 hover:bg-white/10 text-ash rounded transition">
                            <X size={12} />
                        </button>
                    </form>
                )}

                {/* Playlists Scroll Area */}
                <div className="flex-1 overflow-y-auto p-2 pb-20 space-y-1 scrollbar-thin">
                    {playlists.map(pl => (
                        <div
                            key={pl.id}
                            className={cn(
                                "group w-full flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer",
                                selectedPlaylistId === pl.id ? "bg-white/5 text-pearl font-bold" : "text-ash hover:text-pearl hover:bg-white/5"
                            )}
                            onClick={() => setSelectedPlaylistId(pl.id)}
                        >
                            <div className="flex items-center gap-2 truncate">
                                <ListMusic size={14} className="shrink-0 text-emerald-400" />
                                <span className="truncate">{pl.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-[9px] opacity-50 group-hover:hidden font-mono">{pl.tracksCount}</span>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeletePlaylist(pl.id, pl.name);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-400 transition"
                                >
                                    <Trash2 size={11} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* MAIN CONTENT AREA */}
            <div className="flex-1 flex flex-col h-full overflow-hidden">
                {/* Header view controls */}
                <div className="px-6 py-4 border-b border-glass-border flex items-center justify-between shrink-0 bg-glass-panel">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                            <Music size={18} className="text-emerald-400" />
                        </div>
                        <div>
                            <h1 className="font-display font-bold text-lg text-pearl">{activePlaylistName}</h1>
                            <p className="text-xs text-ash">
                                {filteredTracks.length} song{filteredTracks.length !== 1 && 's'} in this list
                            </p>
                        </div>
                    </div>

                    {/* Filter bar */}
                    <div className="relative w-48 sm:w-60">
                        <Search size={13} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ash" />
                        <input
                            type="text"
                            placeholder="Filter library..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full input-cothon !py-1.5 !pl-9 text-xs"
                        />
                    </div>
                </div>

                {/* TRACKS LIST */}
                <div className="flex-1 overflow-y-auto px-6 pt-4 pb-20 scrollbar-thin">
                    {filteredTracks.length === 0 ? (
                        <div className="text-center py-20 flex flex-col items-center justify-center gap-3">
                            <Music size={36} className="text-ash/40 animate-pulse" />
                            <h3 className="text-sm font-semibold text-pearl">No audio files found</h3>
                            <p className="text-xs text-ash max-w-xs leading-normal">
                                Click "Import Music" on the left and select folders containing `.mp3` files to populate your library.
                            </p>
                        </div>
                    ) : (
                        <div className="w-full border-collapse">
                            {/* Header row */}
                            <div className="grid grid-cols-12 gap-3 px-3 py-2 text-[10px] font-bold text-ash uppercase border-b border-glass-border/40 mb-2">
                                <div className="col-span-1 text-center">#</div>
                                <div className="col-span-5">Title</div>
                                <div className="col-span-3">Album</div>
                                <div className="col-span-2 text-center">Duration</div>
                                <div className="col-span-1"></div>
                            </div>

                            {/* Songs rows */}
                            <div className="space-y-1">
                                {filteredTracks.map((track, i) => {
                                    const isCurrent = currentTrack?.id === track.id;
                                    return (
                                        <div
                                            key={track.id}
                                            onDoubleClick={() => playTrack(track)}
                                            className={cn(
                                                "grid grid-cols-12 gap-3 items-center px-3 py-2 rounded-xl border border-transparent transition-all duration-150 group cursor-pointer",
                                                isCurrent
                                                    ? "bg-emerald-500/5 border-emerald-500/10 text-emerald-400"
                                                    : "hover:bg-white/5 hover:border-glass-border text-ash hover:text-pearl"
                                            )}
                                        >
                                            <div className="col-span-1 flex items-center justify-center text-xs font-mono font-medium">
                                                {/* Hover play button */}
                                                <button
                                                    onClick={() => playTrack(track)}
                                                    className="group-hover:hidden w-6 text-center"
                                                >
                                                    {isCurrent && isPlaying ? (
                                                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
                                                    ) : (
                                                        i + 1
                                                    )}
                                                </button>
                                                <button
                                                    onClick={() => playTrack(track)}
                                                    className="hidden group-hover:flex items-center justify-center text-emerald-400 hover:scale-110 transition"
                                                >
                                                    <PlayCircle size={16} />
                                                </button>
                                            </div>

                                            {/* Track details (Artwork, title, artist) */}
                                            <div className="col-span-5 flex items-center gap-3">
                                                {track.coverUrl ? (
                                                    <img
                                                        src={track.coverUrl}
                                                        alt={track.title}
                                                        className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-9 h-9 rounded-lg bg-black/40 border border-glass-border flex items-center justify-center text-ash shrink-0">
                                                        <Music size={14} />
                                                    </div>
                                                )}
                                                <div className="truncate text-left">
                                                    <p className={cn("text-xs font-bold truncate", isCurrent ? "text-emerald-400" : "text-pearl")}>
                                                        {track.title}
                                                    </p>
                                                    <p className="text-[10px] text-ash/80 truncate mt-0.5">
                                                        {track.artist || 'Unknown Artist'}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Album */}
                                            <div className="col-span-3 text-xs truncate text-left">
                                                {track.album || 'Unknown Album'}
                                            </div>

                                            {/* Duration */}
                                            <div className="col-span-2 text-center text-xs font-mono">
                                                {track.duration ? formatTime(track.duration) : '0:00'}
                                            </div>

                                            {/* Actions */}
                                            <div className="col-span-1 flex items-center justify-end gap-1.5 relative">
                                                {/* Playlist Quick Add Dropdown */}
                                                {activeAddToPlaylistTrackId === track.id && (
                                                    <div className="absolute right-8 bottom-0 z-50 w-44 bg-obsidian border border-glass-border rounded-xl p-2 shadow-2xl flex flex-col gap-1 text-left">
                                                        <div className="px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-ash border-b border-glass-border/40">Add to Playlist</div>
                                                        <div className="max-h-28 overflow-y-auto scrollbar-thin py-1 space-y-0.5">
                                                            {playlists.map(pl => (
                                                                <button
                                                                    key={pl.id}
                                                                    onClick={() => handleAddTrackToPlaylist(pl.id, track.id)}
                                                                    className="w-full text-left text-xs px-2 py-1 rounded hover:bg-emerald-500/10 hover:text-emerald-400 transition"
                                                                >
                                                                    {pl.name}
                                                                </button>
                                                            ))}
                                                        </div>
                                                        <button
                                                            onClick={() => setActiveAddToPlaylistTrackId(null)}
                                                            className="w-full text-center text-[10px] py-1 border-t border-glass-border/30 hover:text-red-400 mt-0.5"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                )}

                                                <button
                                                    onClick={() => setActiveAddToPlaylistTrackId(activeAddToPlaylistTrackId === track.id ? null : track.id)}
                                                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-emerald-400 rounded transition"
                                                    title="Add to playlist"
                                                >
                                                    <Plus size={13} />
                                                </button>

                                                {selectedPlaylistId === 'all' ? (
                                                    <button
                                                        onClick={() => handleDeleteTrack(track.id)}
                                                        className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400 rounded transition"
                                                        title="Remove from library"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => handleRemoveTrackFromPlaylist(selectedPlaylistId, track.id)}
                                                        className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400 rounded transition"
                                                        title="Remove from playlist"
                                                    >
                                                        <X size={13} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* BOTTOM PLAYBACK MEDIA BAR */}
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-obsidian/95 border-t border-glass-border flex items-center justify-between px-6 z-40 backdrop-blur-md">
                {/* Left Side: Track Info */}
                <div className="w-1/3 flex items-center gap-3">
                    {currentTrack ? (
                        <>
                            {currentTrack.coverUrl ? (
                                <img
                                    src={currentTrack.coverUrl}
                                    alt={currentTrack.title}
                                    className="w-10 h-10 rounded-lg object-cover border border-white/10 shrink-0 shadow-lg"
                                />
                            ) : (
                                <div className="w-10 h-10 rounded-lg bg-black/40 border border-glass-border flex items-center justify-center text-ash shrink-0 shadow-lg">
                                    <Music size={16} />
                                </div>
                            )}
                            <div className="min-w-0 text-left">
                                <p className="text-xs font-bold text-pearl truncate leading-tight" title={currentTrack.title}>
                                    {currentTrack.title}
                                </p>
                                <p className="text-[10px] text-ash/85 truncate mt-0.5" title={currentTrack.artist || 'Unknown Artist'}>
                                    {currentTrack.artist || 'Unknown Artist'}
                                </p>
                            </div>
                        </>
                    ) : (
                        <div className="flex items-center gap-2.5 text-ash/40">
                            <div className="w-10 h-10 rounded-lg border border-glass-border/30 bg-white/5 flex items-center justify-center shrink-0">
                                <Music size={16} />
                            </div>
                            <span className="text-[11px] font-medium italic">No song loaded</span>
                        </div>
                    )}
                </div>

                {/* Center Side: Playback Controls */}
                <div className="w-1/3 flex flex-col items-center gap-1.5">
                    {/* Controls Row */}
                    <div className="flex items-center gap-5">
                        <button
                            onClick={() => setIsShuffle(!isShuffle)}
                            className={cn("p-1 transition-colors hover:text-pearl", isShuffle ? "text-emerald-400" : "text-ash")}
                            title="Shuffle"
                        >
                            <Shuffle size={13} />
                        </button>
                        <button
                            onClick={prevTrack}
                            disabled={activeTracksList.length === 0}
                            className="p-1 text-ash hover:text-pearl transition-colors disabled:opacity-40"
                            title="Previous"
                        >
                            <SkipBack size={15} />
                        </button>
                        <button
                            onClick={playPause}
                            className="w-7 h-7 rounded-full bg-emerald-500 text-obsidian flex items-center justify-center hover:scale-105 transition-all shadow-[0_0_12px_rgba(16,185,129,0.3)] cursor-pointer"
                        >
                            {isPlaying ? <Pause size={14} className="fill-current" /> : <Play size={14} className="fill-current translate-x-[1px]" />}
                        </button>
                        <button
                            onClick={nextTrack}
                            disabled={activeTracksList.length === 0}
                            className="p-1 text-ash hover:text-pearl transition-colors disabled:opacity-40"
                            title="Next"
                        >
                            <SkipForward size={15} />
                        </button>
                        <button
                            onClick={() => {
                                setRepeatMode(
                                    repeatMode === 'none' ? 'all' : repeatMode === 'all' ? 'one' : 'none'
                                );
                            }}
                            className={cn(
                                "p-1 transition-colors hover:text-pearl relative",
                                repeatMode !== 'none' ? "text-emerald-400" : "text-ash"
                            )}
                            title={`Repeat Mode: ${repeatMode}`}
                        >
                            <Repeat size={13} />
                            {repeatMode === 'one' && (
                                <span className="absolute -top-0.5 -right-0.5 text-[7px] font-bold leading-none font-mono">1</span>
                            )}
                        </button>
                    </div>

                    {/* Scrub Timeline Row */}
                    <div className="w-full flex items-center gap-2">
                        <span className="text-[10px] font-mono text-ash/80 w-8 text-right">{formatTime(currentTime)}</span>
                        
                        <input
                            type="range"
                            min="0"
                            max={duration || 100}
                            value={currentTime}
                            onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setCurrentTime(val);
                                if (audio) {
                                    audio.currentTime = val;
                                }
                            }}
                            className="flex-1 h-[3px] bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none hover:accent-emerald-400"
                        />

                        <span className="text-[10px] font-mono text-ash/80 w-8 text-left">
                            {currentTrack?.duration ? formatTime(currentTrack.duration) : formatTime(duration)}
                        </span>
                    </div>
                </div>

                {/* Right Side: Volume & Mute */}
                <div className="w-1/3 flex items-center justify-end gap-2.5">
                    <button
                        onClick={() => setIsMuted(!isMuted)}
                        className="p-1 text-ash hover:text-pearl transition-colors"
                        title={isMuted ? "Unmute" : "Mute"}
                    >
                        {isMuted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
                    </button>
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={isMuted ? 0 : volume}
                        onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setVolume(val);
                            setIsMuted(false);
                        }}
                        className="w-20 h-[3px] bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none"
                    />
                </div>
            </div>
        </div>
    );
}
