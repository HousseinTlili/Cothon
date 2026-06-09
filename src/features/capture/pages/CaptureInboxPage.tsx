import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Inbox, CheckSquare, Calendar, StickyNote, BookOpen, Trash2, ArrowRight } from 'lucide-react';
import { useAppStore } from '../../../stores';
import { CaptureType } from '../capture.types';
import { formatDistanceToNow } from 'date-fns';
import { staggerContainer, fadeUp } from '../../../lib/animations';

const TYPE_CONFIG: Record<CaptureType, { icon: any; color: string; label: string }> = {
    inbox: { icon: Inbox, color: 'text-ash border-ash/20 bg-ash/5', label: 'Inbox' },
    task: { icon: CheckSquare, color: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/5', label: 'Task' },
    event: { icon: Calendar, color: 'text-blue-400 border-blue-400/20 bg-blue-400/5', label: 'Event' },
    note: { icon: StickyNote, color: 'text-flame border-flame/20 bg-flame/5', label: 'Note' },
    revision: { icon: BookOpen, color: 'text-amber-400 border-amber-400/20 bg-amber-400/5', label: 'Revision' },
};

export function CaptureInboxPage() {
    const { captureItems, fetchCaptureItems, deleteCaptureItem, triageItem } = useAppStore();

    // Fetch items on mount
    useEffect(() => {
        fetchCaptureItems();
    }, [fetchCaptureItems]);

    return (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="flex-1 flex flex-col h-full bg-abyss text-pearl p-8 overflow-y-auto scrollbar-thin">
            <motion.header variants={fadeUp} className="mb-8">
                <h1 className="text-3xl font-display font-medium flex items-center gap-3">
                    <Inbox className="text-flame" size={32} />
                    Quick Capture Inbox
                </h1>
                <p className="text-ash mt-2">
                    Review and triage your captured thoughts ({captureItems.length} items).
                </p>
            </motion.header>

            {captureItems.length === 0 ? (
                <motion.div variants={fadeUp} className="flex-1 flex flex-col items-center justify-center text-ash/50 border-2 border-dashed border-glass-border rounded-3xl p-12">
                    <Inbox size={48} className="mb-4 opacity-20" />
                    <p>Your inbox is clean!</p>
                    <p className="text-sm mt-2">Press <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono">Ctrl+Space</kbd> anywhere to capture an idea.</p>
                </motion.div>
            ) : (
                <motion.div variants={fadeUp} className="grid gap-3 max-w-4xl">
                    <AnimatePresence>
                        {captureItems.map((item) => {
                            const conf = TYPE_CONFIG[item.type];
                            const Icon = conf.icon;
                            let timeAgo = '';
                            try {
                                timeAgo = formatDistanceToNow(new Date(item.createdAt), { addSuffix: true });
                            } catch (e) { }

                            return (
                                <motion.div
                                    key={item.id}
                                    initial={{ opacity: 0, height: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, height: 'auto', scale: 1 }}
                                    exit={{ opacity: 0, height: 0, scale: 0.95, margin: 0 }}
                                    className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-glass-panel border border-glass-border hover:border-glass-border/80 rounded-2xl transition-all"
                                >
                                    <div className="flex items-start sm:items-center gap-4 flex-1 overflow-hidden">
                                        <div className={`p-2 rounded-lg border ${conf.color} shrink-0`}>
                                            <Icon size={18} />
                                        </div>
                                        <div className="flex-1 overflow-hidden">
                                            <p className="text-base text-pearl truncate leading-tight">
                                                {item.text}
                                            </p>
                                            <p className="text-xs text-ash mt-1 font-mono">
                                                {timeAgo}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => triageItem(item.id, item.type)}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400/10 text-emerald-400 hover:bg-emerald-400/20 text-sm font-medium transition-colors border border-emerald-400/20"
                                        >
                                            <ArrowRight size={14} /> Triage
                                        </button>
                                        <button
                                            onClick={() => deleteCaptureItem(item.id)}
                                            className="p-1.5 rounded-lg text-ash hover:text-red-400 hover:bg-red-400/10 transition-colors"
                                            title="Delete"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </motion.div>
            )}
        </motion.div>
    );
}
