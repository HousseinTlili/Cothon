import { motion } from "framer-motion";
import { fadeUp } from "../../lib/animations";
import { ReactNode } from "react";

interface EmptyStateProps {
    icon: ReactNode;
    title: string;
    subtitle: string;
    actionLabel?: string;
    onAction?: () => void;
}

export function EmptyState({ icon, title, subtitle, actionLabel, onAction }: EmptyStateProps) {
    return (
        <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className="flex flex-col items-center justify-center py-16 gap-4"
        >
            <div className="w-16 h-16 rounded-full bg-c-accent/10 border border-c-accent/20 flex items-center justify-center text-2xl text-c-accent/60">
                {icon}
            </div>
            <p className="font-display text-lg text-c-muted">{title}</p>
            <p className="font-sans text-sm text-c-muted/60 text-center max-w-[260px]">{subtitle}</p>
            {actionLabel && onAction && (
                <button
                    onClick={onAction}
                    className="glass border-c-border text-c-muted font-sans text-sm px-4 py-2 rounded-cothon hover:border-c-accent hover:text-c-accent transition-all duration-200 mt-2"
                >
                    {actionLabel}
                </button>
            )}
        </motion.div>
    );
}
