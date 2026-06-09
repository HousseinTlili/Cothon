import { useState, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { AIChatMessage } from '../ai.types';

export function usePdfAI(pdfId: string, filePath: string) {
    const [messages, setMessages] = useState<AIChatMessage[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isExtracting, setIsExtracting] = useState(false);
    const [chunkCount, setChunkCount] = useState(0);
    const [error, setError] = useState<string | null>(null);

    const addMessage = useCallback((role: 'user' | 'assistant', content: string) => {
        const msg: AIChatMessage = {
            id: crypto.randomUUID(),
            role,
            content,
            timestamp: new Date().toISOString(),
        };
        setMessages(prev => [...prev, msg]);
        return msg;
    }, []);

    /** Call once when PDF is opened to extract/check chunks */
    const extractChunks = useCallback(async () => {
        if (!pdfId || !filePath) return;
        setIsExtracting(true);
        setError(null);
        try {
            const count = await invoke<number>('extract_pdf_chunks', { pdfId, filePath });
            setChunkCount(count);
        } catch (err: any) {
            setError(`Extraction failed: ${err}`);
        } finally {
            setIsExtracting(false);
        }
    }, [pdfId, filePath]);

    /** Send a question to the AI */
    const sendMessage = useCallback(async (question: string) => {
        if (!question.trim() || isLoading) return;
        addMessage('user', question);
        setIsLoading(true);
        setError(null);
        try {
            const answer = await invoke<string>('ask_pdf_ai', { pdfId, question });
            addMessage('assistant', answer);
        } catch (err: any) {
            addMessage('assistant', `⚠️ Error: ${err}`);
        } finally {
            setIsLoading(false);
        }
    }, [pdfId, addMessage, isLoading]);

    /** Summarize the full document */
    const summarize = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        addMessage('user', '📄 Summarize this document');
        try {
            const summary = await invoke<string>('summarize_pdf', { pdfId });
            addMessage('assistant', summary);
        } catch (err: any) {
            addMessage('assistant', `⚠️ Error: ${err}`);
        } finally {
            setIsLoading(false);
        }
    }, [pdfId, addMessage]);

    /** Generate flashcards */
    const generateFlashcards = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        addMessage('user', '🃏 Generate flashcards from this document');
        try {
            const cards = await invoke<string>('generate_flashcards', { pdfId });
            addMessage('assistant', cards);
        } catch (err: any) {
            addMessage('assistant', `⚠️ Error: ${err}`);
        } finally {
            setIsLoading(false);
        }
    }, [pdfId, addMessage]);

    return {
        messages,
        isLoading,
        isExtracting,
        chunkCount,
        error,
        extractChunks,
        sendMessage,
        summarize,
        generateFlashcards,
    };
}
