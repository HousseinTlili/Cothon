export type SeriesStatus = 'WATCHING' | 'COMPLETED' | 'PAUSED' | 'DROPPED' | 'PLAN_TO_WATCH';

export interface Series {
    id: string;
    tvmazeId: number | null;
    title: string;
    synopsis: string | null;
    coverUrl: string | null;
    status: SeriesStatus;
    totalEpisodes: number | null;
    currentEpisode: number;
    currentSeason: number;
    rating: number | null;
    genres: string | null;
    network: string | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface SeriesInput {
    tvmazeId: number | null;
    title: string;
    synopsis: string | null;
    coverUrl: string | null;
    status: SeriesStatus;
    totalEpisodes: number | null;
    genres: string | null;
    network: string | null;
}
