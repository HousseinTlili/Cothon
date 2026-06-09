import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, fadeUp } from '../../lib/animations';
import { useAppStore } from '../../stores';
import {
    Settings, Moon, Sun, Database, Info,
    Palette, Shield, Bell, KeyRound, Waves, Cpu, TreePine, LayoutGrid,
    Sparkles, Trash2, Edit3, Lock, Plus, Eye
} from 'lucide-react';
import { User } from 'lucide-react';
import { cn } from '../../lib/utils';
import { toast } from 'sonner';
import { invoke } from '@tauri-apps/api/core';
import { TemplateEditorModal } from '../../components/shared/TemplateEditorModal';

type SettingsTab = 'profile' | 'appearance' | 'spaces' | 'ai' | 'templates' | 'database' | 'notifications' | 'about';

const DB_PATH = '../cothon.db (SQLite via rusqlite)';

export function SettingsPage() {
    const { 
        theme, setTheme, userName, profilePicture, updateUserProfile, 
        visibleSpaces, toggleSpaceVisibility,
        templates, loadTemplates, deleteTemplate
    } = useAppStore();
    const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
    const [editName, setEditName] = useState(userName);
    const [isEditorOpen, setIsEditorOpen] = useState(false);
    const [selectedTemplateForEdit, setSelectedTemplateForEdit] = useState<any | null>(null);
    const [notifExams, setNotifExams] = useState(true);
    const [notifRevision, setNotifRevision] = useState(true);
    const [notifManga, setNotifManga] = useState(false);

    // AI Companion settings
    const [aiProvider, setAiProvider] = useState<'ollama' | 'groq'>('ollama');
    const [ollamaEndpoint, setOllamaEndpoint] = useState('http://localhost:11434');
    const [ollamaModel, setOllamaModel] = useState('qwen3.5:9b');
    const [ollamaEmbeddingModel, setOllamaEmbeddingModel] = useState('nomic-embed-text');
    const [groqApiKey, setGroqApiKey] = useState('');

    useEffect(() => {
        // Fetch AI settings from db preferences
        invoke<string | null>('get_user_preference', { key: 'aiProvider' }).then(val => {
            if (val) setAiProvider(val as any);
        });
        invoke<string | null>('get_user_preference', { key: 'ollamaEndpoint' }).then(val => {
            if (val) setOllamaEndpoint(val);
        });
        invoke<string | null>('get_user_preference', { key: 'ollamaModel' }).then(val => {
            if (val) setOllamaModel(val);
        });
        invoke<string | null>('get_user_preference', { key: 'ollamaEmbeddingModel' }).then(val => {
            if (val) setOllamaEmbeddingModel(val);
        });
        invoke<string | null>('get_user_preference', { key: 'groqApiKey' }).then(val => {
            if (val) setGroqApiKey(val);
        });
    }, []);

    useEffect(() => {
        if (activeTab === 'templates') {
            loadTemplates();
        }
    }, [activeTab, loadTemplates]);

    const handleSaveAiSettings = async () => {
        try {
            await invoke('set_user_preference', { key: 'aiProvider', value: aiProvider });
            await invoke('set_user_preference', { key: 'ollamaEndpoint', value: ollamaEndpoint });
            await invoke('set_user_preference', { key: 'ollamaModel', value: ollamaModel });
            await invoke('set_user_preference', { key: 'ollamaEmbeddingModel', value: ollamaEmbeddingModel });
            await invoke('set_user_preference', { key: 'groqApiKey', value: groqApiKey });
            toast.success('AI Settings saved successfully');
        } catch (e) {
            console.error(e);
            toast.error('Failed to save AI Settings');
        }
    };

    const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
        { id: 'profile', label: 'Profile', icon: <User size={15} /> },
        { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
        { id: 'spaces', label: 'Spaces', icon: <LayoutGrid size={15} /> },
        { id: 'ai', label: 'AI Companion', icon: <Cpu size={15} /> },
        { id: 'templates', label: 'Note Templates', icon: <Sparkles size={15} /> },
        { id: 'database', label: 'Database', icon: <Database size={15} /> },
        { id: 'notifications', label: 'Notifications', icon: <Bell size={15} /> },
        { id: 'about', label: 'About', icon: <Info size={15} /> },
    ];

    const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = reader.result as string;
            updateUserProfile(editName, base64String);
        };
        reader.readAsDataURL(file);
    };

    const handleSaveProfile = () => {
        updateUserProfile(editName, profilePicture);
        toast.success('Profile updated successfully');
    };

    return (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="w-full h-full overflow-y-auto p-6 md:p-7 pb-16 flex flex-col gap-6" style={{ overscrollBehavior: 'contain' }}>
            {/* Header */}
            <motion.header variants={fadeUp} className="flex items-center gap-3 border-b border-glass-border pb-4 shrink-0">
                <Settings size={28} className="text-pearl" />
                <div>
                    <h1 className="text-2xl font-display text-pearl font-bold">Settings</h1>
                    <p className="text-ash text-sm">Customise your Cothon experience</p>
                </div>
            </motion.header>

            {/* Horizontal Tabs Navigation */}
            <motion.div variants={fadeUp} className="border-b border-glass-border flex gap-6 overflow-x-auto scrollbar-none pb-px shrink-0">
                {tabs.map((t) => (
                    <button
                        key={t.id}
                        onClick={() => setActiveTab(t.id)}
                        className={cn(
                            'flex items-center gap-2 py-3 text-sm font-medium border-b-2 transition-all whitespace-nowrap cursor-pointer relative',
                            activeTab === t.id
                                ? 'border-crimson text-pearl'
                                : 'border-transparent text-ash hover:text-pearl'
                        )}
                    >
                        <span className={activeTab === t.id ? 'text-crimson' : 'text-ash/60'}>{t.icon}</span>
                        {t.label}
                    </button>
                ))}
            </motion.div>

            {/* Content Container */}
            <motion.div variants={fadeUp} className="w-full flex-1">
                {/* ── Profile ── */}
                {activeTab === 'profile' && (
                    <div className="glass-surface p-6 space-y-8 max-w-4xl">
                        <h2 className="font-display text-gold font-semibold flex items-center gap-2">
                            <User size={18} />Profile Settings
                        </h2>

                        {/* Avatar Section */}
                        <div className="flex items-center gap-6">
                            <div className="relative group cursor-pointer shrink-0">
                                {profilePicture ? (
                                    <img src={profilePicture} alt="Avatar" className="w-24 h-24 rounded-full object-cover border-2 border-glass-border shadow-card" />
                                ) : (
                                    <div className="w-24 h-24 rounded-full bg-indigo-500/20 text-indigo-400 font-bold text-3xl flex items-center justify-center border-2 border-indigo-500/30 shadow-card">
                                        {editName.charAt(0).toUpperCase()}
                                    </div>
                                )}
                                <label className="absolute inset-0 flex items-center justify-center bg-obsidian/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-full cursor-pointer backdrop-blur-sm">
                                    <span className="text-white text-xs font-semibold">Change</span>
                                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                                </label>
                            </div>
                            <div>
                                <h3 className="text-lg font-display text-pearl">Profile Picture</h3>
                                <p className="text-sm text-ash mb-3">Upload a new avatar (max 2MB recommended).</p>
                                <label className="px-4 py-2 bg-midnight border border-glass-border rounded-lg text-sm text-pearl hover:bg-abyss hover:text-white transition-colors cursor-pointer inline-block">
                                    Upload Image
                                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                                </label>
                            </div>
                        </div>

                        {/* Display Name */}
                        <div className="space-y-4 max-w-md">
                            <div>
                                <label className="block text-sm font-medium text-pearl mb-1">Display Name</label>
                                <input
                                    type="text"
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="w-full bg-abyss border border-glass-border rounded-lg px-4 py-2 text-pearl focus:outline-none focus:border-crimson/50"
                                    placeholder="Enter your name"
                                />
                            </div>
                            <button
                                onClick={handleSaveProfile}
                                className="px-6 py-2 bg-crimson hover:bg-fire text-pearl font-medium rounded-lg shadow-glow-crimson transition-all cursor-pointer"
                            >
                                Save Profile
                            </button>
                        </div>
                    </div>
                )}

                {/* ── Appearance ── */}
                {activeTab === 'appearance' && (
                    <div className="glass-surface p-6 space-y-6 max-w-4xl">
                        <h2 className="font-display text-gold font-semibold flex items-center gap-2"><Palette size={18} />Appearance</h2>

                        {/* Theme */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-pearl">Theme</label>
                            <div className="flex gap-3 flex-wrap">
                                {(
                                    [
                                        { id: 'dark' as const, label: 'Deep Fire', icon: <Moon size={16} /> },
                                        { id: 'light' as const, label: 'Light', icon: <Sun size={16} /> },
                                        { id: 'ocean' as const, label: 'Ocean Depth', icon: <Waves size={16} /> },
                                        { id: 'cyberpunk' as const, label: 'Cyberpunk', icon: <Cpu size={16} /> },
                                        { id: 'forest' as const, label: 'Forest Canvas', icon: <TreePine size={16} /> },
                                    ] as const
                                ).map((t) => (
                                    <button key={t.id} onClick={() => setTheme(t.id)}
                                        className={cn(
                                            'flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-all cursor-pointer',
                                            theme === t.id
                                                ? 'bg-crimson/20 border-crimson text-pearl shadow-glow-crimson'
                                                : 'border-glass-border text-ash hover:border-amber hover:text-pearl'
                                        )}>
                                        {t.icon} {t.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Color Palette preview */}
                        <div className="space-y-4">
                            <label className="text-sm font-medium text-pearl">Current Colour Palette ({theme})</label>
                            <div className="flex gap-2 flex-wrap">
                                {[
                                    { name: 'Obsidian', css: 'var(--color-obsidian)' },
                                    { name: 'Abyss', css: 'var(--color-abyss)' },
                                    { name: 'Crimson', css: 'var(--color-crimson)' },
                                    { name: 'Flame', css: 'var(--color-flame)' },
                                    { name: 'Amber', css: 'var(--color-amber)' },
                                    { name: 'Gold', css: 'var(--color-gold)' },
                                    { name: 'Pearl', css: 'var(--color-pearl)' },
                                ].map((c) => (
                                    <div key={c.name} className="flex flex-col items-center gap-2">
                                        <div className="w-10 h-10 rounded-full border-2 border-glass-border shadow-card" style={{ backgroundColor: c.css }} />
                                        <span className="text-xs text-ash/80 font-medium">{c.name}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Font preview */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-pearl">Typography</label>
                            <div className="glass-surface p-4 rounded-lg space-y-1">
                                <p className="font-display text-2xl text-pearl">Display Font (Outfit)</p>
                                <p className="font-sans text-sm text-ash">Body text — Outfit / system-ui</p>
                                <p className="font-mono text-xs text-ash/70">Monospace — JetBrains Mono</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── AI Companion ── */}
                {activeTab === 'ai' && (
                    <div className="glass-surface p-6 space-y-6 max-w-4xl">
                        <h2 className="font-display text-gold font-semibold flex items-center gap-2">
                            <Cpu size={18} />AI Companion Settings
                        </h2>

                        <div className="space-y-4 max-w-xl">
                            <div>
                                <label className="block text-sm font-medium text-pearl mb-1.5">AI Provider</label>
                                <div className="flex gap-3">
                                    {[
                                        { id: 'ollama', label: 'Local Ollama' },
                                        { id: 'groq', label: 'Cloud Groq API' }
                                    ].map((p) => (
                                        <button
                                            key={p.id}
                                            type="button"
                                            onClick={() => setAiProvider(p.id as any)}
                                            className={cn(
                                                'px-4 py-2 rounded-lg border text-sm font-medium transition-all cursor-pointer',
                                                aiProvider === p.id
                                                    ? 'bg-crimson/20 border-crimson text-pearl'
                                                    : 'border-glass-border text-ash hover:border-ash/50'
                                            )}
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {aiProvider === 'ollama' ? (
                                <>
                                    <div>
                                        <label className="block text-sm font-medium text-pearl mb-1">Ollama API Endpoint</label>
                                        <input
                                            type="text"
                                            value={ollamaEndpoint}
                                            onChange={(e) => setOllamaEndpoint(e.target.value)}
                                            className="w-full bg-abyss border border-glass-border rounded-lg px-4 py-2 text-pearl focus:outline-none focus:border-crimson/50 text-sm"
                                            placeholder="http://localhost:11434"
                                        />
                                        <p className="text-[11px] text-ash/60 mt-1">Make sure Ollama is running on your machine.</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-pearl mb-1">Ollama Model Name</label>
                                        <input
                                            type="text"
                                            value={ollamaModel}
                                            onChange={(e) => setOllamaModel(e.target.value)}
                                            className="w-full bg-abyss border border-glass-border rounded-lg px-4 py-2 text-pearl focus:outline-none focus:border-crimson/50 text-sm"
                                            placeholder="qwen3.5:9b"
                                        />
                                        <p className="text-[11px] text-ash/60 mt-1">For example: <code>qwen3.5:9b</code>, <code>dolphin-llama3</code>, or <code>gemma2:latest</code>.</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-pearl mb-1">Ollama Embedding Model Name</label>
                                        <input
                                            type="text"
                                            value={ollamaEmbeddingModel}
                                            onChange={(e) => setOllamaEmbeddingModel(e.target.value)}
                                            className="w-full bg-abyss border border-glass-border rounded-lg px-4 py-2 text-pearl focus:outline-none focus:border-crimson/50 text-sm"
                                            placeholder="nomic-embed-text"
                                        />
                                        <p className="text-[11px] text-ash/60 mt-1">For example: <code>nomic-embed-text</code> or <code>bge-large-en-v1.5</code>.</p>
                                    </div>
                                </>
                            ) : (
                                <div>
                                    <label className="block text-sm font-medium text-pearl mb-1">Groq API Key</label>
                                    <input
                                        type="password"
                                        value={groqApiKey}
                                        onChange={(e) => setGroqApiKey(e.target.value)}
                                        className="w-full bg-abyss border border-glass-border rounded-lg px-4 py-2 text-pearl focus:outline-none focus:border-crimson/50 text-sm font-mono"
                                        placeholder="gsk_..."
                                    />
                                </div>
                            )}

                            <div className="pt-2">
                                <button
                                    onClick={handleSaveAiSettings}
                                    className="px-6 py-2 bg-crimson hover:bg-fire text-pearl font-medium rounded-lg shadow-glow-crimson transition-all text-sm cursor-pointer"
                                >
                                    Save AI Config
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Database ── */}
                {activeTab === 'database' && (
                    <div className="glass-surface p-6 space-y-5 max-w-4xl">
                        <h2 className="font-display text-gold font-semibold flex items-center gap-2"><Database size={18} />Database</h2>

                        <div className="space-y-4">
                            <SettingRow
                                label="Engine"
                                value="SQLite (via rusqlite)"
                                badge="native"
                            />
                            <SettingRow label="Schema Manager" value="Prisma ORM v7" badge="migrated" />
                            <SettingRow label="Database File" value={DB_PATH} />
                            <SettingRow label="Foreign Keys" value="Enabled (PRAGMA)" />
                            <SettingRow label="Mode" value="WAL Journal (default)" />
                        </div>

                        <div className="pt-2 border-t border-glass-border">
                            <p className="text-xs text-ash/60 flex items-center gap-2">
                                <Shield size={12} />
                                All data is stored locally. Nothing leaves your machine.
                            </p>
                        </div>
                    </div>
                )}

                {/* ── Spaces ── */}
                {activeTab === 'spaces' && (
                    <div className="glass-surface p-6 space-y-5 max-w-4xl">
                        <h2 className="font-display text-gold font-semibold flex items-center gap-2">
                            <LayoutGrid size={18} />Sidebar Spaces
                        </h2>
                        <p className="text-sm text-ash mb-4">
                            Choose which modules and vaults you want to show on the sidebar. Hidden spaces remain fully functional, but their sidebar buttons will be hidden.
                        </p>

                        <div className="space-y-1 bg-abyss/30 border border-glass-border rounded-xl px-5 py-2 divide-y divide-glass-border/30">
                            <Toggle
                                label="Academic Space"
                                description="Track exams, courses, and schedules"
                                checked={visibleSpaces.academic}
                                onChange={() => toggleSpaceVisibility('academic')}
                            />
                            <Toggle
                                label="Projects Hub"
                                description="Manage developer/study projects and progress heatmaps"
                                checked={visibleSpaces.projects}
                                onChange={() => toggleSpaceVisibility('projects')}
                            />
                            <Toggle
                                label="Inbox Space"
                                description="Triaging capture deck and quick capture inbox"
                                checked={visibleSpaces.inbox}
                                onChange={() => toggleSpaceVisibility('inbox')}
                            />
                            <Toggle
                                label="Music Vault"
                                description="Local Spotify music library and persistent player"
                                checked={visibleSpaces.music}
                                onChange={() => toggleSpaceVisibility('music')}
                            />
                            <Toggle
                                label="Book Vault"
                                description="Study books library and offline PDF.js viewer"
                                checked={visibleSpaces.books}
                                onChange={() => toggleSpaceVisibility('books')}
                            />
                            <Toggle
                                label="Manga Vault"
                                description="Track ongoing manga series and drop calendars"
                                checked={visibleSpaces.manga}
                                onChange={() => toggleSpaceVisibility('manga')}
                            />
                            <Toggle
                                label="Anime Vault"
                                description="Manage anime watchlists and broadcast calendars"
                                checked={visibleSpaces.anime}
                                onChange={() => toggleSpaceVisibility('anime')}
                            />
                            <Toggle
                                label="Series Vault"
                                description="Track TV shows and web series"
                                checked={visibleSpaces.series}
                                onChange={() => toggleSpaceVisibility('series')}
                            />
                        </div>
                    </div>
                )}

                {/* ── Notifications ── */}
                {activeTab === 'notifications' && (
                    <div className="glass-surface p-6 space-y-5 max-w-4xl">
                        <h2 className="font-display text-gold font-semibold flex items-center gap-2"><Bell size={18} />Notifications</h2>
                        <p className="text-sm text-ash mb-4">Control which in-app alerts are shown. (OS-level notifications require Tauri plugin — roadmap v0.3.)</p>

                        <div className="space-y-1 bg-abyss/30 border border-glass-border rounded-xl px-5 py-2 divide-y divide-glass-border/30">
                            <Toggle label="Upcoming Exam Reminders" description="Alert 3 days before each exam" checked={notifExams} onChange={setNotifExams} />
                            <Toggle label="Revision Block Due" description="Alert when a SM-2 block is due for review" checked={notifRevision} onChange={setNotifRevision} />
                            <Toggle label="New Manga Chapters" description="Alert when a tracked series updates (requires Jikan polling)" checked={notifManga} onChange={setNotifManga} />
                        </div>
                    </div>
                )}

                {/* ── About ── */}
                {activeTab === 'about' && (
                    <div className="glass-surface p-6 space-y-5 max-w-4xl">
                        <h2 className="font-display text-gold font-semibold flex items-center gap-2"><Info size={18} />About Cothon</h2>

                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-crimson to-flame flex items-center justify-center shadow-glow-crimson">
                                <span className="text-2xl font-display font-bold text-pearl">C</span>
                            </div>
                            <div>
                                <h3 className="text-xl font-display font-bold text-pearl">Cothon</h3>
                                <p className="text-ash text-sm">Local-first Life OS · v0.2.0</p>
                                <p className="text-ash/60 text-xs mt-0.5">Inspired by the military harbor of Carthage</p>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <SettingRow label="Frontend" value="React 19 + TypeScript + Vite" />
                            <SettingRow label="UI Layer" value="Tailwind CSS v4 + Glassmorphism" />
                            <SettingRow label="Backend" value="Tauri v2 (Rust)" />
                            <SettingRow label="State" value="Zustand + persist middleware" />
                            <SettingRow label="Database" value="SQLite · Prisma ORM · rusqlite" />
                            <SettingRow label="Author" value="ESPRIT Engineering Student · Tunisia" />
                            <SettingRow label="Hardware" value="Dell G15 · i7 13th Gen · RTX 4060" />
                        </div>

                        <div className="flex gap-3 pt-2">
                            <a href="https://tauri.app" target="_blank" rel="noreferrer"
                                className="text-xs text-ash hover:text-crimson transition-colors flex items-center gap-1">
                                <KeyRound size={12} />Tauri Docs
                            </a>
                            <span className="text-ash/30">·</span>
                            <a href="https://jikan.moe" target="_blank" rel="noreferrer"
                                className="text-xs text-ash hover:text-amber transition-colors">Jikan API</a>
                        </div>
                    </div>
                )}

                {/* ── Note Templates ── */}
                {activeTab === 'templates' && (
                    <div className="glass-surface p-6 space-y-6 max-w-4xl text-left">
                        <div className="flex justify-between items-center border-b border-glass-border/20 pb-4">
                            <div>
                                <h2 className="font-display text-gold font-semibold flex items-center gap-2">
                                    <Sparkles size={18} className="text-amber" />
                                    Note Templates
                                </h2>
                                <p className="text-xs text-ash mt-1">Manage standard blueprints for courses, notes, and logs.</p>
                            </div>
                            <button
                                onClick={() => {
                                    setSelectedTemplateForEdit(null);
                                    setIsEditorOpen(true);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-pearl rounded-lg text-xs font-bold transition-all interactive cursor-pointer"
                            >
                                <Plus size={14} /> New Template
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-1 scrollbar-thin">
                            {templates.map((t) => (
                                <div
                                    key={t.id}
                                    className="glass-surface border border-glass-border/30 rounded-xl p-4 flex flex-col justify-between h-36 bg-gradient-to-br from-midnight/20 to-abyss/30 relative group"
                                >
                                    <div>
                                        <div className="flex justify-between items-start">
                                            <h4 className="font-bold text-pearl text-sm truncate max-w-[70%]">
                                                {t.name}
                                            </h4>
                                            <span className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-white/5 text-ash/80 border border-glass-border/30">
                                                {t.category}
                                            </span>
                                        </div>
                                        <p className="text-xs text-ash/70 mt-2 line-clamp-2 font-mono text-[10px] leading-relaxed">
                                            {t.markdownBody}
                                        </p>
                                    </div>
                                    <div className="flex justify-between items-center border-t border-glass-border/10 pt-2 mt-auto">
                                        <span className="text-[9px] text-ash/40 font-mono">
                                            {t.isDefault ? 'Standard Default' : 'Custom User'}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedTemplateForEdit(t);
                                                    setIsEditorOpen(true);
                                                }}
                                                className="p-1 rounded hover:bg-white/5 text-ash hover:text-pearl transition-all cursor-pointer"
                                                title={t.isDefault ? 'View Template' : 'Edit Template'}
                                            >
                                                {t.isDefault ? <Eye size={13} /> : <Edit3 size={13} />}
                                            </button>
                                            {!t.isDefault && (
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        if (window.confirm('Delete this template permanently?')) {
                                                            try {
                                                                await deleteTemplate(t.id);
                                                                toast.success('Template deleted');
                                                                loadTemplates();
                                                            } catch (e) {
                                                                toast.error('Failed to delete template');
                                                            }
                                                        }
                                                    }}
                                                    className="p-1 rounded hover:bg-white/5 text-ash hover:text-flame transition-all cursor-pointer"
                                                    title="Delete Template"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            )}
                                            {t.isDefault && (
                                                <span className="text-ash/40 p-1" title="System templates are locked">
                                                    <Lock size={13} />
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </motion.div>

            <TemplateEditorModal
                isOpen={isEditorOpen}
                onClose={() => setIsEditorOpen(false)}
                templateToEdit={selectedTemplateForEdit}
                onSaveSuccess={() => loadTemplates()}
            />
        </motion.div>
    );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function SettingRow({ label, value, badge }: { label: string; value: string; badge?: string }) {
    return (
        <div className="flex items-center justify-between py-2 border-b border-glass-border/30 last:border-0">
            <span className="text-sm text-ash">{label}</span>
            <div className="flex items-center gap-2">
                <span className="text-sm text-pearl font-mono">{value}</span>
                {badge && (
                    <span className="text-xs bg-crimson/20 text-crimson border border-crimson/30 px-2 py-0.5 rounded-full">{badge}</span>
                )}
            </div>
        </div>
    );
}

function Toggle({ label, description, checked, onChange }: {
    label: string; description: string;
    checked: boolean; onChange: (v: boolean) => void;
}) {
    return (
        <div className="flex items-center justify-between gap-4 py-3.5 border-b border-glass-border/30 last:border-0">
            <div className="flex-1 min-w-0 pr-4 text-left">
                <p className="text-sm font-medium text-pearl">{label}</p>
                <p className="text-xs text-ash/60 mt-0.5">{description}</p>
            </div>
            <button
                type="button"
                onClick={() => onChange(!checked)}
                className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                    checked ? 'bg-crimson shadow-[0_0_10px_rgba(99,102,241,0.3)]' : 'bg-zinc-800/80'
                )}>
                <span className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-pearl shadow-md transition duration-200 ease-in-out',
                    checked ? 'translate-x-5' : 'translate-x-0'
                )} />
            </button>
        </div>
    );
}
