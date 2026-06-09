import { useEffect, useRef } from 'react';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import { useAppStore } from '../../../stores';
import { tauriApi } from '../../../services/tauriApi';

export function useGlobalFocusTicker() {
    const {
        focusStatus,
        setFocusState
    } = useAppStore();

    const intervalRef = useRef<number | null>(null);

    // Precise ticker
    useEffect(() => {
        if (focusStatus === 'running' || focusStatus === 'break') {
            intervalRef.current = window.setInterval(() => {
                useAppStore.setState((state) => {
                    const newTime = state.focusTimeRemaining - 1;

                    if (newTime <= 0) {
                        handleTimerComplete(state, setFocusState);
                        return { focusTimeRemaining: 0 };
                    }

                    return { focusTimeRemaining: newTime };
                });
            }, 1000);
        } else {
            if (intervalRef.current) clearInterval(intervalRef.current);
        }

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [focusStatus, setFocusState]);

    const notify = async (title: string, body: string) => {
        let permissionGranted = await isPermissionGranted();
        if (!permissionGranted) {
            const permission = await requestPermission();
            permissionGranted = permission === 'granted';
        }
        if (permissionGranted) {
            sendNotification({ title, body });
        }
    };

    const handleTimerComplete = async (currentState: any, setState: any) => {
        if (intervalRef.current) clearInterval(intervalRef.current);

        if (currentState.focusStatus === 'running') {
            const prevId = currentState.focusSessionId;
            if (prevId) {
                await tauriApi.focus.finishSession(prevId, 'completed').catch(console.error);
            }

            const newCount = currentState.focusPomodoroCount + 1;
            const isLongBreak = newCount % 4 === 0;
            const breakTime = isLongBreak ? 15 : 5;

            notify('Focus Session Complete', `Time for a ${breakTime}-minute break!`);

            setState({
                focusStatus: 'break',
                focusTimeRemaining: breakTime * 60,
                focusPomodoroCount: newCount,
                focusSessionId: null
            });
        } else if (currentState.focusStatus === 'break') {
            notify('Break Complete', 'Ready for another focus session?');
            setState({
                focusStatus: 'idle',
                focusTimeRemaining: currentState.focusDuration * 60,
            });
        }
    };
}

export function useFocusTimer() {
    const {
        focusSessionId, focusSubjectId, focusStatus, focusDuration,
        setFocusState, resetFocus
    } = useAppStore();

    const startTimer = async (subjectId?: string) => {
        if (focusStatus !== 'idle') return;

        const subjId = subjectId || focusSubjectId;
        if (!subjId) return;

        try {
            const sessionId = await tauriApi.focus.startSession(subjId, focusDuration);
            setFocusState({
                focusStatus: 'running',
                focusSubjectId: subjId,
                focusSessionId: sessionId,
                focusTimeRemaining: focusDuration * 60,
            });
        } catch (e) {
            console.error('Failed to start session', e);
        }
    };

    const pauseTimer = () => {
        if (focusStatus === 'running' || focusStatus === 'break') {
            setFocusState({ focusStatus: 'paused' });
        }
    };

    const resumeTimer = () => {
        if (focusStatus === 'paused') {
            const prevStatus = focusSessionId ? 'running' : 'break';
            setFocusState({ focusStatus: prevStatus });
        }
    };

    const cancelTimer = async () => {
        if (focusSessionId) {
            await tauriApi.focus.finishSession(focusSessionId, 'cancelled').catch(console.error);
        }
        resetFocus();
    };

    return {
        startTimer,
        pauseTimer,
        resumeTimer,
        cancelTimer,
    };
}
