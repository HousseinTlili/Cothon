export type AnimeStatus = 'WATCHING' | 'COMPLETED' | 'PAUSED' | 'DROPPED' | 'PLAN_TO_WATCH';

export interface Anime {
    id: string;
    malId: number | null;
    title: string;
    titleJapanese: string | null;
    synopsis: string | null;
    coverUrl: string | null;
    status: AnimeStatus;
    totalEpisodes: number | null;
    currentEpisode: number;
    rating: number | null;
    genres: string | null;
    publishStatus: string | null;
    dropDay: string | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface AnimeInput {
    malId: number | null;
    title: string;
    titleJapanese: string | null;
    synopsis: string | null;
    coverUrl: string | null;
    status: AnimeStatus;
    totalEpisodes: number | null;
    genres: string | null;
    publishStatus: string | null;
    dropDay: string | null;
}
