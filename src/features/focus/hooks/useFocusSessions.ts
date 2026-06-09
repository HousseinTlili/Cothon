import { useState, useCallback, useEffect } from 'react';
import { FocusSession } from '../focus.types';
import { tauriApi } from '../../../services/tauriApi';

export function useFocusSessions() {
    const [sessions, setSessions] = useState<FocusSession[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const loadHistory = useCallback(async () => {
        try {
            setIsLoading(true);
            const data = await tauriApi.focus.getHistory();
            setSessions(data);
        } catch (error) {
            console.error('Failed to load focus history', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    return {
        sessions,
        isLoading,
        refresh: loadHistory
    };
}
