import { useState, useEffect } from 'react';
import { 
    FolderOpen, Plus, Terminal, Code2, Github, X, FileText, Trello, Clock, 
    Link as LinkIcon, Edit3, Save, Zap, BookOpen, GitBranch, Play, RefreshCw, 
    Trash2, ExternalLink, Palette, Sparkles
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { motion, AnimatePresence } from 'framer-motion';
import { staggerContainer, fadeUp } from '../../lib/animations';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../stores';
import type { Project } from '../system/system.types';
import { invoke } from '@tauri-apps/api/core';
import { ProjectTerminal } from './components/ProjectTerminal';
import { EmptyState } from '../../components/ui/EmptyState';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';
import { ViewToggle } from '../../components/shared/ViewToggle';
import { ProjectCanvasTab } from './components/ProjectCanvasTab';
import { TemplatePickerModal } from '../../components/shared/TemplatePickerModal';

export function ProjectsPage() {
    const {
        projects, fetchProjects, addProject, deleteProject, updateProject,
        activeProjectSprints, activeSprintCards,
        fetchSprints, fetchKanbanCards, addSprint, addKanbanCard, deleteSprint, deleteKanbanCard, updateKanbanCardStatus,
        activeTimerProjectId, activeTimerStart,
        projectGitStatus, projectReadme, projectDepHealth,
        startTimer, stopTimer, updateScratchpad, detectTechStack,
        viewModes, setViewMode, loadViewMode
    } = useAppStore();

    const [selectedProject, setSelectedProject] = useState<Project | null>(null);
    const [selectedSprintId, setSelectedSprintId] = useState<string | null>(null);
    const [showForm, setShowForm] = useState(false);

    // Workspace tabs
    const [activeTab, setActiveTab] = useState<'readme' | 'notes' | 'canvas' | 'scratchpad' | 'git' | 'kanban' | 'terminal'>('readme');
    const [notesContent, setNotesContent] = useState('');
    const [isEditingNotes, setIsEditingNotes] = useState(false);
    const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);
    const [scratchpadText, setScratchpadText] = useState('');

    // Local state for weekly coding hours chart
    const [weeklyStats, setWeeklyStats] = useState<{ totalHours: number; dailyHours: number[] } | null>(null);

    // New Sprint/Card form states
    const [newSprintTitle, setNewSprintTitle] = useState('');
    const [newCardTitle, setNewCardTitle] = useState('');

    // Form inputs
    const [name, setName] = useState('');
    const [path, setPath] = useState('');
    const [techStack, setTechStack] = useState('');
    const [githubUrl, setGithubUrl] = useState('');
    const [status, setStatus] = useState('IDEATION');
    const [hardDeadline, setHardDeadline] = useState('');

    // Timer elapsed seconds state
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    // Fetch stats and projects
    const fetchWeeklyStats = async () => {
        try {
            const stats = await invoke<any>('get_coding_weekly_stats');
            setWeeklyStats(stats);
        } catch (e) {
            console.error('Failed to fetch coding stats', e);
        }
    };

    useEffect(() => {
        fetchProjects();
        fetchWeeklyStats();
        loadViewMode('projects');
    }, [fetchProjects, activeTimerProjectId, loadViewMode]);

    const viewMode = (viewModes['projects'] || 'list') as 'list' | 'table';

    // Timer tick effect
    useEffect(() => {
        if (!activeTimerStart) {
            setElapsedSeconds(0);
            return;
        }
        const updateTime = () => {
            const start = new Date(activeTimerStart).getTime();
            const diff = Math.floor((Date.now() - start) / 1000);
            setElapsedSeconds(diff > 0 ? diff : 0);
        };
        updateTime();
        const timer = setInterval(updateTime, 1000);
        return () => clearInterval(timer);
    }, [activeTimerStart]);

    // Set drawer states when selecting project
    useEffect(() => {
        if (selectedProject) {
            fetchSprints(selectedProject.id);
            setNotesContent(selectedProject.developerNotes || '# Developer Notes\nStart typing documentation...');
            setScratchpadText(selectedProject.scratchpad || '');
            setIsEditingNotes(false);
            setActiveTab('readme');
        }
    }, [selectedProject, fetchSprints]);

    useEffect(() => {
        if (activeProjectSprints.length > 0 && !selectedSprintId) {
            setSelectedSprintId(activeProjectSprints[0].id);
        }
    }, [activeProjectSprints, selectedSprintId]);

    useEffect(() => {
        if (selectedSprintId) {
            fetchKanbanCards(selectedSprintId);
        }
    }, [selectedSprintId, fetchKanbanCards]);

    const handleAddProject = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !path) return;
        try {
            await addProject({
                name,
                path,
                description: null,
                editorCmd: 'code',
                icon: null,
                color: '#6366f1',
                techStack: techStack ? JSON.stringify(techStack.split(',').map(s => s.trim())) : null,
                status,
                startDate: new Date().toISOString(),
                hardDeadline: hardDeadline || null,
                githubUrl: githubUrl || null,
                developerNotes: null,
                scratchpad: null,
            });
            setName(''); setPath(''); setTechStack(''); setGithubUrl(''); setHardDeadline(''); setShowForm(false);
            toast.success('Project added successfully');
        } catch (e) {
            console.error('Failed to add project', e);
            toast.error('Failed to add project');
        }
    };

    const getStatusColor = (s: string) => {
        switch (s) {
            case 'IDEATION': return 'text-amber bg-[rgba(244,140,6,0.1)] border-[rgba(244,140,6,0.2)]';
            case 'DEVELOPMENT': return 'text-emerald-400 bg-[rgba(34,197,94,0.1)] border-[rgba(34,197,94,0.2)]';
            case 'MAINTENANCE': return 'text-gold bg-[rgba(255,186,8,0.1)] border-[rgba(255,186,8,0.2)]';
            case 'ARCHIVED': return 'text-ash bg-[rgba(255,255,255,0.05)] border-[rgba(255,255,255,0.1)]';
            default: return 'text-ash bg-[rgba(255,255,255,0.05)] border-[rgba(255,255,255,0.1)]';
        }
    };

    const calculateDaysRemaining = (deadline: string | null) => {
        if (!deadline) return '—';
        const days = Math.ceil((new Date(deadline).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
        return days > 0 ? `${days}d left` : 'Overdue';
    };

    const formatTechStack = (techStr: string | null) => {
        if (!techStr) return [];
        try { return JSON.parse(techStr) as string[]; } catch { return []; }
    };

    const launchCmd = async (project: Project, action: 'vscode' | 'terminal' | 'github' | 'agent') => {
        try {
            if (action === 'vscode') {
                await invoke('open_in_editor', { path: project.path, editorCmd: project.editorCmd });
                toast.success('Launched in editor');
            } else if (action === 'terminal') {
                await invoke('open_in_terminal', { path: project.path });
                toast.success('Terminal opened');
            } else if (action === 'agent') {
                await invoke('run_project_agent', { path: project.path });
                toast.success('Cothon Agent launched');
            } else if (action === 'github' && project.githubUrl) {
                window.open(project.githubUrl, '_blank', 'noopener');
                toast.success('Repository opened');
            }
        } catch (e) {
            console.error('Failed to launch', e);
            toast.error('Failed to execute action');
        }
    };

    const handleDragEnd = async (result: DropResult) => {
        if (!result.destination) return;
        const sourceStatus = result.source.droppableId;
        const destStatus = result.destination.droppableId;
        const cardId = result.draggableId;
        if (sourceStatus !== destStatus) {
            try {
                await updateKanbanCardStatus(cardId, destStatus);
            } catch (e) {
                console.error('Failed to move card', e);
                toast.error('Failed to update card status');
            }
        }
    };

    const handleCreateSprint = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedProject || !newSprintTitle) return;
        const start = new Date();
        const end = new Date(start.getTime() + 14 * 24 * 60 * 60 * 1000);
        try {
            await addSprint({
                projectId: selectedProject.id,
                title: newSprintTitle,
                goal: null,
                startDate: start.toISOString(),
                endDate: end.toISOString(),
            });
            setNewSprintTitle('');
            toast.success('Sprint created');
        } catch (e) {
            console.error('Failed to create sprint', e);
            toast.error('Failed to create sprint');
        }
    };

    const handleCreateCard = async (e: React.FormEvent, status: string) => {
        e.preventDefault();
        if (!selectedSprintId || !newCardTitle) return;
        try {
            await addKanbanCard({
                sprintId: selectedSprintId,
                title: newCardTitle,
                description: null,
                status,
                order: activeSprintCards.filter(c => c.status === status).length,
            });
            setNewCardTitle('');
            toast.success('Card added');
        } catch (e) {
            console.error('Failed to create card', e);
            toast.error('Failed to add card');
        }
    };

    const saveNotes = async () => {
        if (!selectedProject) return;
        try {
            const updatedProj = { ...selectedProject, developerNotes: notesContent };
            await updateProject(selectedProject.id, updatedProj);
            setSelectedProject(updatedProj);
            setIsEditingNotes(false);
            toast.success('Notes saved successfully');
        } catch (e) {
            console.error(e);
            toast.error('Failed to save notes');
        }
    };

    const handleSelectProjectTemplate = (filledContent: string) => {
        setNotesContent(filledContent);
    };

    const handleSaveScratchpadText = async () => {
        if (!selectedProject) return;
        try {
            await updateScratchpad(selectedProject.id, scratchpadText);
            const updatedProj = { ...selectedProject, scratchpad: scratchpadText };
            setSelectedProject(updatedProj);
            toast.success('Terminal scratchpad saved');
        } catch (e) {
            console.error(e);
            toast.error('Failed to save scratchpad');
        }
    };

    const formatElapsed = (seconds: number) => {
        const hrs = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // Calculate dates for visual CSS bar chart
    const getLast7DaysLabels = () => {
        const labels = [];
        const today = new Date();
        for (let i = 6; i >= 0; i--) {
            const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
            labels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
        }
        return labels;
    };
    const chartLabels = getLast7DaysLabels();
    const dailyHours = weeklyStats?.dailyHours || [0, 0, 0, 0, 0, 0, 0];
    const maxHours = Math.max(...dailyHours, 1);

    const activeProjectForTimer = projects.find(p => p.id === activeTimerProjectId);

    return (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="relative h-full flex flex-col pt-1">
            {/* Header / Stats Banner */}
            <motion.div variants={fadeUp} className="px-7 pt-6 pb-4">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-crimson/20 to-flame/10 flex items-center justify-center">
                            <Code2 size={18} className="text-crimson" />
                        </div>
                        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Project Cockpit</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ViewToggle
                            pageKey="projects"
                            modes={['list', 'table']}
                            activeMode={viewMode}
                            onChange={(mode) => setViewMode('projects', mode)}
                        />
                        <button onClick={() => setShowForm(!showForm)}
                            className="btn-fire !w-auto px-4 py-2 text-[13px] cursor-pointer">
                            <Plus size={14} /> New Project
                        </button>
                    </div>
                </div>

                {/* Dashboard Metrics Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-2">
                    {/* Overall Stats Card */}
                    <div className="glass-surface border border-glass-border/30 rounded-xl p-4 flex justify-between items-center bg-gradient-to-br from-midnight/40 to-abyss/40 shadow-lg">
                        <div className="space-y-1">
                            <span className="text-[11px] uppercase tracking-wider text-ash font-semibold block">Development Hub</span>
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl font-extrabold text-pearl">{projects.length}</span>
                                <span className="text-xs text-ash">Total projects</span>
                            </div>
                        </div>
                        <div className="w-10 h-10 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                            <FolderOpen size={20} />
                        </div>
                    </div>

                    {/* Timer Widget Card */}
                    <div className="glass-surface border border-glass-border/30 rounded-xl p-4 flex items-center justify-between bg-gradient-to-br from-midnight/40 to-abyss/40 shadow-lg">
                        {activeTimerProjectId ? (
                            <div className="flex items-center justify-between w-full">
                                <div className="space-y-1">
                                    <span className="text-[11px] uppercase tracking-wider text-crimson font-bold flex items-center gap-1.5 animate-pulse">
                                        <span className="w-1.5 h-1.5 rounded-full bg-crimson" /> Coding Session
                                    </span>
                                    <p className="text-sm font-bold text-pearl max-w-[160px] truncate">{activeProjectForTimer?.name}</p>
                                    <p className="text-[18px] font-mono font-bold text-emerald-400 mt-0.5">{formatElapsed(elapsedSeconds)}</p>
                                </div>
                                <button 
                                    onClick={() => {
                                        stopTimer();
                                        toast.success("Coding session completed and points logged!");
                                    }} 
                                    className="p-3 bg-crimson hover:bg-crimson/80 text-pearl rounded-full shadow-[0_0_12px_rgba(220,38,38,0.4)] transition-all cursor-pointer flex items-center justify-center"
                                    title="Stop Session"
                                >
                                    <Clock size={18} className="animate-spin" style={{ animationDuration: '6s' }} />
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between w-full">
                                <div className="space-y-1">
                                    <span className="text-[11px] uppercase tracking-wider text-ash font-semibold block">Time Tracker</span>
                                    <p className="text-xs text-[#5c5856] leading-snug mt-1 max-w-[180px]">No active coding session. Start tracking from table or drawer.</p>
                                </div>
                                <div className="w-10 h-10 rounded-lg bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)] flex items-center justify-center text-[#5c5856]">
                                    <Clock size={20} />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Weekly equalized chart Card */}
                    <div className="glass-surface border border-glass-border/30 rounded-xl p-4 flex items-center justify-between bg-gradient-to-br from-midnight/40 to-abyss/40 shadow-lg">
                        <div className="space-y-1">
                            <span className="text-[11px] uppercase tracking-wider text-ash font-semibold block">Hours Tracked</span>
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl font-extrabold text-amber">{(weeklyStats?.totalHours || 0).toFixed(1)}h</span>
                                <span className="text-xs text-ash">Life Total</span>
                            </div>
                        </div>
                        {/* CSS Bar Chart */}
                        <div className="flex items-end gap-2 h-10 pr-2">
                            {dailyHours.map((hours, idx) => (
                                <div key={idx} className="flex flex-col items-center gap-1 group/bar relative">
                                    <div 
                                        className={cn(
                                            "w-2 rounded-t transition-all",
                                            hours > 0 
                                                ? "bg-gradient-to-t from-crimson to-flame group-hover/bar:from-amber group-hover/bar:to-flame" 
                                                : "bg-glass-border/40"
                                        )}
                                        style={{ height: `${(hours / maxHours) * 32}px`, minHeight: hours > 0 ? '4px' : '2px' }}
                                    />
                                    <span className="text-[8px] text-[#5c5856] font-bold font-mono">{chartLabels[idx][0]}</span>
                                    {/* Tooltip */}
                                    <div className="absolute bottom-full mb-1 opacity-0 group-hover/bar:opacity-100 transition-opacity bg-black border border-glass-border px-1.5 py-0.5 rounded text-[9px] text-pearl font-mono whitespace-nowrap z-50 pointer-events-none shadow-xl">
                                        {hours.toFixed(1)} hrs
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Add Project Form */}
            <AnimatePresence>
                {showForm && (
                    <motion.form
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        onSubmit={handleAddProject}
                        className="card mx-7 mb-4 !p-5 grid grid-cols-2 md:grid-cols-5 gap-4 overflow-hidden border-[rgba(99,102,241,0.2)]"
                    >
                        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project Name"
                            className="input-cothon col-span-2 md:col-span-1" required />
                        <input value={path} onChange={(e) => setPath(e.target.value)} placeholder="Local Path (C:/...)"
                            className="input-cothon col-span-2 md:col-span-1" required />
                        <input value={techStack} onChange={(e) => setTechStack(e.target.value)} placeholder="Tags (React, Rust)"
                            className="input-cothon col-span-2 md:col-span-1" />
                        <input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="Github URL"
                            className="input-cothon col-span-2 md:col-span-1" />
                        <div className="flex gap-2 col-span-2 md:col-span-1">
                            <select value={status} onChange={(e) => setStatus(e.target.value)}
                                className="input-cothon flex-1 appearance-none">
                                <option value="IDEATION">Ideation</option>
                                <option value="DEVELOPMENT">Development</option>
                                <option value="MAINTENANCE">Maintenance</option>
                            </select>
                            <button type="submit" className="btn-fire !w-auto px-4 text-sm cursor-pointer">
                                Create
                            </button>
                        </div>
                    </motion.form>
                )}
            </AnimatePresence>            {/* High Density Table / Card Grid container */}
            <motion.div variants={fadeUp} className={cn("mx-7 flex-1 flex flex-col min-h-0 overflow-hidden", viewMode === 'table' ? "card !rounded-[14px]" : "")}>
                {viewMode === 'list' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-1 overflow-y-auto scrollbar-thin">
                        {projects.length === 0 ? (
                            <div className="col-span-full py-12 card !rounded-[14px]">
                                <EmptyState
                                    icon={<Code2 />}
                                    title="No projects in workspace."
                                    subtitle="Click New Project to add one."
                                />
                            </div>
                        ) : projects.map((p, index) => {
                            const stack = formatTechStack(p.techStack);
                            const git = projectGitStatus[p.id];
                            const dep = projectDepHealth[p.id];
                            const isTimerActive = activeTimerProjectId === p.id;
                            const isTimerRunning = activeTimerProjectId !== null;

                            return (
                                <motion.div
                                    key={p.id}
                                    initial={{ opacity: 0, y: 15 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    onClick={() => setSelectedProject(p)}
                                    className="glass-surface border border-glass-border/30 hover:border-indigo-500/30 rounded-2xl p-5 bg-gradient-to-br from-midnight/20 to-abyss/30 hover:bg-indigo-500/5 transition-all duration-200 cursor-pointer shadow-lg flex flex-col gap-4 relative overflow-hidden group/card"
                                >
                                    {/* Left Accent Color bar */}
                                    <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: p.color || '#6366f1' }} />
                                    
                                    {/* Card Header: Icon, Name, status */}
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-zinc-850/60 border border-glass-border flex items-center justify-center text-pearl group-hover/card:text-indigo-300 transition-colors">
                                                <FolderOpen size={18} />
                                            </div>
                                            <div className="flex flex-col text-left">
                                                <h3 className="font-bold text-pearl text-base group-hover/card:text-indigo-300 transition-colors">{p.name}</h3>
                                                <span className="text-[10px] text-[#5c5856] font-mono truncate max-w-[160px]">{p.path}</span>
                                            </div>
                                        </div>
                                        <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-widest border", getStatusColor(p.status))}>
                                            {p.status}
                                        </span>
                                    </div>

                                    {/* Badges row: Git branch, dependencies, deadline */}
                                    <div className="flex flex-wrap gap-2 items-center text-left">
                                        {git?.isRepo && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-crimson/10 border border-crimson/20 text-[9px] text-ash font-mono">
                                                <GitBranch size={9} className="text-crimson" /> {git.branch}
                                                {git.modifiedCount > 0 && <span className="text-amber font-extrabold">({git.modifiedCount})</span>}
                                            </span>
                                        )}
                                        {dep && (
                                            <span className={cn(
                                                "inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-950/20 border text-[9px] font-extrabold uppercase tracking-wider",
                                                dep.isClean ? "border-emerald-500/20 text-emerald-400" : "border-amber-500/20 text-amber"
                                            )}>
                                                {dep.statusText}
                                            </span>
                                        )}
                                        {p.hardDeadline && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-950/20 border border-glass-border/30 text-[9px] text-ash font-mono">
                                                <Clock size={9} /> {calculateDaysRemaining(p.hardDeadline)}
                                            </span>
                                        )}
                                    </div>

                                    {/* Tech Stack tags */}
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {stack.slice(0, 4).map((tech, i) => (
                                            <span key={i} className="text-[9px] bg-white/5 text-ash px-2 py-0.5 rounded border border-glass-border/40 font-medium">
                                                {tech}
                                            </span>
                                        ))}
                                        {stack.length > 4 && (
                                            <span className="text-[9px] text-[#5c5856] font-bold">+{stack.length - 4}</span>
                                        )}
                                    </div>

                                    {/* Card Footer Actions (Launch buttons) */}
                                    <div className="flex items-center justify-end gap-2 border-t border-glass-border/20 pt-3 mt-auto" onClick={e => e.stopPropagation()}>
                                        <button
                                            onClick={() => {
                                                if (isTimerActive) {
                                                    stopTimer();
                                                    toast.success('Session completed');
                                                } else {
                                                    startTimer(p.id);
                                                    toast.success('Session started');
                                                }
                                            }}
                                            disabled={isTimerRunning && !isTimerActive}
                                            className={cn(
                                                "p-2 rounded-xl border transition-all text-xs font-semibold flex items-center gap-1.5 interactive",
                                                isTimerActive
                                                    ? "bg-crimson/20 border-crimson text-crimson animate-pulse"
                                                    : "bg-white/5 border-glass-border hover:border-emerald-500 hover:text-emerald-400 text-ash disabled:opacity-40"
                                            )}
                                        >
                                            {isTimerActive ? <Clock size={12} className="animate-spin" /> : <Play size={12} />}
                                            <span>{isTimerActive ? "Stop" : "Track"}</span>
                                        </button>
                                        
                                        <button onClick={() => launchCmd(p, 'agent')} className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 hover:border-indigo-400 text-indigo-300 transition-colors interactive" title="Agent">
                                            <Zap size={12} className="fill-current" />
                                        </button>

                                        <button onClick={() => launchCmd(p, 'terminal')} className="p-2 rounded-xl bg-white/5 border border-glass-border hover:border-amber hover:text-amber text-ash transition-colors interactive">
                                            <Terminal size={12} />
                                        </button>
                                        
                                        <button onClick={() => launchCmd(p, 'vscode')} className="p-2 rounded-xl bg-white/5 border border-glass-border hover:border-amber hover:text-amber text-ash transition-colors interactive">
                                            <Code2 size={12} />
                                        </button>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                ) : (
                    /* High Density Table View */
                    <div className="overflow-x-auto w-full flex-1" style={{ overscrollBehavior: 'contain' }}>
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-[rgba(255,255,255,0.07)] text-[11px] text-[#5c5856] uppercase tracking-[0.1em] bg-[rgba(255,255,255,0.02)]">
                                    <th className="py-3 px-5 font-bold">Project</th>
                                    <th className="py-3 px-5 font-bold">Status</th>
                                    <th className="py-3 px-5 font-bold">Tech Stack</th>
                                    <th className="py-3 px-5 font-bold">Dependencies</th>
                                    <th className="py-3 px-5 font-bold">Deadline</th>
                                    <th className="py-3 px-5 font-bold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {projects.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-12">
                                            <EmptyState
                                                icon={<Code2 />}
                                                title="No projects in workspace."
                                                subtitle="Click New Project to add one."
                                            />
                                        </td>
                                    </tr>
                                ) : projects.map((p, index) => {
                                    const stack = formatTechStack(p.techStack);
                                    const git = projectGitStatus[p.id];
                                    const dep = projectDepHealth[p.id];
                                    const isTimerActive = activeTimerProjectId === p.id;
                                    const isTimerRunning = activeTimerProjectId !== null;

                                    return (
                                        <motion.tr
                                            key={p.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: index * 0.05 }}
                                            onClick={() => setSelectedProject(p)}
                                            className="group border-b border-[rgba(255,255,255,0.04)] hover:bg-[rgba(255,255,255,0.03)] transition-colors cursor-pointer"
                                        >
                                            {/* Project Info & Git Branch info */}
                                            <td className="py-3 px-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.07)] flex items-center justify-center text-amber">
                                                        <FolderOpen size={16} />
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold text-pearl flex items-center gap-2">
                                                            {p.name}
                                                        </span>
                                                        <div className="flex items-center gap-2 mt-0.5 max-w-[280px]">
                                                            <span className="text-[10px] text-[#5c5856] font-mono truncate" title={p.path}>
                                                                {p.path}
                                                            </span>
                                                            {git?.isRepo && (
                                                                <span className="inline-flex items-center gap-0.5 px-1 rounded bg-[rgba(220,38,38,0.1)] border border-crimson/20 text-[9px] text-ash font-mono whitespace-nowrap">
                                                                    <GitBranch size={9} className="text-crimson" /> {git.branch}
                                                                    {git.modifiedCount > 0 && (
                                                                        <span className="text-amber font-extrabold ml-0.5">({git.modifiedCount})</span>
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Status */}
                                            <td className="py-3 px-5">
                                                <span className={cn("inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border", getStatusColor(p.status))}>
                                                    {p.status}
                                                </span>
                                            </td>

                                            {/* Tech Stack */}
                                            <td className="py-3 px-5">
                                                <div className="flex flex-wrap gap-1">
                                                    {stack.slice(0, 3).map((tech, i) => (
                                                        <span key={i} className="text-[10px] bg-[rgba(255,255,255,0.04)] text-ash px-1.5 py-0.5 rounded border border-[rgba(255,255,255,0.07)]">
                                                            {tech}
                                                        </span>
                                                    ))}
                                                    {stack.length > 3 && (
                                                        <span className="text-[10px] text-[#5c5856]">+{stack.length - 3}</span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Outdated Dependencies badge */}
                                            <td className="py-3 px-5">
                                                {dep ? (
                                                    <span className={cn(
                                                        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border uppercase tracking-wider",
                                                        dep.isClean 
                                                            ? "text-emerald-400 bg-emerald-950/20 border-emerald-500/20" 
                                                            : "text-amber bg-amber-950/20 border-amber-500/20 shadow-[0_0_8px_rgba(244,140,6,0.05)]"
                                                    )}>
                                                        <span className={cn("w-1 h-1 rounded-full", dep.isClean ? "bg-emerald-400" : "bg-amber animate-pulse")} />
                                                        {dep.statusText}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-[#5c5856] font-mono animate-pulse">scanning...</span>
                                                )}
                                            </td>

                                            {/* Deadline */}
                                            <td className="py-3 px-5">
                                                <div className="flex items-center gap-2 text-xs text-ash">
                                                    <Clock size={12} className={p.hardDeadline && new Date(p.hardDeadline) < new Date() ? "text-crimson" : "text-[#5c5856]"} />
                                                    <span className={p.hardDeadline && new Date(p.hardDeadline) < new Date() ? "text-crimson font-medium" : ""}>
                                                        {calculateDaysRemaining(p.hardDeadline)}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Actions row */}
                                            <td className="py-3 px-5 text-right space-x-2">
                                                {/* Timer Play/Stop trigger */}
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button 
                                                            onClick={(e) => { 
                                                                e.stopPropagation(); 
                                                                if (isTimerActive) {
                                                                    stopTimer();
                                                                    toast.success('Session completed');
                                                                } else {
                                                                    startTimer(p.id);
                                                                    toast.success('Session started');
                                                                }
                                                            }} 
                                                            disabled={isTimerRunning && !isTimerActive}
                                                            className={cn(
                                                                "p-1.5 rounded-lg border transition-all duration-200 cursor-pointer",
                                                                isTimerActive 
                                                                    ? "bg-crimson/20 border-crimson text-crimson hover:bg-crimson/30 shadow-[0_0_10px_rgba(220,38,38,0.25)] animate-pulse" 
                                                                    : "bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.07)] hover:border-emerald-400 hover:text-emerald-400 text-ash disabled:opacity-40 disabled:cursor-not-allowed"
                                                            )}
                                                        >
                                                            {isTimerActive ? <Clock size={14} className="animate-spin" style={{ animationDuration: '4s' }} /> : <Play size={14} />}
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>{isTimerActive ? "Stop Session" : "Start Session"}</TooltipContent>
                                                </Tooltip>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button onClick={(e) => { e.stopPropagation(); launchCmd(p, 'agent'); }} className="p-1.5 rounded-lg bg-[rgba(99,102,241,0.06)] border border-[rgba(99,102,241,0.15)] hover:border-amber hover:text-amber text-crimson transition-colors cursor-pointer" title="Run Cothon Agent">
                                                            <Zap size={14} className="fill-current" />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>Run Cothon Agent</TooltipContent>
                                                </Tooltip>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button onClick={(e) => { e.stopPropagation(); launchCmd(p, 'terminal'); }} className="p-1.5 rounded-lg bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)] hover:border-amber hover:text-amber text-ash transition-colors cursor-pointer">
                                                            <Terminal size={14} />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>Open Terminal</TooltipContent>
                                                </Tooltip>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button onClick={(e) => { e.stopPropagation(); launchCmd(p, 'vscode'); }} className="p-1.5 rounded-lg bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)] hover:border-amber hover:text-amber text-ash transition-colors cursor-pointer">
                                                            <Code2 size={14} />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>Launch VS Code</TooltipContent>
                                                </Tooltip>
                                            </td>
                                        </motion.tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </motion.div>

            {/* Slide-over Workspace Drawer */}
            <AnimatePresence>
                {selectedProject && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            onClick={() => setSelectedProject(null)}
                            className="absolute inset-0 z-40 bg-obsidian/60 backdrop-blur-sm rounded-xl"
                        />
                        <motion.div
                            initial={{ x: '100%', opacity: 0.8 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '100%', opacity: 0.8 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            className="absolute inset-y-0 right-0 w-full lg:w-3/4 max-w-4xl bg-obsidian border-l border-[rgba(255,255,255,0.07)] z-50 shadow-2xl flex"
                        >
                            {/* Drawer Navigation Icons */}
                            <div className="w-16 flex-shrink-0 bg-[rgba(13,11,18,0.8)] border-r border-[rgba(255,255,255,0.07)] flex flex-col items-center py-6 gap-6 z-10">
                                <button onClick={() => setActiveTab('readme')} className={cn("p-3 rounded-xl transition-all duration-150 cursor-pointer", activeTab === 'readme' ? "bg-[rgba(99,102,241,0.1)] text-crimson border border-[rgba(99,102,241,0.2)]" : "text-[#5c5856] hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]")} title="README.md">
                                    <BookOpen size={20} />
                                </button>
                                <button onClick={() => setActiveTab('notes')} className={cn("p-3 rounded-xl transition-all duration-150 cursor-pointer", activeTab === 'notes' ? "bg-[rgba(99,102,241,0.1)] text-crimson border border-[rgba(99,102,241,0.2)]" : "text-[#5c5856] hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]")} title="Developer Notes">
                                    <FileText size={20} />
                                </button>
                                <button onClick={() => setActiveTab('canvas')} className={cn("p-3 rounded-xl transition-all duration-150 cursor-pointer", activeTab === 'canvas' ? "bg-[rgba(99,102,241,0.1)] text-crimson border border-[rgba(99,102,241,0.2)]" : "text-[#5c5856] hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]")} title="Project Canvases">
                                    <Palette size={20} />
                                </button>
                                <button onClick={() => setActiveTab('scratchpad')} className={cn("p-3 rounded-xl transition-all duration-150 cursor-pointer", activeTab === 'scratchpad' ? "bg-[rgba(99,102,241,0.1)] text-crimson border border-[rgba(99,102,241,0.2)]" : "text-[#5c5856] hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]")} title="Command Scratchpad">
                                    <Terminal size={20} />
                                </button>
                                <button onClick={() => setActiveTab('git')} className={cn("p-3 rounded-xl transition-all duration-150 cursor-pointer", activeTab === 'git' ? "bg-[rgba(99,102,241,0.1)] text-crimson border border-[rgba(99,102,241,0.2)]" : "text-[#5c5856] hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]")} title="Git Activity History">
                                    <GitBranch size={20} />
                                </button>
                                <button onClick={() => setActiveTab('kanban')} className={cn("p-3 rounded-xl transition-all duration-150 cursor-pointer", activeTab === 'kanban' ? "bg-[rgba(99,102,241,0.1)] text-crimson border border-[rgba(99,102,241,0.2)]" : "text-[#5c5856] hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]")} title="Kanban Board">
                                    <Trello size={20} />
                                </button>
                                <button onClick={() => setActiveTab('terminal')} className={cn("p-3 rounded-xl transition-all duration-150 cursor-pointer", activeTab === 'terminal' ? "bg-[rgba(34,197,94,0.1)] text-emerald-400 border border-[rgba(34,197,94,0.2)]" : "text-[#5c5856] hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]")} title="Interactive Terminal">
                                    <Code2 size={20} />
                                </button>
                                
                                <div className="w-8 h-px bg-[rgba(255,255,255,0.07)] my-2" />
                                
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button onClick={() => launchCmd(selectedProject, 'vscode')} className="p-3 text-[#5c5856] hover:text-crimson hover:bg-[rgba(99,102,241,0.08)] rounded-xl transition-colors cursor-pointer">
                                            <Code2 size={20} />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">Launch VS Code</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button onClick={() => launchCmd(selectedProject, 'agent')} className="p-3 text-crimson hover:text-amber hover:bg-[rgba(99,102,241,0.12)] rounded-xl transition-colors cursor-pointer">
                                            <Zap size={20} className="fill-current" />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">Run Cothon Agent</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button onClick={() => launchCmd(selectedProject, 'terminal')} className="p-3 text-[#5c5856] hover:text-flame hover:bg-[rgba(255,255,255,0.05)] rounded-xl transition-colors cursor-pointer">
                                            <Terminal size={20} />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">Open Terminal</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button 
                                            onClick={async () => {
                                                if (window.confirm("Are you sure you want to delete this project?")) {
                                                    await deleteProject(selectedProject.id);
                                                    setSelectedProject(null);
                                                    toast.success("Project deleted successfully");
                                                }
                                            }} 
                                            className="p-3 text-[#5c5856] hover:text-crimson hover:bg-crimson/10 rounded-xl transition-colors cursor-pointer"
                                        >
                                            <Trash2 size={20} />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">Delete Project</TooltipContent>
                                </Tooltip>
                            </div>

                            {/* Drawer Content */}
                            <div className="flex-1 flex flex-col h-full overflow-hidden">
                                <header className="p-6 border-b border-[rgba(255,255,255,0.07)] flex items-start justify-between bg-[rgba(13,11,18,0.4)]">
                                    <div>
                                        <div className="flex items-center gap-3 mb-2 flex-wrap">
                                            <span className={cn("inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border", getStatusColor(selectedProject.status))}>
                                                {selectedProject.status}
                                            </span>
                                            {/* Stack Tag List */}
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                {formatTechStack(selectedProject.techStack).map((tech, idx) => (
                                                    <span key={idx} className="text-[10px] bg-abyss border border-glass-border px-2 py-0.5 rounded font-mono text-ash">
                                                        {tech}
                                                    </span>
                                                ))}
                                                {/* Auto-detect button */}
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button 
                                                            onClick={async () => {
                                                                await detectTechStack(selectedProject.id);
                                                                // Fetch updated project details
                                                                const updated = projects.find(p => p.id === selectedProject.id);
                                                                if (updated) setSelectedProject(updated);
                                                                toast.success('Workspace stack tags detected and updated');
                                                            }}
                                                            className="p-1 rounded bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.07)] text-ash hover:text-amber hover:border-amber transition-colors cursor-pointer"
                                                        >
                                                            <RefreshCw size={10} />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>Auto-detect stack tags</TooltipContent>
                                                </Tooltip>
                                            </div>
                                        </div>
                                        <h2 className="text-3xl font-bold text-pearl mb-1">{selectedProject.name}</h2>
                                        <div className="flex items-center gap-4 text-xs text-[#5c5856] font-mono flex-wrap">
                                            <span className="flex items-center gap-1.5"><FolderOpen size={13} /> {selectedProject.path}</span>
                                            {selectedProject.githubUrl && (
                                                <a href={selectedProject.githubUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-pearl text-[#5c5856] transition-colors">
                                                    <LinkIcon size={13} /> {selectedProject.githubUrl} <ExternalLink size={10} />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                    <button onClick={() => setSelectedProject(null)} className="p-2 text-ash hover:text-pearl bg-[rgba(255,255,255,0.03)] rounded-full border border-[rgba(255,255,255,0.07)] transition-colors cursor-pointer">
                                        <X size={20} />
                                    </button>
                                </header>

                                <div className="flex-1 overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
                                    {/* 1. README TAB */}
                                    {activeTab === 'readme' && (
                                        <div className="p-6 h-full flex flex-col">
                                            <div className="flex items-center justify-between mb-4 flex-shrink-0">
                                                <h3 className="text-xl font-bold text-pearl/80">README.md</h3>
                                                <span className="text-[10px] font-mono text-ash/60 bg-abyss border border-glass-border px-2 py-1 rounded">Read-Only</span>
                                            </div>
                                            <div className="card flex-1 overflow-y-auto !p-6" style={{ overscrollBehavior: 'contain' }}>
                                                {projectReadme[selectedProject.id] ? (
                                                    <div className="prose prose-invert max-w-none prose-pre:bg-[rgba(255,255,255,0.03)] prose-pre:border-[rgba(255,255,255,0.07)] prose-pre:border prose-a:text-amber prose-headings:text-pearl">
                                                        <ReactMarkdown>{projectReadme[selectedProject.id]}</ReactMarkdown>
                                                    </div>
                                                ) : (
                                                    <EmptyState
                                                        icon={<BookOpen />}
                                                        title="No README.md Found"
                                                        subtitle="Place a README.md file in your project directory root to render it here."
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* 2. DEVELOPER NOTES TAB */}
                                    {activeTab === 'notes' && (
                                        <div className="p-6 h-full flex flex-col">
                                            <div className="flex items-center justify-between mb-4 flex-shrink-0">
                                                <h3 className="text-xl font-bold text-pearl/80">Developer Notes</h3>
                                                <div className="flex items-center gap-2">
                                                    {isEditingNotes && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsTemplatePickerOpen(true)}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 text-indigo-300 rounded-lg text-sm transition-colors cursor-pointer"
                                                            title="Choose a template"
                                                        >
                                                            <Sparkles size={16} /> Templates
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => isEditingNotes ? saveNotes() : setIsEditingNotes(true)}
                                                        className="flex items-center gap-2 px-3 py-1.5 bg-[rgba(99,102,241,0.12)] hover:bg-[rgba(99,102,241,0.2)] text-crimson rounded-lg text-sm transition-colors cursor-pointer"
                                                    >
                                                        {isEditingNotes ? <><Save size={16} /> Save</> : <><Edit3 size={16} /> Edit</>}
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="card flex-1 overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
                                                {isEditingNotes ? (
                                                    <textarea
                                                        value={notesContent}
                                                        onChange={(e) => setNotesContent(e.target.value)}
                                                        className="w-full h-full min-h-[400px] input-cothon font-mono text-sm resize-none !rounded-none !border-none !bg-transparent focus:ring-0 focus:outline-none"
                                                    />
                                                ) : (
                                                    <div className="prose prose-invert max-w-none prose-pre:bg-[rgba(255,255,255,0.03)] prose-pre:border-[rgba(255,255,255,0.07)] prose-pre:border prose-a:text-amber">
                                                        <ReactMarkdown>{notesContent || '*No notes added yet.*'}</ReactMarkdown>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* CANVAS WHITEBOARDS TAB */}
                                    {activeTab === 'canvas' && (
                                        <ProjectCanvasTab projectId={selectedProject.id} />
                                    )}

                                    {/* 3. TERMINAL COMMAND SCRATCHPAD */}
                                    {activeTab === 'scratchpad' && (
                                        <div className="p-6 h-full flex flex-col">
                                            <div className="flex items-center justify-between mb-4 flex-shrink-0">
                                                <div>
                                                    <h3 className="text-xl font-bold text-pearl/80">Terminal Scratchpad</h3>
                                                    <p className="text-xs text-[#5c5856] mt-0.5">Quick memo field for docker-compose runs, scripts, and commands</p>
                                                </div>
                                                <button
                                                    onClick={handleSaveScratchpadText}
                                                    className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 rounded-lg text-sm transition-colors cursor-pointer"
                                                >
                                                    <Save size={16} /> Save Memo
                                                </button>
                                            </div>
                                            <div className="card flex-1 overflow-hidden !p-2 border border-glass-border/30 bg-abyss/30">
                                                <textarea
                                                    value={scratchpadText}
                                                    onChange={(e) => setScratchpadText(e.target.value)}
                                                    placeholder="# Commands Scratchpad&#10;docker-compose up -d&#10;cargo run --features=dev&#10;npm run dev"
                                                    className="w-full h-full min-h-[380px] p-4 bg-abyss text-[#a3b18a] font-mono text-xs resize-none border-none focus:ring-0 focus:outline-none rounded-lg"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* 4. GIT TIMELINE TAB */}
                                    {activeTab === 'git' && (
                                        <div className="p-6 h-full flex flex-col">
                                            <div className="flex items-center justify-between mb-4 flex-shrink-0">
                                                <h3 className="text-xl font-bold text-pearl/80">Commit Timeline</h3>
                                                <span className="text-[10px] font-mono text-ash/60 bg-abyss border border-glass-border px-2 py-1 rounded">git log --oneline</span>
                                            </div>
                                            <div className="card flex-1 overflow-y-auto !p-6" style={{ overscrollBehavior: 'contain' }}>
                                                {projectGitStatus[selectedProject.id]?.isRepo ? (
                                                    <div className="space-y-6 font-mono text-xs text-left">
                                                        <div className="flex items-center gap-2 text-pearl border-b border-glass-border pb-3">
                                                            <GitBranch size={16} className="text-crimson" />
                                                            <span className="font-extrabold">{projectGitStatus[selectedProject.id].branch}</span>
                                                            <span className="text-[#5c5856]">({projectGitStatus[selectedProject.id].modifiedCount} modified files)</span>
                                                        </div>
                                                        
                                                        {projectGitStatus[selectedProject.id].commits.length === 0 ? (
                                                            <div className="text-center py-10 text-ash/40">No commits found in branch.</div>
                                                        ) : (
                                                            <div className="relative border-l border-glass-border/40 pl-5 ml-2 space-y-6">
                                                                {projectGitStatus[selectedProject.id].commits.map((commit, idx) => {
                                                                    const spaceIdx = commit.indexOf(' ');
                                                                    const hash = spaceIdx !== -1 ? commit.substring(0, spaceIdx) : commit;
                                                                    const msg = spaceIdx !== -1 ? commit.substring(spaceIdx + 1) : '';
                                                                    return (
                                                                        <div key={idx} className="relative group/commit">
                                                                            {/* Timeline dot */}
                                                                            <div className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full bg-crimson border border-obsidian shadow-[0_0_8px_rgba(220,38,38,0.4)] group-hover/commit:bg-amber transition-colors" />
                                                                            <div className="flex items-start gap-3">
                                                                                <span className="text-crimson font-extrabold select-all">{hash}</span>
                                                                                <span className="text-pearl/80 group-hover/commit:text-pearl transition-colors select-text leading-relaxed">{msg}</span>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <EmptyState
                                                        icon={<Github />}
                                                        title="Not a Git Repository"
                                                        subtitle="This project does not contain a local git repository."
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* 5. KANBAN TAB */}
                                    {activeTab === 'kanban' && (
                                        <div className="p-6 h-full flex flex-col">
                                            <div className="flex items-center justify-between mb-6 flex-shrink-0">
                                                <h3 className="text-xl font-bold text-pearl/80">Sprint Kanbans</h3>
                                                <form onSubmit={handleCreateSprint} className="flex gap-2 w-1/3 min-w-[200px]">
                                                    <input value={newSprintTitle} onChange={e => setNewSprintTitle(e.target.value)} placeholder="New Sprint Title..." className="input-cothon flex-1" />
                                                    <button type="submit" className="btn-fire !w-auto p-2.5 cursor-pointer"><Plus size={16} /></button>
                                                </form>
                                            </div>

                                            {activeProjectSprints.length === 0 ? (
                                                <EmptyState
                                                    icon={<Trello />}
                                                    title="No Sprints Found"
                                                    subtitle="Create your first sprint to start planning."
                                                />
                                            ) : (
                                                <div className="flex flex-col h-full gap-4">
                                                    <div className="flex gap-2 overflow-x-auto pb-2 flex-shrink-0" style={{ overscrollBehavior: 'contain' }}>
                                                        {activeProjectSprints.map(sprint => (
                                                            <div key={sprint.id} className="flex items-center gap-1">
                                                                <button
                                                                    onClick={() => setSelectedSprintId(sprint.id)}
                                                                    className={cn(
                                                                        "px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-150 border cursor-pointer",
                                                                        selectedSprintId === sprint.id
                                                                            ? "bg-[rgba(99,102,241,0.1)] text-crimson border-[rgba(99,102,241,0.2)]"
                                                                            : "bg-[rgba(255,255,255,0.03)] text-ash border-[rgba(255,255,255,0.07)] hover:bg-[rgba(255,255,255,0.05)]"
                                                                    )}
                                                                >
                                                                    {sprint.title}
                                                                </button>
                                                                {/* Sprint Deletion */}
                                                                <button 
                                                                    onClick={async () => {
                                                                        if (window.confirm(`Are you sure you want to delete sprint "${sprint.title}"?`)) {
                                                                            await deleteSprint(sprint.id);
                                                                            setSelectedSprintId(null);
                                                                            toast.success("Sprint deleted");
                                                                        }
                                                                    }}
                                                                    className="p-2 text-ash/40 hover:text-crimson hover:bg-crimson/5 rounded-lg transition-colors cursor-pointer"
                                                                    title="Delete Sprint"
                                                                >
                                                                    <Trash2 size={13} />
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>

                                                    <DragDropContext onDragEnd={handleDragEnd}>
                                                        <div className="flex-1 grid grid-cols-3 gap-4 min-h-[400px]">
                                                            {['BACKLOG', 'DOING', 'DONE'].map((status) => (
                                                                <div key={status} className="card flex flex-col !bg-[rgba(255,255,255,0.015)] min-w-[250px]">
                                                                    <div className="p-3 border-b border-[rgba(255,255,255,0.07)] flex items-center justify-between bg-[rgba(255,255,255,0.02)]">
                                                                        <h4 className="font-semibold text-pearl text-sm flex items-center gap-2">
                                                                            <span className={cn(
                                                                                "w-2 h-2 rounded-full",
                                                                                status === 'BACKLOG' ? "bg-ash" : status === 'DOING' ? "bg-amber" : "bg-emerald-400"
                                                                            )} />
                                                                            {status}
                                                                        </h4>
                                                                        <span className="text-[10px] bg-[rgba(255,255,255,0.05)] text-[#5c5856] px-2 py-0.5 rounded-full">
                                                                            {activeSprintCards.filter(c => c.status === status).length}
                                                                        </span>
                                                                    </div>

                                                                    <Droppable droppableId={status}>
                                                                        {(provided, snapshot) => (
                                                                            <div
                                                                                {...provided.droppableProps}
                                                                                ref={provided.innerRef}
                                                                                className={cn("flex-1 p-3 overflow-y-auto space-y-3", snapshot.isDraggingOver && "bg-[rgba(99,102,241,0.03)]")}
                                                                                style={{ overscrollBehavior: 'contain' }}
                                                                            >
                                                                                {activeSprintCards.filter(c => c.status === status).sort((a, b) => a.order - b.order).map((card, index) => (
                                                                                    <Draggable key={card.id} draggableId={card.id} index={index}>
                                                                                        {(provided, snapshot) => (
                                                                                            <div
                                                                                                ref={provided.innerRef}
                                                                                                {...provided.draggableProps}
                                                                                                {...provided.dragHandleProps}
                                                                                                className={cn(
                                                                                                    "bg-[rgba(13,11,18,0.6)] border border-[rgba(255,255,255,0.07)] p-3 rounded-lg group hover:border-[rgba(99,102,241,0.3)] transition-colors relative flex items-center justify-between",
                                                                                                    snapshot.isDragging ? "shadow-2xl ring-2 ring-crimson z-50 rotate-2" : "shadow-sm"
                                                                                                )}
                                                                                            >
                                                                                                <p className="text-sm font-medium text-pearl leading-snug pr-6">{card.title}</p>
                                                                                                {/* Delete card */}
                                                                                                <button 
                                                                                                    onClick={async () => {
                                                                                                        await deleteKanbanCard(card.id);
                                                                                                        toast.success("Card deleted");
                                                                                                    }}
                                                                                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ash/0 group-hover:text-ash/60 hover:text-crimson/95 transition-all cursor-pointer rounded"
                                                                                                    title="Delete Card"
                                                                                                >
                                                                                                    <Trash2 size={12} />
                                                                                                </button>
                                                                                            </div>
                                                                                        )}
                                                                                    </Draggable>
                                                                                ))}
                                                                                {provided.placeholder}

                                                                                <form onSubmit={e => handleCreateCard(e, status)} className="mt-2 text-sm">
                                                                                    <input
                                                                                        value={newCardTitle}
                                                                                        onChange={e => setNewCardTitle(e.target.value)}
                                                                                        placeholder="+ Add Card"
                                                                                        className="w-full bg-transparent border-none text-ash hover:text-pearl focus:text-pearl placeholder:text-[#5c5856]/40 focus:outline-none focus:ring-1 focus:ring-crimson/50 rounded px-2 py-1 transition-all"
                                                                                    />
                                                                                </form>
                                                                            </div>
                                                                        )}
                                                                    </Droppable>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </DragDropContext>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* 6. INTERACTIVE TERMINAL TAB */}
                                    {activeTab === 'terminal' && selectedProject && (
                                        <div className="flex-1 overflow-hidden h-full">
                                            <ProjectTerminal
                                                projectName={selectedProject.name}
                                                projectPath={selectedProject.path || '.'}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <TemplatePickerModal
                isOpen={isTemplatePickerOpen}
                onClose={() => setIsTemplatePickerOpen(false)}
                onSelect={handleSelectProjectTemplate}
                category="project"
            />
        </motion.div>
    );
}
