import { useState, useRef, KeyboardEvent } from 'react';
import { Send, Loader2 } from 'lucide-react';

interface Props {
    onSend: (message: string) => void;
    isLoading: boolean;
    disabled?: boolean;
}

export function AIInputBox({ onSend, isLoading, disabled }: Props) {
    const [input, setInput] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const handleSend = () => {
        const trimmed = input.trim();
        if (!trimmed || isLoading || disabled) return;
        onSend(trimmed);
        setInput('');
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleInput = () => {
        const el = textareaRef.current;
        if (el) {
            el.style.height = 'auto';
            el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
        }
    };

    return (
        <div className="flex items-end gap-2 bg-abyss/60 border border-glass-border rounded-xl p-2">
            <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onInput={handleInput}
                rows={1}
                placeholder={disabled ? 'Extracting PDF content...' : 'Ask anything about this document…'}
                disabled={disabled || isLoading}
                className="flex-1 bg-transparent text-sm text-pearl placeholder:text-ash/40 resize-none focus:outline-none leading-relaxed min-h-[36px] max-h-[120px] py-1.5 px-2 disabled:opacity-50"
            />
            <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading || disabled}
                className="w-9 h-9 rounded-lg bg-crimson hover:bg-fire disabled:bg-glass-border disabled:text-ash/30 text-pearl flex items-center justify-center transition-colors shrink-0"
            >
                {isLoading
                    ? <Loader2 size={16} className="animate-spin" />
                    : <Send size={16} />}
            </button>
        </div>
    );
}
