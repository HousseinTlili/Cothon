export interface AIChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

export interface PdfAIState {
    messages: AIChatMessage[];
    isLoading: boolean;
    isExtracting: boolean;
    chunkCount: number;
    error: string | null;
}
