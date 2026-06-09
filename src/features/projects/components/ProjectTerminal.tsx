import { useEffect, useRef, useCallback } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { invoke } from '@tauri-apps/api/core';
import '@xterm/xterm/css/xterm.css';

interface ProjectTerminalProps {
    projectName: string;
    projectPath: string;
}

export function ProjectTerminal({ projectName, projectPath }: ProjectTerminalProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const termRef = useRef<Terminal | null>(null);
    const fitAddonRef = useRef<FitAddon | null>(null);
    const inputBufferRef = useRef('');
    const historyRef = useRef<string[]>([]);
    const historyIdxRef = useRef(-1);

    const writePrompt = useCallback((term: Terminal) => {
        term.write('\r\n\x1b[1;32m➜\x1b[0m \x1b[1;34m~\x1b[0m \x1b[0;37m$ \x1b[0m');
    }, []);

    const runCommand = useCallback(async (term: Terminal, cmd: string) => {
        const trimmed = cmd.trim();

        if (!trimmed) {
            writePrompt(term);
            return;
        }

        // Add to history
        historyRef.current.unshift(trimmed);
        historyIdxRef.current = -1;

        // Handle built-in clear
        if (trimmed === 'clear' || trimmed === 'cls') {
            term.clear();
            writePrompt(term);
            return;
        }

        term.write('\r\n');

        try {
            const output = await invoke<string>('run_terminal_command', {
                command: trimmed,
                projectPath,
            });

            if (output) {
                // Convert \n to \r\n for proper terminal rendering
                const lines = output.replace(/\r\n/g, '\n').split('\n');
                for (const line of lines) {
                    term.write(line + '\r\n');
                }
            }
        } catch (err: any) {
            term.write(`\x1b[1;31mError: ${err}\x1b[0m\r\n`);
        }

        writePrompt(term);
    }, [projectPath, writePrompt]);

    useEffect(() => {
        if (!containerRef.current) return;

        const term = new Terminal({
            theme: {
                background: '#07060a',
                foreground: '#f0ece8',
                cursor: '#dc2f02',
                cursorAccent: '#07060a',
                selectionBackground: '#dc2f0240',
                black: '#12101a',
                red: '#dc2f02',
                green: '#22c55e',
                yellow: '#ffba08',
                blue: '#3b82f6',
                magenta: '#a855f7',
                cyan: '#06b6d4',
                white: '#f0ece8',
                brightBlack: '#5c5856',
                brightRed: '#e85d04',
                brightGreen: '#4ade80',
                brightYellow: '#f48c06',
                brightBlue: '#60a5fa',
                brightMagenta: '#c084fc',
                brightCyan: '#22d3ee',
                brightWhite: '#f0ece8',
            },
            fontFamily: '"JetBrains Mono", "Cascadia Code", "Fira Code", monospace',
            fontSize: 13,
            lineHeight: 1.5,
            cursorBlink: true,
            cursorStyle: 'bar',
            scrollback: 2000,
            convertEol: true,
        });

        const fitAddon = new FitAddon();
        term.loadAddon(fitAddon);
        term.open(containerRef.current);

        // Give the DOM a tick to size properly before fitting
        requestAnimationFrame(() => {
            fitAddon.fit();
        });

        termRef.current = term;
        fitAddonRef.current = fitAddon;

        // Welcome banner
        term.write('\x1b[1;31m╔═══════════════════════════════╗\x1b[0m\r\n');
        term.write('\x1b[1;31m║      \x1b[1;37mCothon Terminal\x1b[1;31m           ║\x1b[0m\r\n');
        term.write('\x1b[1;31m╚═══════════════════════════════╝\x1b[0m\r\n');
        term.write('\r\n');
        term.write(`\x1b[0;37mProject: \x1b[1;36m${projectName}\x1b[0m\r\n`);
        term.write(`\x1b[0;37mPath:    \x1b[0;33m${projectPath}\x1b[0m\r\n`);
        term.write('\r\n');
        term.write('\x1b[0;32mReady.\x1b[0m');
        writePrompt(term);

        // Handle keyboard input
        term.onKey(({ key, domEvent }) => {
            const ev = domEvent;
            const printable = !ev.altKey && !ev.ctrlKey && !ev.metaKey;

            if (ev.keyCode === 13) {
                // Enter — run command
                const cmd = inputBufferRef.current;
                inputBufferRef.current = '';
                runCommand(term, cmd);
            } else if (ev.keyCode === 8) {
                // Backspace
                if (inputBufferRef.current.length > 0) {
                    inputBufferRef.current = inputBufferRef.current.slice(0, -1);
                    term.write('\b \b');
                }
            } else if (ev.keyCode === 38) {
                // Arrow Up — history
                const history = historyRef.current;
                if (historyIdxRef.current < history.length - 1) {
                    historyIdxRef.current++;
                    const prev = history[historyIdxRef.current];
                    // Clear current input and replace with history entry
                    term.write('\b \b'.repeat(inputBufferRef.current.length));
                    inputBufferRef.current = prev;
                    term.write(prev);
                }
            } else if (ev.keyCode === 40) {
                // Arrow Down — history
                const history = historyRef.current;
                if (historyIdxRef.current > 0) {
                    historyIdxRef.current--;
                    const next = history[historyIdxRef.current];
                    term.write('\b \b'.repeat(inputBufferRef.current.length));
                    inputBufferRef.current = next;
                    term.write(next);
                } else if (historyIdxRef.current === 0) {
                    historyIdxRef.current = -1;
                    term.write('\b \b'.repeat(inputBufferRef.current.length));
                    inputBufferRef.current = '';
                }
            } else if (ev.ctrlKey && ev.keyCode === 76) {
                // Ctrl+L — clear
                term.clear();
                writePrompt(term);
            } else if (printable) {
                inputBufferRef.current += key;
                term.write(key);
            }
        });

        // Resize observer for the FitAddon
        const observer = new ResizeObserver(() => {
            fitAddon.fit();
        });
        if (containerRef.current) {
            observer.observe(containerRef.current);
        }

        return () => {
            observer.disconnect();
            term.dispose();
        };
    }, [projectName, projectPath, runCommand, writePrompt]);

    return (
        <div className="h-full flex flex-col">
            {/* Header bar */}
            <div className="flex items-center gap-3 px-4 py-2 bg-[#07060a] border-b border-[rgba(255,255,255,0.07)] flex-shrink-0">
                <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#ef4444]" />
                    <div className="w-3 h-3 rounded-full bg-[#f59e0b]" />
                    <div className="w-3 h-3 rounded-full bg-[#22c55e]" />
                </div>
                <span className="text-xs text-[#5c5856] font-mono ml-2 truncate">
                    {projectPath}
                </span>
            </div>

            {/* xterm.js container */}
            <div
                ref={containerRef}
                className="flex-1 overflow-hidden"
                style={{ background: '#07060a' }}
            />
        </div>
    );
}
