export type MangaStatus = 'READING' | 'COMPLETED' | 'PAUSED' | 'DROPPED' | 'PLAN_TO_READ';

export interface Manga {
    id: string;
    malId: number;
    title: string;
    titleJapanese: string | null;
    synopsis: string | null;
    coverUrl: string | null;
    coverLocalPath: string | null;
    status: MangaStatus;
    totalChapters: number | null;
    totalVolumes: number | null;
    currentChapter: number;
    currentVolume: number;
    rating: number | null;
    genres: string | null;   // JSON array stored as string
    publishStatus: string | null;
    notes: string | null;
    lastSyncedAt: string | null;
    createdAt: string;
    updatedAt: string;
    dropDay: string | null;
}

export interface MangaInput {
    malId: number;
    title: string;
    titleJapanese: string | null;
    synopsis: string | null;
    coverUrl: string | null;
    status: MangaStatus;
    totalChapters: number | null;
    totalVolumes: number | null;
    genres: string | null;
    publishStatus: string | null;
    dropDay: string | null;
}
