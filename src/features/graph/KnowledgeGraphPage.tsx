import { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { useAppStore } from '../../stores';
import { tauriApi } from '../../services/tauriApi';
import { MarkdownEditor } from '../../components/shared/MarkdownEditor';
import { 
    Network, Search, ZoomIn, ZoomOut, Maximize2, 
    X, BookText, FolderOpen, BookOpen, FileText, Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../../lib/utils';

export default function KnowledgeGraphPage() {
    const {
        loadNotes
    } = useAppStore();

    const [graphData, setGraphData] = useState<{ nodes: any[]; edges: any[] }>({ nodes: [], edges: [] });
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedNote, setSelectedNote] = useState<any | null>(null);
    const [editorValue, setEditorValue] = useState('');
    const [hoveredNode, setHoveredNode] = useState<any | null>(null);
    const [forceActive, setForceActive] = useState(true);

    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const simulationRef = useRef<any>(null);
    const zoomBehaviorRef = useRef<any>(null);

    // Initial load
    useEffect(() => {
        loadNotes();
        fetchGraphData();
    }, [loadNotes]);

    const fetchGraphData = async () => {
        setIsLoading(true);
        try {
            const data = await tauriApi.note.getGraphData();
            setGraphData(data);
            // If the graph is huge, default force to false to save performance
            if (data.nodes.length > 300) {
                setForceActive(false);
            }
        } catch (e) {
            console.error('Failed to fetch graph data:', e);
            toast.error('Failed to load knowledge graph');
        } finally {
            setIsLoading(false);
        }
    };

    // Load active note content when selected
    useEffect(() => {
        if (selectedNote) {
            tauriApi.note.get(selectedNote.id).then((n) => {
                setEditorValue(n.content);
            }).catch(console.error);
        }
    }, [selectedNote?.id]);

    // Handle note edits from the graph sidebar
    const handleEditorChange = (newVal: string) => {
        if (!selectedNote) return;
        setEditorValue(newVal);

        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = setTimeout(async () => {
            try {
                await tauriApi.note.update(selectedNote.id, selectedNote.title, newVal);
                // Sync links in database
                await tauriApi.note.syncLinks(selectedNote.id, newVal);
                // Refresh graph data to show new links/edges
                const data = await tauriApi.note.getGraphData();
                setGraphData(data);
            } catch (err) {
                console.error('Failed to save note from graph page:', err);
            }
        }, 1500);
    };

    // Cleanup save timeout
    useEffect(() => {
        return () => {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        };
    }, []);

    // Get color by note type
    const getNodeColor = (type: string) => {
        switch (type) {
            case 'subject': return '#34d399'; // Emerald
            case 'project': return '#818cf8'; // Indigo
            case 'daily': return '#fbbf24';   // Amber
            default: return '#a1a1aa';        // Standalone/Zinc
        }
    };

    // Get Lucide Icon for note type
    const getNodeIcon = (type: string) => {
        switch (type) {
            case 'subject': return <BookOpen size={14} className="text-emerald-400" />;
            case 'project': return <FolderOpen size={14} className="text-indigo-400" />;
            case 'daily': return <BookText size={14} className="text-amber" />;
            default: return <FileText size={14} className="text-ash/60" />;
        }
    };

    // D3 Graph rendering engine
    useEffect(() => {
        if (!svgRef.current || graphData.nodes.length === 0) return;

        const width = containerRef.current?.clientWidth || 800;
        const height = containerRef.current?.clientHeight || 600;

        // Clear previous SVG
        const svg = d3.select(svgRef.current);
        svg.selectAll('*').remove();

        // Create main container group to support zoom/pan
        const g = svg.append('g').attr('class', 'graph-content');

        // Configure Zoom and Pan behavior
        const zoom = d3.zoom()
            .scaleExtent([0.15, 4])
            .on('zoom', (event) => {
                g.attr('transform', event.transform);
            });
        zoomBehaviorRef.current = zoom;
        svg.call(zoom as any);

        // Prepare elements (deep cloning data to prevent D3 mutation issues)
        const nodesData = graphData.nodes.map(n => ({ ...n }));
        const edgesData = graphData.edges.map(e => ({ ...e }));

        // Switch layouts: <= 300 nodes -> Force Directed, > 300 nodes -> Static Clustered Layout
        if (forceActive && graphData.nodes.length <= 300) {
            // ── Force-directed Simulation layout ──
            const simulation = d3.forceSimulation(nodesData as any)
                .force('link', d3.forceLink(edgesData).id((d: any) => d.id).distance(80))
                .force('charge', d3.forceManyBody().strength(-150))
                .force('center', d3.forceCenter(width / 2, height / 2))
                .force('collision', d3.forceCollide().radius(25));
            simulationRef.current = simulation;

            // Draw Edges (curved paths or simple lines)
            const link = g.append('g')
                .attr('stroke', 'var(--color-glass-border)')
                .attr('stroke-opacity', 0.25)
                .selectAll('line')
                .data(edgesData)
                .join('line')
                .attr('stroke-width', 1.5);

            // Draw Nodes
            const node = g.append('g')
                .selectAll('g')
                .data(nodesData)
                .join('g')
                .attr('class', 'node-group')
                .call(d3.drag()
                    .on('start', dragstarted)
                    .on('drag', dragged)
                    .on('end', dragended) as any
                )
                .on('click', (_, d: any) => {
                    setSelectedNote(d);
                })
                .on('mouseover', (_, d: any) => {
                    setHoveredNode(d);
                    // Fade out other nodes & links
                    node.style('opacity', (o: any) => (o.id === d.id || isConnected(d.id, o.id) ? 1 : 0.15));
                    link.style('stroke-opacity', (o: any) => (o.source.id === d.id || o.target.id === d.id ? 0.8 : 0.05))
                        .style('stroke', (o: any) => (o.source.id === d.id || o.target.id === d.id ? '#818cf8' : 'var(--color-glass-border)'));
                })
                .on('mouseout', () => {
                    setHoveredNode(null);
                    node.style('opacity', 1);
                    link.style('stroke-opacity', 0.25).style('stroke', 'var(--color-glass-border)');
                });

            // Draw Node Circle Swatches
            node.append('circle')
                .attr('r', (d: any) => (d.id === selectedNote?.id ? 8 : 6))
                .attr('fill', (d: any) => getNodeColor(d.noteType))
                .attr('stroke', (d: any) => (d.id === selectedNote?.id ? '#fff' : '#09090b'))
                .attr('stroke-width', 1.5)
                .attr('class', 'transition-all');

            // Draw Node Text Labels
            node.append('text')
                .text((d: any) => d.title)
                .attr('x', 10)
                .attr('y', 4)
                .style('font-size', '10px')
                .style('font-weight', '500')
                .attr('fill', 'var(--color-pearl)')
                .style('pointer-events', 'none')
                .style('text-shadow', '0 2px 4px rgba(0,0,0,0.8)');

            // Tick updates
            simulation.on('tick', () => {
                link
                    .attr('x1', (d: any) => d.source.x)
                    .attr('y1', (d: any) => d.source.y)
                    .attr('x2', (d: any) => d.target.x)
                    .attr('y2', (d: any) => d.target.y);

                node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
            });

            // Helpers for links highlighting
            const linkedByIndex: { [key: string]: boolean } = {};
            edgesData.forEach((d: any) => {
                linkedByIndex[`${d.source.id},${d.target.id}`] = true;
            });

            function isConnected(a: string, b: string) {
                return linkedByIndex[`${a},${b}`] || linkedByIndex[`${b},${a}`] || a === b;
            }

            // Drag helpers
            function dragstarted(event: any) {
                if (!event.active) simulation.alphaTarget(0.3).restart();
                event.subject.fx = event.subject.x;
                event.subject.fy = event.subject.y;
            }
            function dragged(event: any) {
                event.subject.fx = event.x;
                event.subject.fy = event.y;
            }
            function dragended(event: any) {
                if (!event.active) simulation.alphaTarget(0);
                event.subject.fx = null;
                event.subject.fy = null;
            }

        } else {
            // ── Static Clustered Layout (Radial Clusters) ──
            // Nodes are positioned instantly into distinct radial positions based on type to preserve 60FPS
            const clusters: Record<string, { cx: number; cy: number }> = {
                subject: { cx: width / 3, cy: height / 3 },
                project: { cx: (width * 2) / 3, cy: height / 3 },
                daily: { cx: width / 3, cy: (height * 2) / 3 },
                standalone: { cx: (width * 2) / 3, cy: (height * 2) / 3 }
            };

            // Allocate static positions
            nodesData.forEach((node: any, idx) => {
                const cluster = clusters[node.noteType] || clusters.standalone;
                const angle = (idx * 2 * Math.PI) / 8 + Math.random();
                const radius = 40 + Math.random() * 80;
                node.x = cluster.cx + radius * Math.cos(angle);
                node.y = cluster.cy + radius * Math.sin(angle);
            });

            // Draw links
            g.append('g')
                .attr('stroke', 'var(--color-glass-border)')
                .attr('stroke-opacity', 0.15)
                .selectAll('line')
                .data(edgesData)
                .join('line')
                .attr('stroke-width', 1)
                .attr('x1', (d: any) => {
                    const src = nodesData.find(n => n.id === d.source);
                    return src ? src.x : 0;
                })
                .attr('y1', (d: any) => {
                    const src = nodesData.find(n => n.id === d.source);
                    return src ? src.y : 0;
                })
                .attr('x2', (d: any) => {
                    const tgt = nodesData.find(n => n.id === d.target);
                    return tgt ? tgt.x : 0;
                })
                .attr('y2', (d: any) => {
                    const tgt = nodesData.find(n => n.id === d.target);
                    return tgt ? tgt.y : 0;
                });

            // Draw nodes
            const node = g.append('g')
                .selectAll('g')
                .data(nodesData)
                .join('g')
                .attr('transform', (d: any) => `translate(${d.x},${d.y})`)
                .on('click', (_, d: any) => {
                    setSelectedNote(d);
                })
                .on('mouseover', (_, d: any) => {
                    setHoveredNode(d);
                    node.style('opacity', (o: any) => (o.id === d.id || isConnected(d.id, o.id) ? 1 : 0.15));
                })
                .on('mouseout', () => {
                    setHoveredNode(null);
                    node.style('opacity', 1);
                });

            node.append('circle')
                .attr('r', 5)
                .attr('fill', (d: any) => getNodeColor(d.noteType))
                .attr('stroke', '#09090b')
                .attr('stroke-width', 1);

            node.append('text')
                .text((d: any) => d.title)
                .attr('x', 8)
                .attr('y', 3)
                .style('font-size', '9px')
                .attr('fill', 'var(--color-pearl)')
                .style('pointer-events', 'none');

            // Quick connectivity lookup
            const linksMap = new Set(edgesData.map((e: any) => `${e.source},${e.target}`));
            function isConnected(a: string, b: string) {
                return linksMap.has(`${a},${b}`) || linksMap.has(`${b},${a}`) || a === b;
            }
        }

        // Center on render
        svg.transition().duration(500).call(
            zoom.transform as any,
            d3.zoomIdentity.translate(0, 0).scale(1)
        );

    }, [graphData, forceActive]);

    const handleZoomIn = () => {
        if (zoomBehaviorRef.current && svgRef.current) {
            d3.select(svgRef.current).transition().duration(250).call(zoomBehaviorRef.current.scaleBy, 1.3);
        }
    };

    const handleZoomOut = () => {
        if (zoomBehaviorRef.current && svgRef.current) {
            d3.select(svgRef.current).transition().duration(250).call(zoomBehaviorRef.current.scaleBy, 0.7);
        }
    };

    const handleResetZoom = () => {
        if (zoomBehaviorRef.current && svgRef.current) {
            d3.select(svgRef.current).transition().duration(350).call(
                zoomBehaviorRef.current.transform,
                d3.zoomIdentity
            );
        }
    };

    // Filter nodes by search query
    const filteredNodes = useMemo(() => {
        if (!searchQuery.trim()) return [];
        return graphData.nodes.filter(n => 
            n.title.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [searchQuery, graphData.nodes]);

    const handleSelectSearchedNode = (node: any) => {
        setSelectedNote(node);
        setSearchQuery('');
        
        // Focus zoom on this node
        if (zoomBehaviorRef.current && svgRef.current) {
            const svg = d3.select(svgRef.current);
            const width = containerRef.current?.clientWidth || 800;
            const height = containerRef.current?.clientHeight || 600;
            
            // Search coordinates in nodesData
            const target = d3.select(svgRef.current).selectAll('.node-group')
                .filter((d: any) => d.id === node.id)
                .datum() as any;

            if (target && target.x && target.y) {
                svg.transition().duration(500).call(
                    zoomBehaviorRef.current.transform,
                    d3.zoomIdentity
                        .translate(width / 2 - target.x * 1.5, height / 2 - target.y * 1.5)
                        .scale(1.5)
                );
            }
        }
    };

    return (
        <div className="flex-1 flex h-full overflow-hidden text-left bg-deep/20 relative">
            {/* Graph Visual Canvas */}
            <div className="flex-1 flex flex-col h-full min-w-0 relative" ref={containerRef}>
                {/* SVG Visual Board */}
                {isLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center gap-2">
                        <Loader2 className="animate-spin text-indigo-400" size={24} />
                        <span className="text-xs text-ash/80">Parsing knowledge graph links...</span>
                    </div>
                ) : (
                    <svg ref={svgRef} className="w-full h-full cursor-grab active:cursor-grabbing bg-zinc-950/20" />
                )}

                {/* Search Bar at Top Left */}
                <div className="absolute top-4 left-4 z-10 w-64">
                    <div className="glass-surface border border-glass-border/40 p-2 rounded-xl flex items-center gap-2 bg-zinc-900/60 backdrop-blur-md shadow-lg">
                        <Search size={14} className="text-ash/40" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Find node by title..."
                            className="bg-transparent border-none text-xs text-pearl focus:outline-none placeholder-ash/30 w-full"
                        />
                    </div>
                    {filteredNodes.length > 0 && (
                        <div className="absolute top-11 left-0 right-0 bg-zinc-950 border border-glass-border/40 rounded-xl mt-1 shadow-2xl z-20 overflow-hidden max-h-40 overflow-y-auto scrollbar-thin">
                            {filteredNodes.map(node => (
                                <button
                                    key={node.id}
                                    onClick={() => handleSelectSearchedNode(node)}
                                    className="w-full text-left py-2 px-3 hover:bg-indigo-500/20 text-pearl text-xs font-medium border-b border-glass-border/20 last:border-0 transition-colors"
                                >
                                    {node.title}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Floating HUD controls bottom left */}
                <div className="absolute bottom-4 left-4 z-10 flex flex-col gap-1.5">
                    <div className="flex gap-1 bg-zinc-950 border border-glass-border/40 rounded-xl p-0.5 shadow-lg">
                        <button onClick={handleZoomIn} className="p-2 text-ash hover:text-pearl transition-colors" title="Zoom In">
                            <ZoomIn size={14} />
                        </button>
                        <button onClick={handleZoomOut} className="p-2 text-ash hover:text-pearl transition-colors" title="Zoom Out">
                            <ZoomOut size={14} />
                        </button>
                        <button onClick={handleResetZoom} className="p-2 text-ash hover:text-pearl transition-colors" title="Reset Camera">
                            <Maximize2 size={14} />
                        </button>
                    </div>
                    
                    {graphData.nodes.length > 300 && (
                        <button
                            onClick={() => setForceActive(!forceActive)}
                            className={cn(
                                "px-3 py-1.5 rounded-xl border text-[10px] font-bold tracking-wider uppercase transition-all shadow-lg text-center interactive",
                                forceActive 
                                    ? "bg-amber-500/10 border-amber-500/40 text-amber"
                                    : "bg-white/5 border-glass-border text-ash hover:text-pearl"
                            )}
                        >
                            {forceActive ? "Disable Physics" : "Enable Physics (Warning: Lag)"}
                        </button>
                    )}
                </div>

                {/* Statistics Card at Top Right */}
                <div className="absolute top-4 right-4 z-10 glass-surface border border-glass-border/30 rounded-xl p-3 bg-zinc-900/40 backdrop-blur-md shadow-lg text-[10px] text-ash/85 space-y-1.5 w-40">
                    <h5 className="font-bold text-pearl uppercase tracking-wider text-[9px] border-b border-glass-border/20 pb-1 flex items-center gap-1">
                        <Network size={11} className="text-indigo-400" />
                        Graph Stats
                    </h5>
                    <div className="flex justify-between">
                        <span>Total Notes:</span>
                        <strong className="text-pearl">{graphData.nodes.length}</strong>
                    </div>
                    <div className="flex justify-between">
                        <span>Total Edges:</span>
                        <strong className="text-pearl">{graphData.edges.length}</strong>
                    </div>
                </div>

                {/* Hover node details overlay bottom right */}
                {hoveredNode && (
                    <div className="absolute bottom-4 right-4 z-10 glass-surface border border-glass-border/30 rounded-xl p-3 bg-zinc-900/60 backdrop-blur-md shadow-lg flex items-center gap-2 max-w-xs animate-in fade-in slide-in-from-bottom duration-150">
                        {getNodeIcon(hoveredNode.noteType)}
                        <div className="min-w-0">
                            <h4 className="font-bold text-xs text-pearl truncate leading-tight">{hoveredNode.title}</h4>
                            <p className="text-[9px] text-ash/60 capitalize mt-0.5 font-semibold tracking-wider">Note Type: {hoveredNode.noteType}</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Note Editor Side Drawer (opens when a node is selected) */}
            <div className={cn(
                "glass-surface border-l border-glass-border/30 h-full flex flex-col transition-all duration-300 z-10 overflow-hidden bg-zinc-950/40",
                selectedNote ? "w-[450px]" : "w-0"
            )}>
                {selectedNote && (
                    <div className="flex-1 flex flex-col h-full overflow-hidden">
                        {/* Drawer Header */}
                        <div className="px-6 py-4 border-b border-glass-border/20 flex justify-between items-start flex-shrink-0 bg-zinc-950/20">
                            <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    {getNodeIcon(selectedNote.noteType)}
                                    <span className="text-[10px] uppercase font-bold tracking-widest text-ash/60">{selectedNote.noteType}</span>
                                </div>
                                <h3 className="font-display font-bold text-pearl text-sm truncate">{selectedNote.title}</h3>
                            </div>
                            <button
                                onClick={() => setSelectedNote(null)}
                                className="text-ash hover:text-pearl transition-colors p-1 hover:bg-white/5 rounded interactive"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        {/* Editor Wrapper */}
                        <div className="flex-1 overflow-y-auto p-4 scrollbar-thin flex flex-col bg-transparent">
                            <MarkdownEditor
                                key={selectedNote.id}
                                noteId={selectedNote.id}
                                value={editorValue}
                                onChange={handleEditorChange}
                                placeholder="Write notes linked via [[wiki-links]]..."
                                className="flex-1 h-full"
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
