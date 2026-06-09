import { ChevronDown, BookOpen } from 'lucide-react';
import { useAppStore } from '../../../stores';
import { cn } from '../../../lib/utils';
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
    selectedId: string | null;
    onChange: (id: string) => void;
    disabled?: boolean;
}

export function FocusSubjectSelector({ selectedId, onChange, disabled }: Props) {
    const subjects = useAppStore(s => s.subjects);
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    const selectedSubject = subjects.find(s => s.id === selectedId);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (ref.current && !ref.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={ref}>
            <button
                disabled={disabled}
                onClick={() => setIsOpen(!isOpen)}
                className={cn(
                    "flex items-center gap-3 px-4 py-3 bg-midnight/50 border border-glass-border rounded-xl w-64 justify-between transition-colors",
                    !disabled && "hover:bg-white/5",
                    disabled && "opacity-60 cursor-not-allowed"
                )}
            >
                <div className="flex items-center gap-2 truncate">
                    {selectedSubject ? (
                        <>
                            <div
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: selectedSubject.color || '#3b82f6' }}
                            />
                            <span className="text-pearl font-medium truncate">{selectedSubject.name}</span>
                        </>
                    ) : (
                        <>
                            <BookOpen size={16} className="text-ash" />
                            <span className="text-ash font-medium">Select a Subject...</span>
                        </>
                    )}
                </div>
                <ChevronDown size={16} className="text-ash" />
            </button>

            <AnimatePresence>
                {isOpen && !disabled && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.15 }}
                        className="absolute top-full left-0 mt-2 w-full bg-deep border border-glass-border rounded-xl p-1 shadow-xl z-50 max-h-64 overflow-y-auto"
                    >
                        {subjects.length === 0 ? (
                            <div className="p-3 text-sm text-ash text-center">No subjects found</div>
                        ) : (
                            subjects.map(s => (
                                <button
                                    key={s.id}
                                    onClick={() => {
                                        onChange(s.id);
                                        setIsOpen(false);
                                    }}
                                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-white/5 rounded-lg transition-colors text-left"
                                >
                                    <div
                                        className="w-3 h-3 rounded-full shrink-0"
                                        style={{ backgroundColor: s.color || '#3b82f6' }}
                                    />
                                    <span className="text-pearl text-sm truncate">{s.name}</span>
                                </button>
                            ))
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
