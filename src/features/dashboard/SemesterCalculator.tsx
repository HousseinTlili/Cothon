import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calculator, ChevronDown, RotateCcw, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react';
import { useAppStore } from '../../stores';
import { cn } from '../../lib/utils';
import type { Subject } from '../academic/academic.types';

function getLetterGrade(score: number): { letter: string; color: string } {
    if (score >= 18) return { letter: 'A+', color: 'text-emerald-400' };
    if (score >= 16) return { letter: 'A', color: 'text-emerald-400' };
    if (score >= 14) return { letter: 'B+', color: 'text-green-400' };
    if (score >= 12) return { letter: 'B', color: 'text-sky-400' };
    if (score >= 10) return { letter: 'C', color: 'text-amber-400' };
    if (score >= 8) return { letter: 'D', color: 'text-orange-400' };
    return { letter: 'F', color: 'text-crimson' };
}

export function SemesterCalculator() {
    const subjects = useAppStore((s) => s.subjects);
    const fetchSubjects = useAppStore((s) => s.fetchSubjects);

    useEffect(() => {
        fetchSubjects();
    }, [fetchSubjects]);

    // Derive available semesters from subjects
    const availableSemesters = useMemo(() => {
        const sems = new Set<number>();
        subjects.forEach((s) => { if (s.semester != null) sems.add(s.semester); });
        return Array.from(sems).sort((a, b) => a - b);
    }, [subjects]);

    const [selectedSemester, setSelectedSemester] = useState<number | null>(null);
    const [grades, setGrades] = useState<Record<string, number | ''>>({});
    const [showDropdown, setShowDropdown] = useState(false);

    // Subjects for the selected semester
    const semesterSubjects: Subject[] = useMemo(() => {
        if (selectedSemester === null) return [];
        return subjects.filter((s) => s.semester === selectedSemester);
    }, [subjects, selectedSemester]);

    // When semester changes, reset grades
    const handleSelectSemester = (sem: number) => {
        setSelectedSemester(sem);
        setGrades({});
        setShowDropdown(false);
    };

    const handleGradeChange = (subjectId: string, val: string) => {
        const num = parseFloat(val);
        setGrades((prev) => ({
            ...prev,
            [subjectId]: isNaN(num) ? '' : Math.max(0, Math.min(20, num)),
        }));
    };

    const handleReset = () => {
        setGrades({});
    };

    // Calculate weighted average
    const { average, totalCoeff, filledCount } = useMemo(() => {
        let weightedSum = 0;
        let totalCoeff = 0;
        let filledCount = 0;

        semesterSubjects.forEach((subj) => {
            const note = grades[subj.id];
            if (note !== '' && note !== undefined && !isNaN(Number(note))) {
                weightedSum += Number(note) * subj.coefficient;
                totalCoeff += subj.coefficient;
                filledCount++;
            }
        });

        return {
            average: totalCoeff > 0 ? weightedSum / totalCoeff : null,
            totalCoeff,
            filledCount,
        };
    }, [grades, semesterSubjects]);

    const gradeInfo = average !== null ? getLetterGrade(average) : null;
    const isPass = average !== null && average >= 10;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="bg-midnight border border-glass-border rounded-card shadow-card overflow-hidden"
        >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-glass-border">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
                        <Calculator size={20} />
                    </div>
                    <div>
                        <h2 className="text-xl font-display font-bold text-pearl">Semester Score Calculator</h2>
                        <p className="text-xs text-ash">Weighted average: Sum(Note × Coefficient) / Sum(Coefficients)</p>
                    </div>
                </div>

                {/* Semester Picker */}
                <div className="relative">
                    <button
                        onClick={() => setShowDropdown((v) => !v)}
                        className="flex items-center gap-2 px-4 py-2 bg-abyss border border-glass-border rounded-lg text-sm text-pearl hover:border-indigo-500/50 transition-all"
                    >
                        {selectedSemester !== null ? `Semester ${selectedSemester}` : 'Select Semester'}
                        <ChevronDown size={16} className={cn('transition-transform', showDropdown && 'rotate-180')} />
                    </button>

                    <AnimatePresence>
                        {showDropdown && (
                            <motion.div
                                initial={{ opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                className="absolute right-0 mt-1 w-44 bg-abyss border border-glass-border rounded-xl shadow-card z-20 overflow-hidden"
                            >
                                {availableSemesters.length === 0 ? (
                                    <div className="px-4 py-3 text-xs text-ash/60 text-center">
                                        No semesters found.<br />Add subjects with a semester number.
                                    </div>
                                ) : (
                                    availableSemesters.map((sem) => (
                                        <button
                                            key={sem}
                                            onClick={() => handleSelectSemester(sem)}
                                            className={cn(
                                                'w-full text-left px-4 py-2.5 text-sm transition-colors',
                                                selectedSemester === sem
                                                    ? 'bg-indigo-500/20 text-indigo-300'
                                                    : 'text-ash hover:bg-midnight hover:text-pearl'
                                            )}
                                        >
                                            Semester {sem}
                                        </button>
                                    ))
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Body */}
            {selectedSemester === null ? (
                <div className="p-12 flex flex-col items-center justify-center gap-3 text-center">
                    <TrendingUp size={40} className="text-ash/30" />
                    <p className="text-ash/50 text-sm">Select a semester above to start calculating your scores.</p>
                </div>
            ) : semesterSubjects.length === 0 ? (
                <div className="p-12 flex flex-col items-center justify-center gap-3 text-center">
                    <AlertTriangle size={40} className="text-amber/40" />
                    <p className="text-ash/50 text-sm">No subjects found for Semester {selectedSemester}.</p>
                    <p className="text-ash/30 text-xs">Add subjects in the Academic Engine and assign a semester.</p>
                </div>
            ) : (
                <div className="p-6">
                    {/* Subjects Table */}
                    <div className="rounded-xl border border-glass-border overflow-hidden mb-6">
                        <table className="w-full text-sm">
                            <thead className="bg-abyss/80">
                                <tr className="text-ash text-xs uppercase tracking-wider">
                                    <th className="text-left px-4 py-3">Subject</th>
                                    <th className="text-center px-4 py-3 w-20">Coeff</th>
                                    <th className="text-center px-4 py-3 w-36">Note (/ 20)</th>
                                    <th className="text-center px-4 py-3 w-24">Grade</th>
                                    <th className="text-right px-4 py-3 w-28">Weighted</th>
                                </tr>
                            </thead>
                            <tbody>
                                {semesterSubjects.map((subj, idx) => {
                                    const note = grades[subj.id];
                                    const noteNum = note !== '' && note !== undefined ? Number(note) : null;
                                    const gradeInfo = noteNum !== null ? getLetterGrade(noteNum) : null;
                                    const weighted = noteNum !== null ? noteNum * subj.coefficient : null;

                                    return (
                                        <motion.tr
                                            key={subj.id}
                                            initial={{ opacity: 0, x: -10 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: idx * 0.05 }}
                                            className="border-t border-glass-border/30 hover:bg-abyss/40 transition-colors"
                                        >
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                                        style={{ backgroundColor: subj.color }}
                                                    />
                                                    <span className="text-pearl font-medium">{subj.name}</span>
                                                    {subj.code && (
                                                        <span className="text-ash/50 text-xs font-mono">{subj.code}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="w-8 h-8 rounded-full bg-midnight border border-glass-border flex items-center justify-center text-pearl font-bold text-xs mx-auto">
                                                    {subj.coefficient}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={20}
                                                    step={0.25}
                                                    placeholder="—"
                                                    value={note ?? ''}
                                                    onChange={(e) => handleGradeChange(subj.id, e.target.value)}
                                                    className="w-full text-center bg-abyss border border-glass-border rounded-lg px-3 py-1.5 text-pearl focus:outline-none focus:border-indigo-500/60 font-mono"
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                {gradeInfo ? (
                                                    <span className={cn('font-bold font-display text-base', gradeInfo.color)}>
                                                        {gradeInfo.letter}
                                                    </span>
                                                ) : (
                                                    <span className="text-ash/30">—</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-sm">
                                                {weighted !== null ? (
                                                    <span className="text-pearl">{weighted.toFixed(2)}</span>
                                                ) : (
                                                    <span className="text-ash/30">—</span>
                                                )}
                                            </td>
                                        </motion.tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Result Footer */}
                    <div className="flex items-center justify-between">
                        <button
                            onClick={handleReset}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-glass-border text-ash hover:text-pearl hover:bg-abyss transition-colors text-sm"
                        >
                            <RotateCcw size={14} /> Reset
                        </button>

                        <div className="flex items-center gap-6">
                            <div className="text-sm text-ash">
                                {filledCount}/{semesterSubjects.length} subjects filled
                                {filledCount > 0 && (
                                    <span className="ml-2 text-ash/50">· {totalCoeff} total credits</span>
                                )}
                            </div>

                            {average !== null && (
                                <div className={cn(
                                    'flex items-center gap-3 px-5 py-3 rounded-xl border',
                                    isPass
                                        ? 'bg-emerald-500/10 border-emerald-500/30'
                                        : 'bg-crimson/10 border-crimson/30'
                                )}>
                                    {isPass
                                        ? <CheckCircle size={20} className="text-emerald-400" />
                                        : <AlertTriangle size={20} className="text-crimson" />
                                    }
                                    <div>
                                        <div className="text-xs text-ash/60 uppercase tracking-wider leading-none">Semester Average</div>
                                        <div className="flex items-baseline gap-2 mt-0.5">
                                            <span className={cn('text-2xl font-display font-bold', gradeInfo?.color)}>
                                                {average.toFixed(2)}
                                            </span>
                                            <span className="text-ash/50 text-sm">/ 20</span>
                                            <span className={cn('text-base font-bold font-display', gradeInfo?.color)}>
                                                ({gradeInfo?.letter})
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );
}
