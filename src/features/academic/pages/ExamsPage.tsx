import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, fadeUp } from '../../../lib/animations';
import { useAppStore } from '../../../stores';
import { Plus, Trash2, Library, GraduationCap, CalendarDays, Brain } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { TimetablePage } from './TimetablePage';
import { RevisionPlannerPage } from './RevisionPlannerPage';
import { ExamVaultTable } from '../components/ExamVaultTable';
import { SemesterCalculator } from '../../dashboard/SemesterCalculator';
import { SubjectWorkspace } from '../workspace/SubjectWorkspace';
import { PdfWorkspace } from '../workspace/PdfWorkspace';
import { PageHeader } from '../../../components/ui/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { Skeleton } from '../../../components/ui/Skeleton';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip';
import { ViewToggle } from '../../../components/shared/ViewToggle';
import { DataTable } from '../../../components/shared/DataTable';
import type { ColumnDef } from '@tanstack/react-table';

type Tab = 'subjects' | 'exams' | 'timetable' | 'revision' | 'gpa';

export function ExamsPage() {
    const {
        subjects,
        exams,
        isLoadingAcademic,
        selectedSubjectId,
        activePdf,
        setSelectedSubjectId,
        fetchSubjects,
        fetchExams,
        addSubject,
        deleteSubject,
        addExam,
        viewModes,
        setViewMode,
        loadViewMode,
    } = useAppStore();

    const [activeTab, setActiveTab] = useState<Tab>('subjects');


    useEffect(() => {
        fetchSubjects();
        fetchExams();
        loadViewMode('subjects');
    }, [fetchSubjects, fetchExams, loadViewMode]);

    const viewMode = (viewModes['subjects'] || 'list') as 'list' | 'table';

    const getSubjectStats = (subjectId: string) => {
        const subjectExams = exams.filter(e => e.subjectId === subjectId);
        const incompleteExams = subjectExams.filter(e => !e.isCompleted);
        const sortedIncomplete = [...incompleteExams].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        const nextExam = sortedIncomplete[0];
        const nextExamDate = nextExam ? new Date(nextExam.date).toLocaleDateString() : 'None';
        return {
            examCount: subjectExams.length,
            nextExamDate,
        };
    };

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: 'color',
            header: '',
            cell: (info: any) => (
                <div className="w-3 h-3 rounded-full shadow" style={{ backgroundColor: info.getValue() }} />
            ),
        },
        {
            accessorKey: 'name',
            header: 'Subject Name',
            cell: (info: any) => (
                <span className="font-semibold text-pearl hover:text-crimson transition-colors">
                    {info.getValue()}
                </span>
            ),
        },
        {
            accessorKey: 'code',
            header: 'Code',
            cell: (info: any) => info.getValue() || '—',
        },
        {
            accessorKey: 'coefficient',
            header: 'Coef',
            cell: (info: any) => info.getValue().toFixed(1),
        },
        {
            accessorKey: 'semester',
            header: 'Semester',
            cell: (info: any) => info.getValue() ? `S${info.getValue()}` : '—',
        },
        {
            id: 'examCount',
            header: 'Exams',
            accessorFn: (row: any) => getSubjectStats(row.id).examCount,
            cell: (info: any) => (
                <span className="px-2 py-0.5 bg-glass-border/40 text-xs rounded-full">
                    {info.getValue()}
                </span>
            ),
        },
        {
            id: 'nextExamDate',
            header: 'Next Exam',
            accessorFn: (row: any) => getSubjectStats(row.id).nextExamDate,
            cell: (info: any) => (
                <span className={cn(
                    "text-xs font-medium",
                    info.getValue() !== 'None' ? "text-amber" : "text-ash/60"
                )}>
                    {info.getValue()}
                </span>
            ),
        },
        {
            id: 'actions',
            header: '',
            cell: (info: any) => (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <button
                            onClick={(e) => { e.stopPropagation(); setSubjectToDelete(info.row.original.id); }}
                            className="text-ash hover:text-flame transition-colors"
                        >
                            <Trash2 size={14} />
                        </button>
                    </TooltipTrigger>
                    <TooltipContent>Delete Subject</TooltipContent>
                </Tooltip>
            ),
        },
    ];

    // Form states
    const [newSubjectName, setNewSubjectName] = useState('');
    const [newSubjectCode, setNewSubjectCode] = useState('');

    // Exam form states
    const [newExamTitle, setNewExamTitle] = useState('');
    const [newExamSubjectId, setNewExamSubjectId] = useState('');
    const [newExamDate, setNewExamDate] = useState(new Date().toISOString().split('T')[0]);
    const [newExamTime, setNewExamTime] = useState('09:00');
    const [newExamDifficulty, setNewExamDifficulty] = useState(5);
    const [examError, setExamError] = useState<string | null>(null);
    const [subjectToDelete, setSubjectToDelete] = useState<string | null>(null);

    const handleCreateSubject = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newSubjectName) return;
        await addSubject({
            name: newSubjectName,
            code: newSubjectCode || null,
            coefficient: 1.0,
            semester: 1,
            color: '#dc2626',
        });
        toast.success(`Subject "${newSubjectName}" created`);
        setNewSubjectName('');
        setNewSubjectCode('');
    };

    const handleCreateExam = async (e: React.FormEvent) => {
        e.preventDefault();
        setExamError(null);
        if (!newExamTitle || !newExamSubjectId || !newExamDate || !newExamTime) {
            setExamError('Please fill in all fields.');
            return;
        }

        // Build a local-timezone datetime string (not forced UTC)
        const dateTimeStr = `${newExamDate}T${newExamTime}:00`;

        try {
            toast.promise(addExam({
                title: newExamTitle,
                subjectId: newExamSubjectId,
                type: 'EXAM',
                date: dateTimeStr,
                duration: 120,
                room: null,
                difficulty: newExamDifficulty,
                notes: null,
            }), {
                loading: 'Scheduling exam...',
                success: 'Exam successfully added',
                error: 'Failed to schedule exam'
            });
            setNewExamTitle('');
            setNewExamSubjectId('');
            setNewExamDifficulty(5);
        } catch (err: any) {
            setExamError(String(err));
        }
    };

    const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
        { id: 'subjects', label: 'Subjects', icon: <Library size={15} />, count: subjects.length },
        { id: 'exams', label: 'Exams', icon: <GraduationCap size={15} />, count: exams.length },
        { id: 'timetable', label: 'Timetable', icon: <CalendarDays size={15} /> },
        { id: 'revision', label: 'Revision', icon: <Brain size={15} /> },
        { id: 'gpa', label: 'GPA Calc', icon: <span className="text-xs font-bold">∑</span> },
    ];

    if (activePdf) {
        return <PdfWorkspace />;
    }

    if (selectedSubjectId) {
        return <SubjectWorkspace />;
    }

    return (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 relative h-full p-6 flex flex-col overflow-y-auto scrollbar-thin pb-12 text-left">
            {/* Header */}
            <motion.div variants={fadeUp}>
                <PageHeader
                    title={
                        <span className="flex items-center gap-3 text-crimson">
                            <GraduationCap size={32} />
                            Academic Engine
                        </span>
                    }
                    subtitle="Manage your subjects, exams, and timetable."
                    action={
                        <div className="flex bg-abyss rounded-pill p-1 border border-glass-border gap-0.5 shadow-lg">
                            {tabs.map((t) => (
                                <button
                                    key={t.id}
                                    onClick={() => setActiveTab(t.id)}
                                    className={cn(
                                        'flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-sm font-medium transition-colors interactive',
                                        activeTab === t.id
                                            ? 'bg-crimson text-pearl shadow-glow-crimson'
                                            : 'text-ash hover:text-pearl'
                                    )}
                                >
                                    {t.icon}
                                    {t.label}
                                    {t.count !== undefined && (
                                        <span className={cn('text-xs rounded-full px-1.5', activeTab === t.id ? 'bg-pearl/20' : 'bg-glass-border')}>
                                            {t.count}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    }
                />
            </motion.div>

            {isLoadingAcademic && <motion.div variants={fadeUp}><Skeleton className="h-6 w-32" /></motion.div>}

            {/* ── Subjects Tab ── */}
            {activeTab === 'subjects' && (
                <motion.div variants={fadeUp} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-4">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] uppercase tracking-wider text-ash font-semibold">Subject Catalog</span>
                            <ViewToggle
                                pageKey="subjects"
                                modes={['list', 'table']}
                                activeMode={viewMode}
                                onChange={(mode) => setViewMode('subjects', mode)}
                            />
                        </div>
                        {subjects.length === 0 ? (
                            <EmptyState
                                icon={<Library />}
                                title="No Subjects Found"
                                subtitle="Add your first subject to start tracking."
                            />
                        ) : viewMode === 'table' ? (
                            <DataTable
                                columns={columns}
                                data={subjects}
                                onRowClick={(row) => setSelectedSubjectId(row.id)}
                                placeholder="No subjects to display."
                                searchableColumn="name"
                                searchPlaceholder="Search subjects..."
                            />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {subjects.map((s) => (
                                    <div
                                        key={s.id}
                                        onClick={() => setSelectedSubjectId(s.id)}
                                        className="glass-surface p-4 flex items-start justify-between group border-l-4 cursor-pointer hover:bg-white/5 transition-colors"
                                        style={{ borderLeftColor: s.color }}
                                    >
                                        <div>
                                            <h4 className="font-semibold text-pearl group-hover:text-crimson transition-colors">{s.name}</h4>
                                            {s.code && <span className="text-xs text-ash border border-glass-border px-2 py-0.5 rounded mt-2 inline-block">{s.code}</span>}
                                        </div>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); setSubjectToDelete(s.id); }}
                                                    className="text-ash hover:text-flame opacity-0 group-hover:opacity-100 transition-opacity"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent>Delete Subject</TooltipContent>
                                        </Tooltip>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <form onSubmit={handleCreateSubject} className="glass-surface p-5 space-y-4 h-fit">
                        <h3 className="font-display text-gold font-medium border-b border-glass-border pb-2">Add New Subject</h3>
                        <input type="text" placeholder="Subject Name (e.g. Algorithms)" value={newSubjectName}
                            onChange={(e) => setNewSubjectName(e.target.value)}
                            className="input-cothon" />
                        <input type="text" placeholder="Subject Code (e.g. ALG301)" value={newSubjectCode}
                            onChange={(e) => setNewSubjectCode(e.target.value)}
                            className="input-cothon" />
                        <button type="submit"
                            className="w-full bg-crimson hover:bg-fire text-pearl py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2">
                            <Plus size={16} /> Add Subject
                        </button>
                    </form>
                </motion.div>
            )}

            {/* ── Exams Tab ── */}
            {activeTab === 'exams' && (
                <motion.div variants={fadeUp} className="grid grid-cols-1 xl:grid-cols-4 gap-6">
                    <div className="xl:col-span-3">
                        <ExamVaultTable />
                    </div>
                    <form onSubmit={handleCreateExam} className="glass-surface p-5 space-y-4 h-fit border border-glass-border">
                        <h3 className="font-display text-amber font-medium border-b border-glass-border pb-2">Schedule Exam</h3>

                        <div className="space-y-3">
                            <select value={newExamSubjectId} onChange={(e) => setNewExamSubjectId(e.target.value)}
                                className="input-cothon appearance-none">
                                <option value="" disabled>Select Subject…</option>
                                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>

                            <input type="text" placeholder="Exam Title (e.g. Midterm)" value={newExamTitle}
                                onChange={(e) => setNewExamTitle(e.target.value)}
                                className="input-cothon" />

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-[10px] uppercase text-ash/70 font-bold ml-1 mb-1 block">Date</label>
                                    <input type="date" value={newExamDate} onChange={(e) => setNewExamDate(e.target.value)}
                                        className="input-cothon" />
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase text-ash/70 font-bold ml-1 mb-1 block">Time</label>
                                    <input type="time" value={newExamTime} onChange={(e) => setNewExamTime(e.target.value)}
                                        className="input-cothon" />
                                </div>
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label className="text-[10px] uppercase text-ash/70 font-bold ml-1">Difficulty</label>
                                    <span className={cn(
                                        "text-xs font-bold",
                                        newExamDifficulty > 7 ? "text-flame" : newExamDifficulty > 4 ? "text-amber" : "text-emerald-400"
                                    )}>{newExamDifficulty}/10</span>
                                </div>
                                <input
                                    type="range"
                                    min="1" max="10"
                                    value={newExamDifficulty}
                                    onChange={(e) => setNewExamDifficulty(Number(e.target.value))}
                                    className="w-full accent-amber"
                                />
                            </div>
                        </div>

                        {examError && (
                            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                                {examError}
                            </p>
                        )}

                        <button type="submit"
                            className="w-full bg-amber hover:bg-gold text-obsidian py-2 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-2 mt-4">
                            <Plus size={16} /> Add to Vault
                        </button>
                    </form>
                </motion.div>
            )}

            {/* ── Timetable Tab ── */}
            {activeTab === 'timetable' && <motion.div variants={fadeUp} className="flex-1"><TimetablePage /></motion.div>}

            {/* ── Revision Tab ── */}
            {activeTab === 'revision' && <motion.div variants={fadeUp} className="flex-1"><RevisionPlannerPage /></motion.div>}

            {/* ── GPA Calculator Tab ── */}
            {activeTab === 'gpa' && <motion.div variants={fadeUp} className="flex-1"><SemesterCalculator /></motion.div>}

            {/* ── Sub-Workspaces ── */}
            {activePdf && <PdfWorkspace />}
            {!activePdf && selectedSubjectId && <SubjectWorkspace />}

            <ConfirmDialog
                open={!!subjectToDelete}
                onOpenChange={(open) => { if (!open) setSubjectToDelete(null); }}
                title="Delete Subject?"
                description="Are you sure you want to drop this subject? All associated exams, grades, and notes will be permanently erased. This action cannot be undone."
                confirmText="Drop Subject"
                onConfirm={async () => {
                    if (subjectToDelete) {
                        try {
                            await deleteSubject(subjectToDelete);
                            toast.success("Subject dropped permanently");
                        } catch (err) {
                            toast.error("Failed to drop subject");
                        }
                    }
                }}
            />
        </motion.div>
    );
}
