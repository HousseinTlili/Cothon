import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useAppStore } from '../stores';
import { buildStaticCommands } from '../lib/commands';
import { fuzzyMatch, scoreMatch } from '../lib/fuzzy';

export function CommandPalette() {
    const {
        commandOpen: isOpen,
        commandQuery: query,
        commandSelectedIndex: selectedIndex,
        closeCommandPalette: close,
        setCommandQuery: setQuery,
        setCommandSelectedIndex: setSelectedIndex,
        setActiveView
    } = useAppStore();

    const resultsRef = useRef<HTMLDivElement>(null);

    // Close on click outside
    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) close();
    };

    const navigate = (moduleId: string) => {
        setActiveView(moduleId);
    };

    const allCommands = buildStaticCommands(navigate);

    // Filter and score commands
    const filteredCommands = allCommands
        .filter(cmd => fuzzyMatch(query, cmd.label) || (cmd.description && fuzzyMatch(query, cmd.description)) || (cmd.keywords && cmd.keywords.some(k => fuzzyMatch(query, k))))
        .map(cmd => ({
            ...cmd,
            score: scoreMatch(query, cmd.label)
        }))
        .sort((a, b) => b.score - a.score);

    // Group by category
    const groups = [
        { category: "navigate", label: "Navigation" },
        { category: "create", label: "Create New" },
        { category: "action", label: "Actions" },
        { category: "search", label: "Search" }
    ];

    const filteredGroups = groups.map(g => ({
        ...g,
        commands: filteredCommands.filter(c => c.category === g.category)
    })).filter(g => g.commands.length > 0);

    // Flatten for keyboard nav
    const flatCommands = filteredGroups.flatMap(g => g.commands);

    // Auto-scroll selected into view
    useEffect(() => {
        if (resultsRef.current && isOpen) {
            const selectedElement = resultsRef.current.children[0]?.getElementsByClassName('selected')[0] as HTMLElement;
            if (selectedElement) {
                selectedElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
        }
    }, [selectedIndex, isOpen, query]);

    // Keyboard navigation
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                close();
                return;
            }

            if (flatCommands.length === 0) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((selectedIndex + 1) % flatCommands.length);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((selectedIndex - 1 + flatCommands.length) % flatCommands.length);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const cmd = flatCommands[selectedIndex];
                if (cmd) {
                    cmd.action();
                    close();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, selectedIndex, flatCommands, close, setSelectedIndex]);

    let globalIndexCount = 0;

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="fixed inset-0 z-[998]"
                        style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(6px)" }}
                        onClick={handleBackdropClick}
                    />

                    {/* Panel */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: -6 }}
                        transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }}
                        className="cmd-panel"
                    >
                        {/* Search input */}
                        <div className="cmd-input-row">
                            <Search size={18} className="text-ash" />
                            <input
                                autoFocus
                                value={query}
                                onChange={e => setQuery(e.target.value)}
                                placeholder="Search commands, modules, tools…"
                                className="cmd-input"
                            />
                            {query && (
                                <button onClick={() => setQuery("")} className="text-ash hover:text-pearl transition-colors">
                                    <X size={16} />
                                </button>
                            )}
                            <kbd className="cmd-esc">ESC</kbd>
                        </div>

                        <div className="cmd-divider" />

                        {/* Results */}
                        <div className="cmd-results" ref={resultsRef}>
                            {filteredGroups.map(group => (
                                <div key={group.category}>
                                    <div className="cmd-group-label">{group.label}</div>
                                    {group.commands.map((cmd) => {
                                        const globalIndex = globalIndexCount++;
                                        const IconElement = cmd.icon;
                                        return (
                                            <div
                                                key={cmd.id}
                                                className={`cmd-item ${globalIndex === selectedIndex ? 'selected' : ''}`}
                                                onClick={() => { cmd.action(); close(); }}
                                                onMouseEnter={() => setSelectedIndex(globalIndex)}
                                            >
                                                <div className="cmd-icon">
                                                    <IconElement />
                                                </div>
                                                <div className="cmd-text">
                                                    <span className="cmd-label">{cmd.label}</span>
                                                    {cmd.description && (
                                                        <span className="cmd-desc">{cmd.description}</span>
                                                    )}
                                                </div>
                                                <kbd className="cmd-shortcut">↵</kbd>
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}

                            {filteredCommands.length === 0 && (
                                <div className="cmd-empty">
                                    <Search size={24} className="opacity-40" />
                                    <span>No results for "{query}"</span>
                                </div>
                            )}
                        </div>

                        {/* Footer hint */}
                        <div className="cmd-footer">
                            <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
                            <span><kbd>↵</kbd> Select</span>
                            <span><kbd>ESC</kbd> Close</span>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
