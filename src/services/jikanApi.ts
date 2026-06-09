/**
 * Jikan API v4 service — MAL unofficial REST API
 * Rate limit: 3 req/s. We implement a simple token-bucket style limiter.
 */

const BASE_URL = 'https://api.jikan.moe/v4';

let lastRequestTime = 0;
const MIN_INTERVAL_MS = 350;

async function rateLimitedFetch(url: string): Promise<Response> {
    const now = Date.now();
    const elapsed = now - lastRequestTime;
    if (elapsed < MIN_INTERVAL_MS) {
        await new Promise((r) => setTimeout(r, MIN_INTERVAL_MS - elapsed));
    }
    lastRequestTime = Date.now();
    return fetch(url);
}

export type MangaType = 'manga' | 'manhwa' | 'manhua' | 'novel' | 'oneshot' | 'doujin' | 'webtoon';
export type AnimeType = 'tv' | 'movie' | 'ova' | 'special' | 'ona' | 'music';

export interface JikanManga {
    mal_id: number;
    url: string;
    title: string;
    title_japanese: string | null;
    synopsis: string | null;
    images: { jpg: { image_url: string; large_image_url: string } };
    status: string;
    type: string | null;
    chapters: number | null;
    volumes: number | null;
    score: number | null;
    scored_by: number | null;
    rank: number | null;
    popularity: number | null;
    genres: { mal_id: number; name: string }[];
    explicit_genres: { mal_id: number; name: string }[];
    themes: { mal_id: number; name: string }[];
    demographics: { mal_id: number; name: string }[];
    authors: { name: string }[];
    publishing: boolean;
}

export interface JikanAnime {
    mal_id: number;
    url: string;
    title: string;
    title_japanese: string | null;
    synopsis: string | null;
    images: { jpg: { image_url: string; large_image_url: string } };
    status: string;
    type: string | null;
    episodes: number | null;
    score: number | null;
    scored_by: number | null;
    rank: number | null;
    popularity: number | null;
    genres: { mal_id: number; name: string }[];
    explicit_genres: { mal_id: number; name: string }[];
    themes: { mal_id: number; name: string }[];
    demographics: { mal_id: number; name: string }[];
    airing: boolean;
    broadcast: { day: string | null; time: string | null; timezone: string | null; string: string | null } | null;
}

export interface JikanSearchResult {
    data: JikanManga[];
    pagination: { has_next_page: boolean; current_page: number };
}

export interface JikanAnimeSearchResult {
    data: JikanAnime[];
    pagination: { has_next_page: boolean; current_page: number };
}

export interface SearchFilters {
    type?: MangaType | AnimeType;
    genres?: number[];
    sfw?: boolean;
    minScore?: number;
    page?: number;
}

export const POPULAR_GENRES: { id: number; name: string }[] = [
    { id: 1, name: 'Action' },
    { id: 2, name: 'Adventure' },
    { id: 4, name: 'Comedy' },
    { id: 8, name: 'Drama' },
    { id: 10, name: 'Fantasy' },
    { id: 14, name: 'Horror' },
    { id: 22, name: 'Romance' },
    { id: 24, name: 'Sci-Fi' },
    { id: 27, name: 'Shounen' },
    { id: 42, name: 'Seinen' },
    { id: 25, name: 'Shoujo' },
    { id: 37, name: 'Supernatural' },
    { id: 7, name: 'Mystery' },
    { id: 40, name: 'Psychological' },
    { id: 36, name: 'Slice of Life' },
    { id: 44, name: 'Sports' },
];

export const jikanApi = {
    searchManga: async (query: string, filters: SearchFilters = {}): Promise<JikanSearchResult> => {
        const params = new URLSearchParams({ limit: '24', order_by: 'popularity', sort: 'asc' });
        if (query.trim()) params.set('q', query.trim());
        if (filters.page && filters.page > 1) params.set('page', String(filters.page));
        if (filters.type) params.set('type', filters.type);
        if (filters.genres && filters.genres.length > 0) params.set('genres', filters.genres.join(','));
        // Only send sfw=true to filter adult content — never send sfw=false (invalid on Jikan v4)
        if (filters.sfw === true) params.set('sfw', 'true');
        if (filters.minScore) params.set('min_score', String(filters.minScore));

        const url = `${BASE_URL}/manga?${params.toString()}`;
        const res = await rateLimitedFetch(url);
        if (!res.ok) throw new Error(`Jikan API error: ${res.status}`);
        return res.json();
    },

    getManga: async (malId: number): Promise<{ data: JikanManga }> => {
        const url = `${BASE_URL}/manga/${malId}`;
        const res = await rateLimitedFetch(url);
        if (!res.ok) throw new Error(`Jikan API error: ${res.status}`);
        return res.json();
    },

    getTopManga: async (page = 1): Promise<JikanSearchResult> => {
        const url = `${BASE_URL}/top/manga?page=${page}&limit=24`;
        const res = await rateLimitedFetch(url);
        if (!res.ok) throw new Error(`Jikan API error: ${res.status}`);
        return res.json();
    },

    searchAnime: async (query: string, filters: SearchFilters = {}): Promise<JikanAnimeSearchResult> => {
        const params = new URLSearchParams({ limit: '24', order_by: 'popularity', sort: 'asc' });
        if (query.trim()) params.set('q', query.trim());
        if (filters.page && filters.page > 1) params.set('page', String(filters.page));
        if (filters.type) params.set('type', filters.type);
        if (filters.genres && filters.genres.length > 0) params.set('genres', filters.genres.join(','));
        if (filters.sfw === true) params.set('sfw', 'true');
        if (filters.minScore) params.set('min_score', String(filters.minScore));

        const url = `${BASE_URL}/anime?${params.toString()}`;
        const res = await rateLimitedFetch(url);
        if (!res.ok) throw new Error(`Jikan API error: ${res.status}`);
        return res.json();
    },

    getAnime: async (malId: number): Promise<{ data: JikanAnime }> => {
        const url = `${BASE_URL}/anime/${malId}`;
        const res = await rateLimitedFetch(url);
        if (!res.ok) throw new Error(`Jikan API error: ${res.status}`);
        return res.json();
    },

    getTopAnime: async (page = 1): Promise<JikanAnimeSearchResult> => {
        const url = `${BASE_URL}/top/anime?page=${page}&limit=24`;
        const res = await rateLimitedFetch(url);
        if (!res.ok) throw new Error(`Jikan API error: ${res.status}`);
        return res.json();
    },
};
