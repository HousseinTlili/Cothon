import { useEffect, useRef } from 'react';
import { Bot, Sparkles, CreditCard, FileText, Loader2, AlertCircle, BookOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePdfAI } from '../hooks/usePdfAI';
import { AIChatMessage } from './AIChatMessage';
import { AIInputBox } from './AIInputBox';

interface Props {
    pdfId: string;
    fileName: string;
    filePath: string;
}

export function PdfAIAssistant({ pdfId, fileName, filePath }: Props) {
    const {
        messages,
        isLoading,
        isExtracting,
        chunkCount,
        error,
        extractChunks,
        sendMessage,
        summarize,
        generateFlashcards,
    } = usePdfAI(pdfId, filePath);

    const scrollRef = useRef<HTMLDivElement>(null);

    // Extract chunks when the PDF is opened
    useEffect(() => {
        extractChunks();
    }, [extractChunks]);

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
        }
    }, [messages, isLoading]);

    return (
        <div className="flex flex-col h-full bg-midnight">
            {/* Header */}
            <div className="px-4 py-3 border-b border-glass-border bg-glass-panel flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                        <Bot size={15} className="text-emerald-400" />
                    </div>
                    <span className="font-display font-semibold text-sm text-pearl">AI Companion</span>
                </div>

                {/* Extraction status */}
                <div className="flex items-center gap-1.5">
                    {isExtracting ? (
                        <span className="flex items-center gap-1 text-[10px] text-amber/80">
                            <Loader2 size={10} className="animate-spin" />
                            Indexing…
                        </span>
                    ) : chunkCount > 0 ? (
                        <span className="flex items-center gap-1 text-[10px] text-emerald-400/80">
                            <BookOpen size={10} />
                            {chunkCount} chunks
                        </span>
                    ) : null}
                </div>
            </div>

            {/* Quick Actions */}
            <div className="flex gap-2 px-3 py-2.5 border-b border-glass-border/50 shrink-0">
                <button
                    onClick={summarize}
                    disabled={isLoading || isExtracting || chunkCount === 0}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-indigo-500/10 text-ash hover:text-indigo-300 border border-glass-border hover:border-indigo-500/30 text-xs font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    <FileText size={12} />
                    Summarize
                </button>
                <button
                    onClick={generateFlashcards}
                    disabled={isLoading || isExtracting || chunkCount === 0}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-amber/10 text-ash hover:text-amber border border-glass-border hover:border-amber/30 text-xs font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    <CreditCard size={12} />
                    Flashcards
                </button>
            </div>

            {/* Messages */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-3 py-4 space-y-4 custom-scrollbar"
            >
                <AnimatePresence initial={false}>
                    {messages.length === 0 ? (
                        <motion.div
                            key="empty"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="flex flex-col items-center justify-center h-full text-center py-8 px-4"
                        >
                            <div className="w-14 h-14 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center mb-4">
                                <Sparkles size={28} className="text-emerald-400/40" />
                            </div>
                            <p className="text-sm font-medium text-pearl/60">
                                {isExtracting
                                    ? `Indexing "${fileName}"…`
                                    : chunkCount > 0
                                        ? 'Ask anything about this document'
                                        : 'Preparing document…'}
                            </p>
                            <p className="text-xs text-ash/40 mt-1.5">
                                {chunkCount > 0
                                    ? 'Summarize, generate flashcards, or ask a question'
                                    : 'This may take a moment for large PDFs'}
                            </p>
                            {isExtracting && (
                                <div className="mt-4 flex gap-1">
                                    {[0, 1, 2].map(i => (
                                        <motion.div
                                            key={i}
                                            className="w-1.5 h-1.5 rounded-full bg-emerald-400/50"
                                            animate={{ opacity: [0.3, 1, 0.3] }}
                                            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
                                        />
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    ) : (
                        messages.map((msg, i) => (
                            <AIChatMessage key={msg.id} message={msg} index={i} />
                        ))
                    )}

                    {/* Typing indicator */}
                    {isLoading && (
                        <motion.div
                            key="typing"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="flex gap-3"
                        >
                            <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                                <Bot size={14} className="text-emerald-400" />
                            </div>
                            <div className="bg-white/5 border border-white/8 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
                                {[0, 1, 2].map(i => (
                                    <motion.div
                                        key={i}
                                        className="w-1.5 h-1.5 rounded-full bg-emerald-400/60"
                                        animate={{ y: [0, -4, 0] }}
                                        transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
                                    />
                                ))}
                            </div>
                        </motion.div>
                    )}

                    {/* Error */}
                    {error && (
                        <motion.div
                            key="error"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2"
                        >
                            <AlertCircle size={12} />
                            {error}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Input */}
            <div className="p-3 border-t border-glass-border shrink-0">
                <AIInputBox
                    onSend={sendMessage}
                    isLoading={isLoading}
                    disabled={isExtracting || chunkCount === 0}
                />
                <p className="text-[10px] text-ash/30 text-center mt-2">
                    Powered by Groq · Answers grounded in document content
                </p>
            </div>
        </div>
    );
}
