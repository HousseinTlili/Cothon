import { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { motion, AnimatePresence } from 'framer-motion';
import { ZoomIn, ZoomOut, Download, X } from 'lucide-react';
import { toast } from 'sonner';

// Initialize mermaid with custom clean dark variables
mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    securityLevel: 'loose',
    themeVariables: {
        background: '#09090b',
        primaryColor: '#6366f1',
        primaryTextColor: '#fafafa',
        lineColor: '#27272a',
        arrowheadColor: '#6366f1',
        edgeLabelBackground: '#18181b',
    }
});

interface MermaidProps {
    chart: string;
}

export function Mermaid({ chart }: MermaidProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [svgHtml, setSvgHtml] = useState<string>('');
    const [error, setError] = useState<string | null>(null);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [scale, setScale] = useState(1.0);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const renderId = `mermaid-${Math.random().toString(36).substring(2, 9)}`;

        const renderChart = async () => {
            try {
                // Clear any existing svg elements
                const { svg } = await mermaid.render(renderId, chart);
                setSvgHtml(svg);
                setError(null);
            } catch (err) {
                console.error('Mermaid render error:', err);
                setError('Failed to render diagram');
                // Clean up elements that mermaid leaves in the DOM upon failure
                const el = document.getElementById(renderId);
                if (el) el.remove();
                // Clear bad bind element
                const bindEl = document.getElementById(`d${renderId}`);
                if (bindEl) bindEl.remove();
            }
        };

        renderChart();
    }, [chart]);

    // Drag / Pan Handlers
    const handleMouseDown = (e: React.MouseEvent) => {
        setIsDragging(true);
        setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging) return;
        setPan({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y
        });
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    // Wheel Zoom Handler
    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        const zoomFactor = 0.08;
        const newScale = e.deltaY < 0 
            ? Math.min(scale + zoomFactor, 4.0) 
            : Math.max(scale - zoomFactor, 0.4);
        setScale(parseFloat(newScale.toFixed(2)));
    };

    // SVG File Downloader
    const handleDownload = () => {
        try {
            if (!svgHtml) return;
            const blob = new Blob([svgHtml], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `cothon-diagram-${Date.now()}.svg`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            toast.success('Diagram downloaded successfully as SVG');
        } catch (err) {
            console.error('Failed to download SVG', err);
            toast.error('Failed to download diagram');
        }
    };

    if (error) {
        return (
            <div className="my-3">
                <div className="text-xs text-ash/60 mb-1 font-semibold uppercase tracking-wider">[Mermaid Diagram]</div>
                <pre className="text-xs text-red-400 bg-red-950/20 p-3 rounded-lg font-mono overflow-auto border border-red-900/20 max-w-full">
                    {chart}
                </pre>
            </div>
        );
    }

    return (
        <>
            {/* Inline Preview Wrapper */}
            <div 
                onClick={() => svgHtml && setIsModalOpen(true)}
                className="my-3 cursor-zoom-in hover:border-crimson/30 hover:bg-black/40 transition-all group relative rounded-xl border border-glass-border bg-black/30 p-4"
            >
                <div 
                    ref={containerRef} 
                    className="flex justify-center overflow-auto max-w-full"
                    dangerouslySetInnerHTML={{ __html: svgHtml || '<span class="text-xs text-ash animate-pulse">Rendering diagram...</span>' }}
                />
                {svgHtml && (
                    <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md border border-glass-border px-2 py-1 rounded text-[10px] text-ash opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 select-none pointer-events-none">
                        <span>Click to Zoom & Download</span>
                    </div>
                )}
            </div>

            {/* Framer Motion Overlay Modal */}
            <AnimatePresence>
                {isModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/90 backdrop-blur-md z-[9999] flex flex-col justify-between p-6 select-none"
                    >
                        {/* Top Control Bar */}
                        <div className="w-full flex items-center justify-between z-10">
                            <span className="text-xs font-semibold text-pearl tracking-wider uppercase">Diagram Viewer</span>
                            <button
                                onClick={() => {
                                    setIsModalOpen(false);
                                    setScale(1.0);
                                    setPan({ x: 0, y: 0 });
                                }}
                                className="p-2 rounded-lg bg-white/5 border border-glass-border hover:bg-white/10 hover:border-white/20 text-ash hover:text-pearl transition-all cursor-pointer active:scale-95"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Centered Zoom/Pan Canvas */}
                        <div 
                            className="flex-1 w-full overflow-hidden flex items-center justify-center relative cursor-grab active:cursor-grabbing"
                            onMouseDown={handleMouseDown}
                            onMouseMove={handleMouseMove}
                            onMouseUp={handleMouseUp}
                            onMouseLeave={handleMouseUp}
                            onWheel={handleWheel}
                        >
                            <div 
                                style={{
                                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
                                    transition: isDragging ? 'none' : 'transform 0.15s ease-out',
                                }}
                                className="select-none pointer-events-none flex items-center justify-center [&>svg]:!w-[90vw] [&>svg]:!h-[75vh] [&>svg]:!max-w-none [&>svg]:!max-h-none"
                                dangerouslySetInnerHTML={{ __html: svgHtml }}
                            />
                        </div>

                        {/* Bottom Controls Panel */}
                        <div className="w-full flex justify-center z-10 pb-4">
                            <div className="flex items-center gap-4 bg-obsidian/85 border border-glass-border px-5 py-2.5 rounded-2xl backdrop-blur-md shadow-2xl">
                                <button
                                    onClick={() => setScale(prev => Math.max(prev - 0.15, 0.4))}
                                    className="p-1.5 rounded-lg text-ash hover:text-pearl hover:bg-white/5 transition-all cursor-pointer"
                                    title="Zoom Out"
                                >
                                    <ZoomOut size={16} />
                                </button>
                                <span className="text-xs font-mono text-pearl font-semibold min-w-[50px] text-center">
                                    {Math.round(scale * 100)}%
                                </span>
                                <button
                                    onClick={() => setScale(prev => Math.min(prev + 0.15, 4.0))}
                                    className="p-1.5 rounded-lg text-ash hover:text-pearl hover:bg-white/5 transition-all cursor-pointer"
                                    title="Zoom In"
                                >
                                    <ZoomIn size={16} />
                                </button>
                                <div className="h-4 w-px bg-glass-border" />
                                <button
                                    onClick={() => {
                                        setScale(1.0);
                                        setPan({ x: 0, y: 0 });
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-ash hover:text-pearl hover:bg-white/5 border border-transparent hover:border-glass-border transition-all cursor-pointer"
                                    title="Reset view"
                                >
                                    Reset
                                </button>
                                <div className="h-4 w-px bg-glass-border" />
                                <button
                                    onClick={handleDownload}
                                    className="p-1.5 rounded-lg text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                                    title="Download SVG"
                                >
                                    <Download size={15} />
                                    <span>Download</span>
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
