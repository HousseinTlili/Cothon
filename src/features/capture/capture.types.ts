export type CaptureType = 'inbox' | 'task' | 'event' | 'note' | 'revision';

export interface CaptureItem {
    id: string;
    text: string;
    type: CaptureType;
    createdAt: string;
    triaged: boolean;
}

export interface CaptureInput {
    text: string;
    type: CaptureType;
}
