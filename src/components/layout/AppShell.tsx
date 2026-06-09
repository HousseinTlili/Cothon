import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { Toaster } from 'sonner';
import { useGlobalFocusTicker } from '../../features/focus/hooks/useFocusTimer';
import { TitleBar } from './TitleBar';
import { CommandPalette } from '../CommandPalette';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../../stores';
import { convertFileSrc } from '@tauri-apps/api/core';

interface AppShellProps {
    children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
    // Run the global focus interval ticker here so it never pauses during navigation
    useGlobalFocusTicker();

    const { commandOpen, openCommandPalette, closeCommandPalette } = useAppStore();

    // Global audio playback sync
    const currentTrack = useAppStore(s => s.currentTrack);
    const isPlaying = useAppStore(s => s.isPlaying);
    const volume = useAppStore(s => s.volume);
    const isMuted = useAppStore(s => s.isMuted);
    const repeatMode = useAppStore(s => s.repeatMode);
    const setIsPlaying = useAppStore(s => s.setIsPlaying);
    const setCurrentTime = useAppStore(s => s.setCurrentTime);
    const setDuration = useAppStore(s => s.setDuration);
    const nextTrack = useAppStore(s => s.nextTrack);
    const setAudio = useAppStore(s => s.setAudio);

    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Sync play/pause
    useEffect(() => {
        if (!audioRef.current) return;
        if (isPlaying && currentTrack) {
            audioRef.current.play().catch((err) => {
                console.error("Playback failed:", err);
                setIsPlaying(false);
            });
        } else {
            audioRef.current.pause();
        }
    }, [isPlaying, currentTrack, setIsPlaying]);

    // Sync volume/mute
    useEffect(() => {
        if (!audioRef.current) return;
        audioRef.current.volume = isMuted ? 0 : volume;
    }, [volume, isMuted]);

    // Sync DOM audio element reference to Zustand store
    useEffect(() => {
        setAudio(audioRef.current);
    }, [currentTrack, setAudio]);

    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "k") {
                e.preventDefault();
                commandOpen ? closeCommandPalette() : openCommandPalette();
            }
        };
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [commandOpen, openCommandPalette, closeCommandPalette]);

    return (
        <>
            <CommandPalette />
            {/* Ambient Background Canvas */}
            <div className="canvas" />

            {/* SVG Gradient Defs for rings/charts */}
            <svg style={{ width: 0, height: 0, position: 'absolute' }} aria-hidden="true">
                <defs>
                    <linearGradient id="timerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#4f46e5" />
                        <stop offset="100%" stopColor="#818cf8" />
                    </linearGradient>
                    <linearGradient id="rGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#4f46e5" />
                        <stop offset="100%" stopColor="#818cf8" />
                    </linearGradient>
                </defs>
            </svg>

            {/* Hidden Audio Engine */}
            {currentTrack && (
                <audio
                    ref={audioRef}
                    src={convertFileSrc(currentTrack.filePath)}
                    onTimeUpdate={() => {
                        if (audioRef.current) {
                            setCurrentTime(audioRef.current.currentTime);
                        }
                    }}
                    onLoadedMetadata={() => {
                        if (audioRef.current) {
                            setDuration(audioRef.current.duration);
                        }
                    }}
                    onEnded={() => {
                        if (repeatMode === 'one') {
                            if (audioRef.current) {
                                audioRef.current.currentTime = 0;
                                audioRef.current.play().catch(console.error);
                            }
                            setCurrentTime(0);
                        } else {
                            nextTrack();
                        }
                    }}
                />
            )}

            <div className="flex flex-col h-screen w-screen text-pearl font-sans overflow-hidden relative z-[1]">
                {/* TitleBar */}
                <TitleBar />

                {/* Main Body */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Fixed Sidebar */}
                    <Sidebar />

                    {/* Main Content Area */}
                    <div className="flex-1 flex flex-col min-w-0">
                        <TopBar />
                        <div className="flex-1 min-h-0 relative z-0 flex flex-col">
                            {children}
                        </div>
                    </div>
                </div>

                <Toaster
                    position="bottom-right"
                    toastOptions={{
                        style: {
                            background: "rgba(13, 11, 18, 0.95)",
                            backdropFilter: "blur(20px)",
                            border: "1px solid rgba(255,255,255,0.07)",
                            color: "#f0ece8",
                            fontFamily: "'Outfit', sans-serif",
                            borderRadius: "10px",
                        },
                    }}
                />
            </div>
        </>
    );
}

