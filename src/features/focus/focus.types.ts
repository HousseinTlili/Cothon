export type FocusStatus = 'idle' | 'running' | 'paused' | 'break';

export interface FocusSession {
    id: string;
    subjectId: string;
    duration: number; // in minutes
    startedAt: string;
    completedAt: string | null;
    status: 'active' | 'completed' | 'cancelled';
}

export interface FocusSessionInput {
    subjectId: string;
    duration: number;
}
