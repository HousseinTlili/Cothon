import { useState } from 'react';
import { FolderOpen, ExternalLink, Plus, Trash2, Terminal, Globe, Code2, Copy, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';

type Project = {
    id: string;
    name: string;
    path: string;
    type: 'vscode' | 'browser' | 'terminal';
    url?: string;
    color: string;
};

const EDITOR_ICONS: Record<Project['type'], React.ReactNode> = {
    vscode: <Code2 size={18} />,
    browser: <Globe size={18} />,
    terminal: <Terminal size={18} />,
};

const TYPE_COLORS: Record<Project['type'], string> = {
    vscode: 'text-crimson',
    browser: 'text-amber',
    terminal: 'text-gold',
};

const PRESET_PROJECTS: Project[] = [
    { id: '1', name: 'Cothon', path: 'C:/Users/houst/Desktop/Projects/Cothon', type: 'vscode', color: '#dc2626', url: '' },
    { id: '2', name: 'ESPRIT Portal', path: '', type: 'browser', url: 'https://esprit.tn', color: '#f48c06' },
    { id: '3', name: 'GitHub Dashboard', path: '', type: 'browser', url: 'https://github.com', color: '#faa307' },
];

export function ProjectLauncherPage() {
    const [projects, setProjects] = useState<Project[]>(PRESET_PROJECTS);
    const [showForm, setShowForm] = useState(false);
    const [name, setName] = useState('');
    const [path, setPath] = useState('');
    const [url, setUrl] = useState('');
    const [type, setType] = useState<Project['type']>('vscode');
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const addProject = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name) return;
        setProjects((prev) => [
            ...prev,
            { id: crypto.randomUUID(), name, path, url, type, color: '#dc2626' },
        ]);
        setName(''); setPath(''); setUrl('');
        setShowForm(false);
        toast.success('Project added');
    };

    /** Copy path or URL to clipboard, then open URL in new window if browser */
    const handleLaunch = async (p: Project) => {
        if (p.type === 'browser' && p.url) {
            window.open(p.url, '_blank', 'noopener');
        } else {
            const text = p.url || p.path;
            await navigator.clipboard.writeText(text);
            setCopiedId(p.id);
            toast.success('Copied to clipboard');
            setTimeout(() => setCopiedId(null), 2000);
        }
    };

    const removeProject = (id: string) => {
        setProjects((prev) => prev.filter((p) => p.id !== id));
        toast.success('Project removed');
    };

    return (
        <div className="space-y-6 animate-slide-up">
            {/* Header */}
            <PageHeader
                title={
                    <span className="flex items-center gap-3">
                        <FolderOpen size={28} /> Project Launcher
                    </span>
                }
                subtitle="Quick-launch projects, tools, and deep links"
                action={
                    <button onClick={() => setShowForm((v) => !v)}
                        className="flex items-center gap-2 px-4 py-2 bg-crimson hover:bg-fire text-pearl rounded-lg text-sm font-bold transition-colors interactive">
                        <Plus size={16} /> Add Project
                    </button>
                }
            />

            {/* Add form */}
            {showForm && (
                <form onSubmit={addProject} className="glass-surface p-5 grid grid-cols-2 md:grid-cols-3 gap-3 animate-fade-in">
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project Name"
                        className="input-cothon" />
                    <select value={type} onChange={(e) => setType(e.target.value as Project['type'])}
                        className="input-cothon appearance-none">
                        <option value="vscode">VS Code</option>
                        <option value="browser">Browser URL</option>
                        <option value="terminal">Terminal / Path</option>
                    </select>
                    {type === 'browser' ? (
                        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..."
                            className="input-cothon" />
                    ) : (
                        <input value={path} onChange={(e) => setPath(e.target.value)} placeholder="C:/path/to/project"
                            className="input-cothon" />
                    )}
                    <button type="submit" className="col-span-2 md:col-span-1 bg-crimson hover:bg-fire text-pearl rounded-lg py-2 text-sm font-bold interactive transition-colors">
                        Save Project
                    </button>
                </form>
            )}

            {/* Projects grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.map((p) => {
                    const copied = copiedId === p.id;
                    return (
                        <div key={p.id}
                            className="glass-surface p-5 rounded-xl flex flex-col gap-3 group hover:border-amber/40 transition-all"
                            style={{ borderLeft: `4px solid ${p.color}` }}>
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                    <span className={cn(TYPE_COLORS[p.type])}>{EDITOR_ICONS[p.type]}</span>
                                    <div>
                                        <h3 className="font-semibold text-pearl">{p.name}</h3>
                                        <p className="text-xs text-ash/60 mt-0.5 font-mono truncate max-w-[180px]">
                                            {p.url || p.path || '—'}
                                        </p>
                                    </div>
                                </div>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button onClick={() => removeProject(p.id)}
                                            className="opacity-0 group-hover:opacity-100 text-ash hover:text-flame transition-opacity">
                                            <Trash2 size={14} />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent>Remove Project</TooltipContent>
                                </Tooltip>
                            </div>
                            <button onClick={() => handleLaunch(p)}
                                className="flex items-center justify-center gap-2 w-full py-2 rounded-lg bg-midnight border border-glass-border hover:border-crimson hover:text-pearl text-ash text-sm transition-colors interactive">
                                {copied ? <><Check size={14} className="text-pearl" /> Copied!</> :
                                    p.type === 'browser'
                                        ? <><ExternalLink size={14} /> Open URL</>
                                        : <><Copy size={14} /> Copy Path</>}
                            </button>
                        </div>
                    );
                })}
            </div>

            {projects.length === 0 && (
                <EmptyState
                    icon={<FolderOpen />}
                    title="No projects added yet"
                    subtitle="Add a VS Code project, browser URL, or terminal path."
                />
            )}
        </div>
    );
}
