import { StateCreator } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface Track {
    id: string;
    title: string;
    artist: string | null;
    album: string | null;
    duration: number | null; // in seconds
    filePath: string;
    coverUrl: string | null; // base64 string
    createdAt: string;
}

export interface Playlist {
    id: string;
    name: string;
    createdAt: string;
    tracksCount: number;
}

export interface MusicSlice {
    // Media Library State
    tracks: Track[];
    playlists: Playlist[];
    selectedPlaylistId: string | 'all';
    playlistTracks: Track[];
    isLoadingMusic: boolean;
    searchQuery: string;

    // Playback State
    currentTrack: Track | null;
    isPlaying: boolean;
    volume: number;
    isMuted: boolean;
    currentTime: number;
    duration: number;
    isShuffle: boolean;
    repeatMode: 'none' | 'all' | 'one';
    audio: HTMLAudioElement | null;

    // Actions
    setSearchQuery: (query: string) => void;
    setSelectedPlaylistId: (id: string | 'all') => void;
    setCurrentTrack: (track: Track | null) => void;
    setIsPlaying: (isPlaying: boolean) => void;
    setVolume: (volume: number) => void;
    setIsMuted: (isMuted: boolean) => void;
    setCurrentTime: (time: number) => void;
    setDuration: (duration: number) => void;
    setIsShuffle: (isShuffle: boolean) => void;
    setRepeatMode: (mode: 'none' | 'all' | 'one') => void;
    setAudio: (audio: HTMLAudioElement | null) => void;


    // Async Operations
    loadTracks: () => Promise<void>;
    loadPlaylists: () => Promise<void>;
    loadPlaylistTracks: (playlistId: string) => Promise<void>;
    
    // Playback Controls
    playTrack: (track: Track) => void;
    playPause: () => void;
    stopTrack: () => void;
    nextTrack: () => void;
    prevTrack: () => void;

    // Helper to get active track list based on selected view & search
    getActiveTracksList: () => Track[];
}

export const createMusicSlice: StateCreator<MusicSlice, [], [], MusicSlice> = (set, get) => ({
    // Initial State
    tracks: [],
    playlists: [],
    selectedPlaylistId: 'all',
    playlistTracks: [],
    isLoadingMusic: false,
    searchQuery: '',

    currentTrack: null,
    isPlaying: false,
    volume: 0.8,
    isMuted: false,
    currentTime: 0,
    duration: 0,
    isShuffle: false,
    repeatMode: 'none',
    audio: null,

    // Simple Setters
    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setSelectedPlaylistId: (selectedPlaylistId) => {
        set({ selectedPlaylistId });
        if (selectedPlaylistId !== 'all') {
            get().loadPlaylistTracks(selectedPlaylistId);
        }
    },
    setCurrentTrack: (currentTrack) => set({ currentTrack, currentTime: 0 }),
    setIsPlaying: (isPlaying) => set({ isPlaying }),
    setVolume: (volume) => set({ volume }),
    setIsMuted: (isMuted) => set({ isMuted }),
    setCurrentTime: (currentTime) => set({ currentTime }),
    setDuration: (duration) => set({ duration }),
    setIsShuffle: (isShuffle) => set({ isShuffle }),
    setRepeatMode: (repeatMode) => set({ repeatMode }),
    setAudio: (audio) => {
        if (get().audio !== audio) {
            set({ audio });
        }
    },

    // Async data loading
    loadTracks: async () => {
        set({ isLoadingMusic: true });
        try {
            const list = await invoke<Track[]>('get_tracks');
            set({ tracks: list });
        } catch (e) {
            console.error('Failed to load tracks:', e);
        } finally {
            set({ isLoadingMusic: false });
        }
    },

    loadPlaylists: async () => {
        try {
            const list = await invoke<Playlist[]>('get_playlists');
            set({ playlists: list });
        } catch (e) {
            console.error('Failed to load playlists:', e);
        }
    },

    loadPlaylistTracks: async (playlistId: string) => {
        try {
            const list = await invoke<Track[]>('get_playlist_tracks', { playlistId });
            set({ playlistTracks: list });
        } catch (e) {
            console.error('Failed to load playlist tracks:', e);
        }
    },

    // Playback control implementations
    getActiveTracksList: () => {
        const { selectedPlaylistId, tracks, playlistTracks, searchQuery } = get();
        const baseList = selectedPlaylistId === 'all' ? tracks : playlistTracks;
        if (!searchQuery.trim()) return baseList;
        const query = searchQuery.toLowerCase();
        return baseList.filter(t => 
            t.title.toLowerCase().includes(query) ||
            (t.artist && t.artist.toLowerCase().includes(query)) ||
            (t.album && t.album.toLowerCase().includes(query))
        );
    },

    playTrack: (track) => {
        set({ currentTrack: track, isPlaying: true, currentTime: 0 });
    },

    playPause: () => {
        const { currentTrack, isPlaying, getActiveTracksList } = get();
        if (!currentTrack) {
            const list = getActiveTracksList();
            if (list.length > 0) {
                set({ currentTrack: list[0], isPlaying: true, currentTime: 0 });
            }
        } else {
            set({ isPlaying: !isPlaying });
        }
    },

    stopTrack: () => {
        set({ isPlaying: false, currentTrack: null, currentTime: 0 });
    },

    nextTrack: () => {
        const { currentTrack, isShuffle, repeatMode, getActiveTracksList } = get();
        const list = getActiveTracksList();
        if (list.length === 0) return;

        if (isShuffle) {
            const randIndex = Math.floor(Math.random() * list.length);
            set({ currentTrack: list[randIndex], currentTime: 0, isPlaying: true });
        } else {
            const currentIndex = list.findIndex(t => t.id === currentTrack?.id);
            if (currentIndex === -1) {
                set({ currentTrack: list[0], currentTime: 0, isPlaying: true });
            } else {
                const nextIndex = currentIndex + 1;
                if (nextIndex < list.length) {
                    set({ currentTrack: list[nextIndex], currentTime: 0, isPlaying: true });
                } else if (repeatMode === 'all') {
                    set({ currentTrack: list[0], currentTime: 0, isPlaying: true });
                } else {
                    set({ isPlaying: false });
                }
            }
        }
    },

    prevTrack: () => {
        const { currentTrack, repeatMode, getActiveTracksList } = get();
        const list = getActiveTracksList();
        if (list.length === 0) return;

        const currentIndex = list.findIndex(t => t.id === currentTrack?.id);
        if (currentIndex === -1) {
            set({ currentTrack: list[0], currentTime: 0, isPlaying: true });
        } else {
            const prevIndex = currentIndex - 1;
            if (prevIndex >= 0) {
                set({ currentTrack: list[prevIndex], currentTime: 0, isPlaying: true });
            } else if (repeatMode === 'all') {
                set({ currentTrack: list[list.length - 1], currentTime: 0, isPlaying: true });
            } else {
                // Will restart the track in the audio element listener
                set({ currentTime: 0 });
            }
        }
    }
});
