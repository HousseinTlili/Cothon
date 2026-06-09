import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckSquare, Calendar, BookOpen, Clock, Trash2, CheckCircle2, AlertCircle, PlayCircle, Loader2, Tv, Clapperboard, Music } from 'lucide-react';
import type { AIChatMessage } from '../ai.types';
import { Mermaid } from './Mermaid';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../stores';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'sonner';

interface Props {
    message: AIChatMessage;
    index: number;
    onActionExecuted?: () => void;
}

// Helper to parse XML attributes from action tag
function parseAttributes(attrString: string): Record<string, string> {
    const attrs: Record<string, string> = {};
    const regex = /(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let match;
    while ((match = regex.exec(attrString)) !== null) {
        attrs[match[1]] = match[2] || match[3] || '';
    }
    return attrs;
}

// Parses content to separate text, mermaid, and action blocks
function parseMessageBlocks(content: string) {
    const blocks: { type: 'text' | 'mermaid' | 'action'; content: string; rawTag?: string; attrs?: Record<string, string> }[] = [];
    const lines = content.split('\n');
    let inMermaid = false;
    let mermaidBuffer: string[] = [];
    let textBuffer: string[] = [];

    const parseActionsInText = (text: string) => {
        const actionRegex = /<action\s+([^>]+?)\s*\/>/gi;
        let lastIndex = 0;
        let match;

        while ((match = actionRegex.exec(text)) !== null) {
            const matchIndex = match.index;
            const fullTag = match[0];
            const attrString = match[1];

            // Push preceding text if any
            const preceding = text.substring(lastIndex, matchIndex);
            if (preceding.trim() !== '') {
                blocks.push({ type: 'text', content: preceding });
            }

            // Parse attributes
            const attrs = parseAttributes(attrString);
            blocks.push({ type: 'action', content: fullTag, rawTag: fullTag, attrs });

            lastIndex = actionRegex.lastIndex;
        }

        // Push remaining text
        const remaining = text.substring(lastIndex);
        if (remaining.trim() !== '') {
            blocks.push({ type: 'text', content: remaining });
        }
    };

    const flushText = () => {
        if (textBuffer.length > 0) {
            const text = textBuffer.join('\n');
            parseActionsInText(text);
            textBuffer = [];
        }
    };

    const flushMermaid = () => {
        if (mermaidBuffer.length > 0) {
            blocks.push({ type: 'mermaid', content: mermaidBuffer.join('\n') });
            mermaidBuffer = [];
        }
    };

    for (const line of lines) {
        if (line.trim().startsWith('```mermaid')) {
            flushText();
            inMermaid = true;
        } else if (inMermaid && line.trim().startsWith('```')) {
            flushMermaid();
            inMermaid = false;
        } else if (inMermaid) {
            mermaidBuffer.push(line);
        } else {
            if (line.trim().startsWith('```')) {
                continue;
            }
            textBuffer.push(line);
        }
    }
    flushText();
    flushMermaid();

    return blocks;
}

function renderContent(content: string) {
    const lines = content.split('\n');
    return lines.map((line, i) => {
        if (line.startsWith('## ')) {
            return <p key={i} className="font-bold text-pearl mt-2 mb-1">{line.slice(3)}</p>;
        }
        if (line.startsWith('# ')) {
            return <p key={i} className="font-bold text-crimson mt-2 mb-1">{line.slice(2)}</p>;
        }
        if (line.startsWith('- ') || line.startsWith('• ')) {
            return (
                <div key={i} className="flex items-start gap-2 my-0.5">
                    <span className="text-crimson mt-1 shrink-0">•</span>
                    <span>{renderInline(line.slice(2))}</span>
                </div>
            );
        }
        if (line.match(/^\d+\./)) {
            return <p key={i} className="ml-2 my-0.5">{renderInline(line)}</p>;
        }
        if (line.startsWith('Q:')) {
            return <p key={i} className="font-semibold text-amber mt-3">{line}</p>;
        }
        if (line.startsWith('A:')) {
            return <p key={i} className="text-pearl/80 mb-1">{line}</p>;
        }
        if (line.trim() === '' || line === '---') {
            return <div key={i} className="h-2" />;
        }
        return <p key={i} className="my-0.5 leading-relaxed">{renderInline(line)}</p>;
    });
}

function renderInline(text: string) {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={i} className="text-pearl font-semibold">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('`') && part.endsWith('`')) {
            return <code key={i} className="bg-black/40 text-emerald-400 px-1 py-0.5 rounded text-xs font-mono">{part.slice(1, -1)}</code>;
        }
        return <span key={i}>{part}</span>;
    });
}

interface ActionCardProps {
    attrs: Record<string, string>;
    rawTag: string;
    message: AIChatMessage;
    onExecuted: () => void;
}

export function ActionCard({ attrs, rawTag, message, onExecuted }: ActionCardProps) {
    const [executing, setExecuting] = useState(false);
    const store = useAppStore();

    const isExecuted = attrs.executed === 'true';
    const type = attrs.type;

    const getActionConfig = () => {
        switch (type) {
            case 'create_todo':
                return {
                    title: 'Create Task',
                    icon: CheckSquare,
                    color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
                    details: `"${attrs.title}"` + (attrs.priority && attrs.priority !== 'none' ? ` [Priority: ${attrs.priority.toUpperCase()}]` : '') + (attrs.dueDate ? ` (Due: ${attrs.dueDate})` : ''),
                };
            case 'complete_todo':
                return {
                    title: 'Complete Task',
                    icon: CheckCircle2,
                    color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
                    details: `"${attrs.title || attrs.id}"`,
                };
            case 'delete_todo':
                return {
                    title: 'Delete Task',
                    icon: Trash2,
                    color: 'text-crimson bg-crimson/10 border-crimson/20',
                    details: `"${attrs.title || attrs.id}"`,
                };
            case 'create_subject':
                return {
                    title: 'Create Subject',
                    icon: BookOpen,
                    color: 'text-amber bg-amber/10 border-amber/20',
                    details: `${attrs.name} (${attrs.code || 'NO-CODE'})`,
                };
            case 'delete_subject':
                return {
                    title: 'Delete Subject',
                    icon: Trash2,
                    color: 'text-crimson bg-crimson/10 border-crimson/20',
                    details: `"${attrs.name || attrs.id}"`,
                };
            case 'create_exam':
                return {
                    title: 'Schedule Exam',
                    icon: Calendar,
                    color: 'text-crimson bg-crimson/10 border-crimson/20',
                    details: `"${attrs.title}"` + (attrs.subjectName ? ` for ${attrs.subjectName}` : '') + (attrs.date ? ` on ${attrs.date.replace('T', ' ')}` : ''),
                };
            case 'delete_exam':
                return {
                    title: 'Delete Exam',
                    icon: Trash2,
                    color: 'text-crimson bg-crimson/10 border-crimson/20',
                    details: `"${attrs.title || attrs.id}"`,
                };
            case 'create_class':
                const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
                const dayIndex = parseInt(attrs.dayOfWeek || '0');
                const dayName = weekdays[dayIndex] || 'Monday';
                return {
                    title: 'Schedule Class',
                    icon: Clock,
                    color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
                    details: `${attrs.subjectName || 'Class'}: ${dayName} ${attrs.startTime}-${attrs.endTime}` + (attrs.slotType ? ` [${attrs.slotType}]` : ''),
                };
            case 'create_manga':
                return {
                    title: 'Add Manga to Vault',
                    icon: BookOpen,
                    color: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
                    details: `"${attrs.title}"` + (attrs.dropDay ? ` (Weekly Drop: ${attrs.dropDay})` : ''),
                };
            case 'update_manga_progress':
                return {
                    title: 'Update Manga Progress',
                    icon: BookOpen,
                    color: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
                    details: `"${attrs.title || attrs.id}" to Chapter ${attrs.chapter || 0}`,
                };
            case 'delete_manga':
                return {
                    title: 'Delete Manga',
                    icon: Trash2,
                    color: 'text-crimson bg-crimson/10 border-crimson/20',
                    details: `"${attrs.title || attrs.id}"`,
                };
            case 'create_anime':
                return {
                    title: 'Add Anime to Vault',
                    icon: Tv,
                    color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
                    details: `"${attrs.title}"` + (attrs.dropDay ? ` (Weekly Drop: ${attrs.dropDay})` : ''),
                };
            case 'update_anime_progress':
                return {
                    title: 'Update Anime Progress',
                    icon: Tv,
                    color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
                    details: `"${attrs.title || attrs.id}" to Episode ${attrs.episode || 0}`,
                };
            case 'delete_anime':
                return {
                    title: 'Delete Anime',
                    icon: Trash2,
                    color: 'text-crimson bg-crimson/10 border-crimson/20',
                    details: `"${attrs.title || attrs.id}"`,
                };
            case 'create_series':
                return {
                    title: 'Add Series to Vault',
                    icon: Clapperboard,
                    color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
                    details: `"${attrs.title}"`,
                };
            case 'update_series_progress':
                return {
                    title: 'Update Series Progress',
                    icon: Clapperboard,
                    color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
                    details: `"${attrs.title || attrs.id}" to Season ${attrs.season || 1}, Episode ${attrs.episode || 0}`,
                };
            case 'delete_series':
                return {
                    title: 'Delete Series',
                    icon: Trash2,
                    color: 'text-crimson bg-crimson/10 border-crimson/20',
                    details: `"${attrs.title || attrs.id}"`,
                };
            case 'create_revision':
                return {
                    title: 'Schedule Spaced Revision',
                    icon: PlayCircle,
                    color: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
                    details: `${attrs.subjectName || 'Subject'} on ${attrs.date} (${attrs.technique || 'Active Recall'})`,
                };
            case 'create_playlist':
                return {
                    title: 'Create Playlist',
                    icon: Music,
                    color: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
                    details: `"${attrs.name}"`,
                };
            case 'add_track_to_playlist':
                return {
                    title: 'Add Track to Playlist',
                    icon: Music,
                    color: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
                    details: `"${attrs.trackTitle || attrs.trackId}" to "${attrs.playlistName || attrs.playlistId}"`,
                };
            default:
                return {
                    title: 'Unknown AI Action',
                    icon: AlertCircle,
                    color: 'text-ash bg-white/5 border-white/10',
                    details: JSON.stringify(attrs),
                };
        }
    };

    const config = getActionConfig();
    const Icon = config.icon;

    const handleConfirm = async () => {
        if (executing || isExecuted) return;
        setExecuting(true);
        try {
            switch (type) {
                case 'create_todo':
                    await store.addTodo({
                        title: attrs.title || 'New Task',
                        priority: (attrs.priority as any) || 'none',
                        dueDate: attrs.dueDate || null,
                        repeat: (attrs.repeat as any) || 'once',
                        linkedType: (attrs.linkedType as any) || null,
                        linkedId: attrs.linkedId || null,
                        linkedName: attrs.linkedName || null,
                        notes: attrs.notes || '',
                        subtasks: attrs.subtasks ? JSON.parse(attrs.subtasks) : [],
                    });
                    break;

                case 'complete_todo': {
                    const found = store.todos.find(t => t.id === attrs.id || t.title.toLowerCase() === attrs.title?.toLowerCase());
                    if (found) {
                        if (!found.completed) {
                            await store.toggleTodo(found.id);
                        }
                    } else {
                        throw new Error(`Task "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'delete_todo': {
                    const found = store.todos.find(t => t.id === attrs.id || t.title.toLowerCase() === attrs.title?.toLowerCase());
                    if (found) {
                        await store.deleteTodo(found.id);
                    } else {
                        throw new Error(`Task "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'create_subject':
                    await store.addSubject({
                        name: attrs.name || 'New Subject',
                        code: attrs.code || attrs.name?.toUpperCase().substring(0, 5) || 'SUBJ',
                        coefficient: attrs.coefficient ? parseFloat(attrs.coefficient) : 1.0,
                        semester: attrs.semester ? parseInt(attrs.semester) : 1,
                        color: attrs.color || '#3b82f6',
                    });
                    break;

                case 'delete_subject': {
                    const found = store.subjects.find(s => s.id === attrs.id || s.name.toLowerCase() === attrs.name?.toLowerCase());
                    if (found) {
                        await store.deleteSubject(found.id);
                    } else {
                        throw new Error(`Subject "${attrs.name || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'create_exam': {
                    let subId = attrs.subjectId || '';
                    if (!subId && attrs.subjectName) {
                        const sub = store.subjects.find(s => s.name.toLowerCase() === attrs.subjectName.toLowerCase());
                        if (sub) {
                            subId = sub.id;
                        } else {
                            throw new Error(`Subject "${attrs.subjectName}" does not exist. Please create it first.`);
                        }
                    }
                    await store.addExam({
                        subjectId: subId,
                        type: attrs.examType || 'Midterm',
                        title: attrs.title || 'Exam',
                        date: attrs.date || new Date().toISOString(),
                        duration: attrs.duration ? parseInt(attrs.duration) : 120,
                        room: attrs.room || 'TBD',
                        difficulty: attrs.difficulty ? parseInt(attrs.difficulty) : 3,
                        notes: attrs.notes || '',
                    });
                    break;
                }

                case 'delete_exam': {
                    const found = store.exams.find(e => e.id === attrs.id || e.title.toLowerCase() === attrs.title?.toLowerCase());
                    if (found) {
                        await store.deleteExam(found.id);
                    } else {
                        throw new Error(`Exam "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'create_class': {
                    let subId = attrs.subjectId || '';
                    if (!subId && attrs.subjectName) {
                        const sub = store.subjects.find(s => s.name.toLowerCase() === attrs.subjectName.toLowerCase());
                        if (sub) subId = sub.id;
                        else throw new Error(`Subject "${attrs.subjectName}" not found.`);
                    }
                    await store.addTimetableSlot({
                        subjectId: subId,
                        dayOfWeek: attrs.dayOfWeek ? parseInt(attrs.dayOfWeek) : 0,
                        startTime: attrs.startTime || '09:00',
                        endTime: attrs.endTime || '10:30',
                        room: attrs.room || '',
                        type: attrs.slotType || 'COURSE',
                        instructor: attrs.instructor || '',
                    });
                    break;
                }

                case 'create_manga':
                    await invoke('add_manga', {
                        input: {
                            malId: attrs.malId ? parseInt(attrs.malId) : 0,
                            title: attrs.title,
                            titleJapanese: attrs.titleJapanese || null,
                            synopsis: attrs.synopsis || null,
                            coverUrl: attrs.coverUrl || null,
                            status: attrs.status || 'READING',
                            totalChapters: attrs.totalChapters ? parseInt(attrs.totalChapters) : null,
                            totalVolumes: attrs.totalVolumes ? parseInt(attrs.totalVolumes) : null,
                            genres: attrs.genres || null,
                            publishStatus: attrs.publishStatus || null,
                            dropDay: attrs.dropDay || null,
                        }
                    });
                    break;

                case 'update_manga_progress': {
                    let mId = attrs.id || '';
                    if (!mId && attrs.title) {
                        const mangaList = await invoke<any[]>('get_manga_list');
                        const found = mangaList.find(m => m.title.toLowerCase() === attrs.title.toLowerCase());
                        if (found) mId = found.id;
                    }
                    if (mId) {
                        await invoke('update_manga_progress', {
                            id: mId,
                            chapter: attrs.chapter ? parseInt(attrs.chapter) : 0,
                            volume: attrs.volume ? parseInt(attrs.volume) : 0,
                        });
                    } else {
                        throw new Error(`Manga "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'delete_manga': {
                    let mId = attrs.id || '';
                    if (!mId && attrs.title) {
                        const mangaList = await invoke<any[]>('get_manga_list');
                        const found = mangaList.find(m => m.title.toLowerCase() === attrs.title.toLowerCase());
                        if (found) mId = found.id;
                    }
                    if (mId) {
                        await invoke('delete_manga', { id: mId });
                    } else {
                        throw new Error(`Manga "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'create_anime':
                    await invoke('add_anime', {
                        input: {
                            malId: attrs.malId ? parseInt(attrs.malId) : 0,
                            title: attrs.title,
                            titleJapanese: attrs.titleJapanese || null,
                            synopsis: attrs.synopsis || null,
                            coverUrl: attrs.coverUrl || null,
                            status: attrs.status || 'WATCHING',
                            totalEpisodes: attrs.totalEpisodes ? parseInt(attrs.totalEpisodes) : null,
                            genres: attrs.genres || null,
                            publishStatus: attrs.publishStatus || null,
                            dropDay: attrs.dropDay || null,
                        }
                    });
                    break;

                case 'update_anime_progress': {
                    let aId = attrs.id || '';
                    if (!aId && attrs.title) {
                        const animeList = await invoke<any[]>('get_anime_list');
                        const found = animeList.find(a => a.title.toLowerCase() === attrs.title.toLowerCase());
                        if (found) aId = found.id;
                    }
                    if (aId) {
                        await invoke('update_anime_progress', {
                            id: aId,
                            episode: attrs.episode ? parseInt(attrs.episode) : 0,
                        });
                    } else {
                        throw new Error(`Anime "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'delete_anime': {
                    let aId = attrs.id || '';
                    if (!aId && attrs.title) {
                        const animeList = await invoke<any[]>('get_anime_list');
                        const found = animeList.find(a => a.title.toLowerCase() === attrs.title.toLowerCase());
                        if (found) aId = found.id;
                    }
                    if (aId) {
                        await invoke('delete_anime', { id: aId });
                    } else {
                        throw new Error(`Anime "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'create_series':
                    await invoke('add_series', {
                        input: {
                            tvmazeId: attrs.tvmazeId ? parseInt(attrs.tvmazeId) : 0,
                            title: attrs.title,
                            synopsis: attrs.synopsis || null,
                            coverUrl: attrs.coverUrl || null,
                            status: attrs.status || 'WATCHING',
                            totalEpisodes: attrs.totalEpisodes ? parseInt(attrs.totalEpisodes) : null,
                            genres: attrs.genres || null,
                            network: attrs.network || null,
                        }
                    });
                    break;

                case 'update_series_progress': {
                    let sId = attrs.id || '';
                    if (!sId && attrs.title) {
                        const seriesList = await invoke<any[]>('get_series_list');
                        const found = seriesList.find(s => s.title.toLowerCase() === attrs.title.toLowerCase());
                        if (found) sId = found.id;
                    }
                    if (sId) {
                        await invoke('update_series_progress', {
                            id: sId,
                            season: attrs.season ? parseInt(attrs.season) : 1,
                            episode: attrs.episode ? parseInt(attrs.episode) : 0,
                        });
                    } else {
                        throw new Error(`Series "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'delete_series': {
                    let sId = attrs.id || '';
                    if (!sId && attrs.title) {
                        const seriesList = await invoke<any[]>('get_series_list');
                        const found = seriesList.find(s => s.title.toLowerCase() === attrs.title.toLowerCase());
                        if (found) sId = found.id;
                    }
                    if (sId) {
                        await invoke('delete_series', { id: sId });
                    } else {
                        throw new Error(`Series "${attrs.title || attrs.id}" not found.`);
                    }
                    break;
                }

                case 'create_revision': {
                    let subId = attrs.subjectId || '';
                    if (!subId && attrs.subjectName) {
                        const sub = store.subjects.find(s => s.name.toLowerCase() === attrs.subjectName.toLowerCase());
                        if (sub) subId = sub.id;
                        else throw new Error(`Subject "${attrs.subjectName}" not found.`);
                    }
                    await invoke('add_revision_block', {
                        input: {
                            subjectId: subId,
                            examId: attrs.examId || null,
                            date: attrs.date,
                            startTime: attrs.startTime || '09:00',
                            duration: attrs.duration ? parseInt(attrs.duration) : 45,
                            technique: attrs.technique || 'Active Recall',
                        }
                    });
                    break;
                }

                case 'create_playlist':
                    await invoke('create_playlist', {
                        name: attrs.name,
                    });
                    break;

                case 'add_track_to_playlist': {
                    let pId = attrs.playlistId || '';
                    if (!pId && attrs.playlistName) {
                        const playlistList = await invoke<any[]>('get_playlists');
                        const found = playlistList.find(p => p.name.toLowerCase() === attrs.playlistName.toLowerCase());
                        if (found) pId = found.id;
                    }
                    if (!pId) {
                        throw new Error(`Playlist "${attrs.playlistName || attrs.playlistId}" not found. Please create it first.`);
                    }

                    let tId = attrs.trackId || '';
                    if (!tId && attrs.trackTitle) {
                        const trackList = await invoke<any[]>('get_tracks');
                        const found = trackList.find(t => t.title.toLowerCase() === attrs.trackTitle.toLowerCase());
                        if (found) tId = found.id;
                    }
                    if (!tId) {
                        throw new Error(`Track "${attrs.trackTitle || attrs.trackId}" not found in your music library.`);
                    }

                    await invoke('add_track_to_playlist', {
                        playlistId: pId,
                        trackId: tId,
                    });
                    break;
                }

                default:
                    throw new Error(`Action type "${type}" is not supported.`);
            }

            // Mark tag as executed inside SQLite
            const updatedTag = rawTag.replace('<action', '<action executed="true"');
            const updatedContent = message.content.replace(rawTag, updatedTag);

            await invoke('update_ai_message_content', {
                messageId: message.id,
                content: updatedContent,
            });

            toast.success(`Action "${config.title}" executed!`);
            onExecuted();
        } catch (err: any) {
            console.error('Failed to execute AI action:', err);
            toast.error(err.message || 'Failed to execute AI action');
        } finally {
            setExecuting(false);
        }
    };

    return (
        <div className="glass-surface p-4 border border-white/10 rounded-xl my-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-2xl bg-abyss/40 backdrop-blur-md">
            <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-lg border ${config.color} shrink-0`}>
                    <Icon size={18} />
                </div>
                <div className="text-left">
                    <p className="font-bold text-pearl text-sm">{config.title}</p>
                    <p className="text-ash text-xs mt-0.5 leading-relaxed font-mono bg-black/20 px-2 py-1 rounded border border-white/5">{config.details}</p>
                </div>
            </div>

            <div className="shrink-0 flex items-center justify-end">
                {isExecuted ? (
                    <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg">
                        <CheckCircle2 size={14} />
                        Executed
                    </div>
                ) : (
                    <button
                        onClick={handleConfirm}
                        disabled={executing}
                        className="bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 disabled:bg-emerald-500/50 text-obsidian px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-glow-emerald transition-all flex items-center gap-1.5"
                    >
                        {executing ? (
                            <>
                                <Loader2 size={12} className="animate-spin" />
                                Running...
                            </>
                        ) : (
                            'Confirm & Run'
                        )}
                    </button>
                )}
            </div>
        </div>
    );
}

export function AIChatMessage({ message, index, onActionExecuted }: Props) {
    const isUser = message.role === 'user';
    const userName = useAppStore(s => s.userName);

    return (
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: index * 0.03 }}
            className="flex flex-col w-full text-left border-b border-glass-border/30 pb-5 pt-1"
        >
            {/* Sender Header */}
            <div className="flex items-center gap-2 mb-2 shrink-0">
                <span className={cn(
                    "text-xs font-bold uppercase tracking-wider",
                    isUser ? "text-crimson" : "text-emerald-400"
                )}>
                    {isUser ? (userName || "You") : "Cothon AI"}
                </span>
                <span className="text-[9px] text-ash/40 font-mono">
                    {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
            </div>

            {/* Content Stream */}
            <div className={cn(
                "w-full text-sm leading-relaxed select-text pl-0.5",
                isUser ? "text-pearl/90" : "text-smoke"
            )}>
                {isUser ? (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                ) : (
                    <div className="space-y-1.5">
                        {parseMessageBlocks(message.content).map((block, idx) => {
                            if (block.type === 'mermaid') {
                                return <Mermaid key={idx} chart={block.content} />;
                            }
                            if (block.type === 'action') {
                                return (
                                    <ActionCard
                                        key={idx}
                                        attrs={block.attrs || {}}
                                        rawTag={block.rawTag || ''}
                                        message={message}
                                        onExecuted={onActionExecuted || (() => {})}
                                    />
                                );
                            }
                            return <div key={idx}>{renderContent(block.content)}</div>;
                        })}
                    </div>
                )}
            </div>
        </motion.div>
    );
}
