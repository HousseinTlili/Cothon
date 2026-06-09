import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ArrowLeft, LayoutDashboard, FileText, Library,
    BookOpen, CheckSquare, BarChart, FileBox, Palette
} from 'lucide-react';
import { useAppStore } from '../../../stores';
import { cn } from '../../../lib/utils';

import { OverviewTab } from './tabs/OverviewTab';
import { AnalyticsTab } from './tabs/AnalyticsTab';
import { FilesTab } from './tabs/FilesTab';
import { NotesTab } from './tabs/NotesTab';
import { RevisionTab } from './tabs/RevisionTab';
import { CanvasTab } from './tabs/CanvasTab';

export function SubjectWorkspace() {
    const selectedSubjectId = useAppStore((s) => s.selectedSubjectId);
    const setSelectedSubjectId = useAppStore((s) => s.setSelectedSubjectId);
    const subjects = useAppStore((s) => s.subjects);
    const exams = useAppStore((s) => s.exams);

    const [activeTab, setActiveTab] = useState('overview');

    const subject = useMemo(() => {
        return subjects.find((s) => s.id === selectedSubjectId);
    }, [subjects, selectedSubjectId]);

    const subjectExams = useMemo(() => {
        return exams.filter((e) => e.subjectId === selectedSubjectId);
    }, [exams, selectedSubjectId]);

    // Find the next upcoming exam for this subject
    const nextExam = useMemo(() => {
        const now = new Date();
        const upcoming = subjectExams
            .filter((e) => new Date(e.date) > now && !e.isCompleted)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        return upcoming[0];
    }, [subjectExams]);

    if (!subject) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <p className="text-ash">Subject not found.</p>
                <button onClick={() => setSelectedSubjectId(null)} className="ml-4 text-crimson underline">Go Back</button>
            </div>
        );
    }

    const tabs = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'courses', label: 'Courses (PDF)', icon: Library },
        { id: 'exams', label: 'Past Exams', icon: FileText },
        { id: 'notes', label: 'Notes', icon: BookOpen },
        { id: 'canvas', label: 'Canvas', icon: Palette },
        { id: 'files', label: 'Documents', icon: FileBox },
        { id: 'revision', label: 'Revision Plan', icon: CheckSquare },
        { id: 'analytics', label: 'Analytics', icon: BarChart },
    ];

    const avgDifficulty = subjectExams.length > 0
        ? Math.round(subjectExams.reduce((sum, e) => sum + e.difficulty, 0) / subjectExams.length)
        : 3;

    return (
        <div className="flex-1 flex flex-col h-full bg-deep shadow-2xl overflow-hidden">
            {/* ── HEADER ── */}
            <div className="border-b border-glass-border bg-midnight/50 p-6 flex-shrink-0">
                <button
                    onClick={() => setSelectedSubjectId(null)}
                    className="flex items-center gap-2 text-sm text-ash/70 hover:text-pearl transition-colors mb-4 focus:outline-none"
                >
                    <ArrowLeft size={16} /> Back to Academic Engine
                </button>

                <div className="flex gap-6 items-start justify-between">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-4 h-8 rounded-full" style={{ backgroundColor: subject.color }} />
                            <h1 className="text-3xl font-display font-bold text-pearl">{subject.name}</h1>
                            {subject.code && (
                                <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-glass-panel border border-glass-border text-ash">
                                    {subject.code}
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-ash/80 ml-7">
                            Semester {subject.semester || '?'} • {subject.coefficient} Credits
                        </p>
                    </div>

                    {/* Stats & Next Exam summary in Header */}
                    <div className="flex gap-4 text-right">
                        <div className="flex flex-col items-end justify-center p-3 rounded-xl bg-glass-panel border border-glass-border">
                            <span className="text-xs text-ash/60 uppercase tracking-widest font-semibold mb-1">Next Exam</span>
                            {nextExam ? (
                                <p className="text-pearl font-medium text-sm">
                                    {new Date(nextExam.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                </p>
                            ) : (
                                <p className="text-ash/50 text-sm">None Scheduled</p>
                            )}
                        </div>
                        <div className="flex flex-col items-end justify-center p-3 rounded-xl bg-glass-panel border border-glass-border">
                            <span className="text-xs text-ash/60 uppercase tracking-widest font-semibold mb-1">Avg Difficulty</span>
                            <div className="flex items-center gap-1">
                                <span className="text-pearl font-medium text-sm">{avgDifficulty}/5</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="flex gap-2 overflow-x-auto mt-6 pb-1 scrollbar-hide">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap',
                                activeTab === tab.id
                                    ? 'bg-crimson/10 text-crimson border border-crimson/20'
                                    : 'text-ash hover:bg-glass-panel hover:text-pearl border border-transparent'
                            )}
                        >
                            <tab.icon size={16} />
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* ── CONTENT AREA ── */}
            <div className="flex-1 overflow-y-auto p-6 relative bg-deep">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.15 }}
                        className="h-full"
                    >
                        {activeTab === 'overview' && <OverviewTab />}
                        {activeTab === 'courses' && <FilesTab category="courses" />}
                        {activeTab === 'exams' && <FilesTab category="exams" />}
                        {activeTab === 'notes' && <NotesTab />}
                        {activeTab === 'canvas' && <CanvasTab />}
                        {activeTab === 'files' && <FilesTab category="files" />}
                        {activeTab === 'revision' && <RevisionTab />}
                        {activeTab === 'analytics' && <AnalyticsTab />}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
