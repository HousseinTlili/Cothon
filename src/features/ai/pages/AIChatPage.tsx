import { useRef, useEffect } from 'react';
import { Bot, Sparkles, Trash2, Send, Plus, History, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AIChatMessage } from '../components/AIChatMessage';
import { toast } from 'sonner';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../stores';

export function AIChatPage() {
    const {
        aiConversations: conversations,
        aiCurrentConvId: currentConvId,
        aiMessages: messages,
        aiInput: input,
        aiIsLoading: isLoading,
        aiHistoryOpen: historyOpen,
        setAiCurrentConvId: setCurrentConvId,
        setAiInput: setInput,
        setAiHistoryOpen: setHistoryOpen,
        fetchAiConversations: loadConversations,
        fetchAiMessages: loadMessages,
        createAiConversation,
        deleteAiConversation: handleDeleteConversationStore,
        sendAiMessage,
    } = useAppStore();

    const scrollRef = useRef<HTMLDivElement>(null);

    // Load all conversations on mount
    useEffect(() => {
        loadConversations();
    }, [loadConversations]);

    // Load messages when current conversation changes
    useEffect(() => {
        if (currentConvId) {
            loadMessages(currentConvId);
        }
    }, [currentConvId, loadMessages]);

    // Auto-scroll on new message
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
        }
    }, [messages, isLoading]);

    const handleCreateNewChat = async () => {
        if (isLoading) return;
        try {
            await createAiConversation('New Chat');
        } catch (err) {
            console.error(err);
            toast.error('Failed to create new chat');
        }
    };

    const handleDeleteConversation = async (e: React.MouseEvent, convId: string) => {
        e.stopPropagation();
        try {
            await handleDeleteConversationStore(convId);
            toast.success('Conversation deleted');
        } catch (err) {
            console.error(err);
            toast.error('Failed to delete conversation');
        }
    };

    const handleSend = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!input.trim() || isLoading) return;
        await sendAiMessage();
    };

    return (
        <div className="flex h-full w-full bg-midnight overflow-hidden">
            {/* Conversations Sidebar inside the AI Assistant view */}
            <AnimatePresence initial={false}>
                {historyOpen && (
                    <motion.div
                        initial={{ width: 0, opacity: 0 }}
                        animate={{ width: 240, opacity: 1 }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: 'easeInOut' }}
                        className="h-full border-r border-glass-border bg-obsidian/40 flex flex-col shrink-0 overflow-hidden"
                    >
                        {/* New Chat Button */}
                        <div className="p-4 shrink-0">
                            <button
                                onClick={handleCreateNewChat}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-crimson/10 border border-crimson/25 hover:bg-crimson/20 text-pearl rounded-lg font-semibold text-sm transition-all cursor-pointer active:scale-[0.98]"
                            >
                                <Plus size={16} />
                                New Chat
                            </button>
                        </div>

                        {/* Chat History List */}
                        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1 scrollbar-thin">
                            {conversations.length === 0 ? (
                                <div className="text-center py-8 text-xs text-ash/60">
                                    No chat history yet
                                </div>
                            ) : (
                                conversations.map((conv) => {
                                    const isSelected = currentConvId === conv.id;
                                    return (
                                        <div
                                            key={conv.id}
                                            onClick={() => setCurrentConvId(conv.id)}
                                            className={cn(
                                                "group flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer border border-transparent",
                                                isSelected
                                                    ? "bg-crimson/10 text-pearl border-crimson/20"
                                                    : "text-ash hover:text-pearl hover:bg-white/5"
                                            )}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                <MessageSquare size={14} className={isSelected ? "text-crimson" : "text-ash/60"} />
                                                <span className="truncate pr-1">{conv.title}</span>
                                            </div>
                                            <button
                                                onClick={(e) => handleDeleteConversation(e, conv.id)}
                                                className="opacity-0 group-hover:opacity-100 p-1 text-ash/60 hover:text-red-400 rounded transition-all"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Chat Content Panel */}
            <div className="flex-1 flex flex-col h-full overflow-hidden relative">
                {/* Header */}
                <div className="px-6 py-4 border-b border-glass-border flex items-center justify-between shrink-0 bg-glass-panel">
                    <div className="flex items-center gap-3">
                        {/* Toggle History Sidebar button */}
                        <button
                            onClick={() => setHistoryOpen(!historyOpen)}
                            className="p-1.5 rounded-lg border border-glass-border text-ash hover:text-pearl hover:bg-white/5 transition-all cursor-pointer"
                            title={historyOpen ? "Hide chat history" : "Show chat history"}
                        >
                            <History size={16} />
                        </button>
                        <div className="w-9 h-9 rounded-xl bg-crimson/10 border border-crimson/20 flex items-center justify-center">
                            <Bot size={18} className="text-crimson" />
                        </div>
                        <div>
                            <h1 className="font-display font-bold text-lg text-pearl">Cothon AI</h1>
                            <p className="text-xs text-ash">
                                {currentConvId
                                    ? conversations.find(c => c.id === currentConvId)?.title || 'General Chat'
                                    : 'Ask me anything about your studies, tasks, or projects'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Chat Messages */}
                <div
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto px-6 py-6 scrollbar-thin flex flex-col"
                    style={{ overscrollBehavior: 'contain' }}
                >
                    <div className="max-w-4xl mx-auto w-full space-y-6 px-4 flex-1 flex flex-col justify-start">
                        <AnimatePresence initial={false}>
                            {messages.length === 0 ? (
                                <motion.div
                                    key="empty"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="flex flex-col items-center justify-center flex-1 text-center max-w-md mx-auto py-12"
                                >
                                    <div className="w-16 h-16 rounded-2xl bg-crimson/5 border border-crimson/10 flex items-center justify-center mb-6 shadow-glow-crimson/10">
                                        <Sparkles size={32} className="text-crimson/60 animate-pulse" />
                                    </div>
                                    <h2 className="text-lg font-bold text-pearl mb-2">Hello, Commander</h2>
                                    <p className="text-sm text-ash mb-6">
                                        I am Cothon AI, your study assistant grounded with your study activities, projects, and calendar.
                                    </p>
                                    <div className="grid grid-cols-1 gap-2.5 w-full">
                                        {[
                                            'How many active projects do I have?',
                                            'What exams are coming up soon?',
                                            'Help me plan my coding study for today',
                                        ].map((sample) => (
                                            <button
                                                key={sample}
                                                type="button"
                                                onClick={() => { setInput(sample); }}
                                                className="text-left text-xs text-ash hover:text-pearl bg-white/5 border border-glass-border hover:border-glass-border-h rounded-xl p-3.5 transition-all cursor-pointer hover:bg-white/10 active:scale-[0.98]"
                                            >
                                                "{sample}"
                                            </button>
                                        ))}
                                    </div>
                                </motion.div>
                            ) : (
                                messages.map((msg, i) => (
                                    <AIChatMessage
                                        key={msg.id}
                                        message={msg as any}
                                        index={i}
                                        onActionExecuted={async () => {
                                            if (currentConvId) {
                                                await loadMessages(currentConvId);
                                            }
                                            const store = useAppStore.getState();
                                            await Promise.all([
                                                store.loadTodos(),
                                                store.fetchExams(),
                                                store.fetchSubjects(),
                                                store.fetchTimetableSlots(),
                                            ]);
                                        }}
                                    />
                                ))
                            )}

                            {/* Typing state */}
                            {isLoading && (
                                <motion.div
                                    key="typing"
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    className="flex gap-4"
                                >
                                    <div className="w-9 h-9 rounded-full bg-crimson/10 border border-crimson/30 flex items-center justify-center shrink-0">
                                        <Bot size={16} className="text-crimson" />
                                    </div>
                                    <div className="bg-white/5 border border-white/8 rounded-2xl rounded-tl-sm px-5 py-3.5 flex items-center gap-1.5">
                                        {[0, 1, 2].map(i => (
                                            <motion.div
                                                key={i}
                                                className="w-1.5 h-1.5 rounded-full bg-crimson/60"
                                                animate={{ y: [0, -4, 0] }}
                                                transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
                                            />
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Input form */}
                <div className="p-4 border-t border-glass-border shrink-0 bg-midnight">
                    <form onSubmit={handleSend} className="relative max-w-4xl mx-auto flex gap-3">
                        <input
                            type="text"
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            placeholder="Type a message or ask about your workspace..."
                            disabled={isLoading}
                            className="flex-1 input-cothon !py-3 pr-12 focus:border-crimson/50 focus:ring-crimson/20"
                        />
                        <button
                            type="submit"
                            disabled={isLoading || !input.trim()}
                            className="px-5 bg-crimson hover:bg-fire text-white font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-glow-crimson"
                        >
                            <Send size={14} />
                            Send
                        </button>
                    </form>
                    <p className="text-[10px] text-ash/35 text-center mt-2">
                        Cothon AI · Grounded in local context · Local Ollama or Groq Cloud
                    </p>
                </div>
            </div>
        </div>
    );
}
