import { useState, useEffect, useCallback, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';

export interface HeatmapDay {
    date: string;
    points: number;
}

export interface ActivityDetail {
    id: string;
    date: string;
    subjectId: string | null;
    activityType: string;
    points: number;
    createdAt: string;
}

interface UseStudyActivityResult {
    heatmapDays: HeatmapDay[];
    currentStreak: number;
    bestStreak: number;
    total30d: number;
    isLoading: boolean;
    fetchDetail: (date: string) => Promise<ActivityDetail[]>;
}

function calcStreaks(days: HeatmapDay[]) {
    let current = 0;
    let best = 0;
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];

    // Walk from most recent day backwards
    for (let i = days.length - 1; i >= 0; i--) {
        if (days[i].points > 0) {
            streak++;
            best = Math.max(best, streak);
            // current streak must include today or yesterday
            if (i === days.length - 1 || i === days.length - 2) {
                current = streak;
            }
        } else {
            if (i < days.length - 2) break; // gap found after today+yesterday window
            streak = 0;
        }
    }

    // If today has 0 points, current streak is already broken
    if (days.length > 0 && days[days.length - 1].date === today && days[days.length - 1].points === 0) {
        // Count from yesterday backwards
        streak = 0;
        for (let i = days.length - 2; i >= 0; i--) {
            if (days[i].points > 0) streak++;
            else break;
        }
        current = streak;
    }

    return { currentStreak: current, bestStreak: best };
}

export function useStudyActivity(): UseStudyActivityResult {
    const [heatmapDays, setHeatmapDays] = useState<HeatmapDay[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        invoke<HeatmapDay[]>('get_heatmap_data')
            .then(setHeatmapDays)
            .catch(console.error)
            .finally(() => setIsLoading(false));
    }, []);

    const { currentStreak, bestStreak } = useMemo(() => calcStreaks(heatmapDays), [heatmapDays]);

    const total30d = useMemo(() => {
        const last30 = heatmapDays.slice(-30);
        return last30.reduce((sum, d) => sum + d.points, 0);
    }, [heatmapDays]);

    const fetchDetail = useCallback(async (date: string): Promise<ActivityDetail[]> => {
        try {
            return await invoke<ActivityDetail[]>('get_activity_detail', { date });
        } catch {
            return [];
        }
    }, []);

    return { heatmapDays, currentStreak, bestStreak, total30d, isLoading, fetchDetail };
}
