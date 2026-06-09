import { motion } from 'framer-motion';
import { Play, Pause, Square, Power, Coffee } from 'lucide-react';
import { useAppStore } from '../../../stores';
import { useFocusTimer } from '../hooks/useFocusTimer';
import { FocusSubjectSelector } from './FocusSubjectSelector';
import { cn } from '../../../lib/utils';
import { useEffect } from 'react';

export function FocusTimer() {
    const {
        focusSubjectId, focusStatus, focusDuration, focusTimeRemaining, focusPomodoroCount, setFocusState
    } = useAppStore();

    const { startTimer, pauseTimer, resumeTimer, cancelTimer } = useFocusTimer();

    // Prevent default scrolling when full screen immersive mode is on
    useEffect(() => {
        if (focusStatus === 'running' || focusStatus === 'break') {
            document.body.style.overflow = 'hidden';
            return () => { document.body.style.overflow = 'unset'; };
        }
    }, [focusStatus]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const isBreak = focusStatus === 'break';
    const isRunning = focusStatus === 'running' || focusStatus === 'break';

    // Calculate total seconds for the current phase to draw the ring percentage
    const currentTotalSeconds = isBreak
        ? ((focusPomodoroCount % 4 === 0) ? 15 : 5) * 60
        : focusDuration * 60;

    const progress = 1 - (focusTimeRemaining / currentTotalSeconds);
    const radius = 120;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - progress * circumference;

    const ringColor = isBreak ? '#34d399' : '#f43f5e'; // emerald for break, crimson for focus
    const glowColor = isBreak ? 'rgba(52, 211, 153, 0.4)' : 'rgba(244, 63, 94, 0.4)';

    return (
        <div className={cn(
            "flex flex-col items-center justify-center transition-all duration-700",
            isRunning ? "fixed inset-0 z-50 bg-deep/95 backdrop-blur-md" : "w-full max-w-lg mx-auto py-12"
        )}>
            {isRunning && (
                <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="absolute top-8 text-pearl font-display tracking-widest uppercase text-sm opacity-60 flex items-center gap-2"
                >
                    {isBreak ? <Coffee size={16} /> : <Power size={16} />}
                    {isBreak ? 'Break Time' : 'Deep Focus'}
                    <span className="ml-4 opacity-50 px-2 py-0.5 rounded-full border border-glass-border">
                        #{focusPomodoroCount + (isBreak ? 0 : 1)}
                    </span>
                </motion.div>
            )}

            <div className={cn(
                "relative flex flex-col items-center",
                !isRunning && "glass-surface p-12 rounded-[2rem] border border-glass-border w-full"
            )}>

                {!isRunning && (
                    <div className="mb-10 text-center">
                        <h2 className="text-2xl font-display font-medium text-pearl mb-2">Focus Session</h2>
                        <p className="text-sm text-ash">Select a subject to concentrate on.</p>
                    </div>
                )}

                {!isRunning && (
                    <div className="mb-12 z-10 relative">
                        <FocusSubjectSelector
                            selectedId={focusSubjectId}
                            onChange={(id) => setFocusState({ focusSubjectId: id })}
                            disabled={focusStatus !== 'idle'}
                        />
                    </div>
                )}

                {/* The Timer Ring */}
                <div className={cn(
                    "relative flex items-center justify-center transition-transform duration-700",
                    isRunning ? "scale-125 md:scale-150" : "scale-100"
                )}>
                    {/* SVG Progress Ring */}
                    <svg className="w-72 h-72 -rotate-90 filter drop-shadow-2xl">
                        <circle
                            cx="144" cy="144" r={radius}
                            stroke="currentColor" strokeWidth="6" fill="transparent"
                            className="text-white/5"
                        />
                        <motion.circle
                            cx="144" cy="144" r={radius}
                            stroke={ringColor} strokeWidth="6" fill="transparent"
                            strokeLinecap="round"
                            style={{ filter: `drop-shadow(0 0 16px ${glowColor})` }}
                            initial={{ strokeDashoffset: circumference }}
                            animate={{ strokeDashoffset }}
                            transition={{ duration: 1, ease: 'linear' }}
                            strokeDasharray={circumference}
                        />
                    </svg>

                    {/* Time Text */}
                    <div className="absolute flex flex-col items-center">
                        <motion.span
                            key={focusTimeRemaining}
                            initial={{ scale: 0.95, opacity: 0.8 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className={cn(
                                "font-display font-bold tabular-nums tracking-tight",
                                isRunning ? "text-6xl text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.3)]" : "text-5xl text-pearl"
                            )}
                        >
                            {formatTime(focusTimeRemaining)}
                        </motion.span>
                        {focusStatus === 'paused' && (
                            <span className="text-flame tracking-widest uppercase text-xs mt-2 font-bold animate-pulse">Paused</span>
                        )}
                    </div>
                </div>

                {/* Controls */}
                <div className={cn(
                    "flex items-center gap-4 transition-all duration-700",
                    isRunning ? "mt-24 scale-110" : "mt-12"
                )}>
                    {focusStatus === 'idle' ? (
                        <button
                            onClick={() => startTimer()}
                            disabled={!focusSubjectId}
                            className={cn(
                                "flex items-center gap-2 px-8 py-3 rounded-full font-bold transition-all interactive",
                                focusSubjectId
                                    ? "bg-pearl text-deep shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                                    : "bg-white/10 text-ash cursor-not-allowed"
                            )}
                        >
                            <Play size={18} className="fill-current" />
                            Start Focus
                        </button>
                    ) : (
                        <>
                            {focusStatus === 'running' || focusStatus === 'break' ? (
                                <button
                                    onClick={pauseTimer}
                                    className="w-14 h-14 rounded-full bg-white/10 border border-glass-border flex items-center justify-center text-pearl hover:bg-white/20 transition-colors interactive"
                                >
                                    <Pause size={24} className="fill-current" />
                                </button>
                            ) : focusStatus === 'paused' ? (
                                <button
                                    onClick={resumeTimer}
                                    className="w-14 h-14 rounded-full bg-pearl text-deep shadow-[0_0_15px_rgba(255,255,255,0.3)] flex items-center justify-center transition-all interactive"
                                >
                                    <Play size={24} className="fill-current" />
                                </button>
                            ) : null}

                            <button
                                onClick={cancelTimer}
                                className="w-14 h-14 rounded-full bg-flame/10 border border-flame/30 flex items-center justify-center text-flame transition-colors interactive"
                            >
                                <Square size={20} className="fill-current" />
                            </button>
                        </>
                    )}
                </div>

                {focusStatus === 'idle' && (
                    <div className="mt-6 flex items-center gap-4 text-xs text-ash">
                        <button onClick={() => setFocusState({ focusDuration: 15 })} className={cn("hover:text-pearl transition-colors", focusDuration === 15 && "text-pearl font-bold")}>15m</button>
                        <button onClick={() => setFocusState({ focusDuration: 25 })} className={cn("hover:text-pearl transition-colors", focusDuration === 25 && "text-pearl font-bold")}>25m</button>
                        <button onClick={() => setFocusState({ focusDuration: 50 })} className={cn("hover:text-pearl transition-colors", focusDuration === 50 && "text-pearl font-bold")}>50m</button>
                    </div>
                )}
            </div>
        </div>
    );
}
