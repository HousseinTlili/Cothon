/**
 * TVmaze API service — Keyless, free REST API for TV shows & series.
 */

const BASE_URL = 'https://api.tvmaze.com';

export interface TVmazeShow {
    id: number;
    name: string;
    type: string;
    language: string;
    genres: string[];
    status: string;
    runtime: number | null;
    premiered: string | null;
    officialSite: string | null;
    schedule: { time: string; days: string[] };
    rating: { average: number | null };
    network: { name: string } | null;
    webChannel: { name: string } | null;
    image: { medium: string; original: string } | null;
    summary: string | null;
}

export interface TVmazeSearchResult {
    score: number;
    show: TVmazeShow;
}

export const tvmazeApi = {
    searchSeries: async (query: string): Promise<TVmazeSearchResult[]> => {
        if (!query.trim()) return [];
        const url = `${BASE_URL}/search/shows?q=${encodeURIComponent(query.trim())}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`TVmaze API error: ${res.status}`);
        return res.json();
    },

    getSeries: async (id: number): Promise<TVmazeShow> => {
        const url = `${BASE_URL}/shows/${id}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`TVmaze API error: ${res.status}`);
        return res.json();
    },

    getTopSeries: async (page = 0): Promise<TVmazeShow[]> => {
        // TVmaze returns 250 shows per page. Page 0 is the first page.
        const url = `${BASE_URL}/shows?page=${page}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`TVmaze API error: ${res.status}`);
        const data: TVmazeShow[] = await res.json();
        // Return first 24 for clean display grid matching Jikan
        return data.slice(0, 24);
    }
};
