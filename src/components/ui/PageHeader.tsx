import { motion } from "framer-motion";
import { fadeUp } from "../../lib/animations";
import { ReactNode } from "react";

interface PageHeaderProps {
    title: ReactNode | string;
    subtitle: ReactNode | string;
    action?: ReactNode;
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
    return (
        <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className="flex items-center justify-between xl:justify-start gap-8 mb-8"
        >
            <div>
                <h1 className="text-display text-3xl font-bold text-c-text">{title}</h1>
                <p className="text-sm text-c-muted font-sans mt-1">{subtitle}</p>
            </div>
            {action && (
                <div className="flex gap-2 shrink-0 xl:ml-auto">
                    {action}
                </div>
            )}
        </motion.div>
    );
}
