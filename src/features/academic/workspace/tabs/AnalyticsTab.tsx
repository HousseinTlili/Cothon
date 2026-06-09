import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Target } from 'lucide-react';
import { useAppStore } from '../../../../stores';
import { EmptyState } from '../../../../components/ui/EmptyState';

export function AnalyticsTab() {
    const selectedSubjectId = useAppStore((s) => s.selectedSubjectId);
    const exams = useAppStore((s) => s.exams);

    const chartData = useMemo(() => {
        if (!selectedSubjectId) return [];

        return exams
            .filter(e => e.subjectId === selectedSubjectId && e.isCompleted && e.score !== null)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
            .map(e => ({
                name: e.title,
                score: e.score,
                date: new Date(e.date).toLocaleDateString()
            }));
    }, [exams, selectedSubjectId]);

    if (chartData.length === 0) {
        return (
            <div className="py-12">
                <EmptyState
                    icon={<Target />}
                    title="No Data Yet"
                    subtitle="Complete an exam for this subject and enter your score to see your progression analytics."
                />
            </div>
        );
    }

    const averageScore = chartData.reduce((sum, item) => sum + (item.score || 0), 0) / chartData.length;

    return (
        <div className="space-y-6 animate-fade-in pb-8">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-2xl font-display font-bold text-pearl">Performance Analytics</h2>
                    <p className="text-ash text-sm">Tracking your exam scores and progression.</p>
                </div>
                <div className="bg-glass-panel border border-glass-border px-6 py-3 rounded-xl text-center">
                    <span className="block text-xs uppercase tracking-widest text-ash/70 font-bold mb-1">Average Score</span>
                    <span className="text-2xl font-display font-bold text-gold">{averageScore.toFixed(1)} <span className="text-sm text-ash/50 font-sans">/ 20</span></span>
                </div>
            </div>

            <div className="glass-surface p-6 rounded-xl border border-glass-border">
                <h3 className="font-display font-medium text-pearl mb-6">Exam Score Progression</h3>
                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                            <XAxis
                                dataKey="name"
                                stroke="#ffffff50"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                padding={{ left: 20, right: 20 }}
                            />
                            <YAxis
                                stroke="#ffffff50"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 20]} // standard French/Tunisian max score
                                ticks={[0, 5, 10, 15, 20]}
                            />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: '#0f172a',
                                    borderColor: '#ffffff1a',
                                    borderRadius: '8px',
                                    color: '#f8fafc'
                                }}
                                itemStyle={{ color: '#fbbf24' }}
                            />
                            <Line
                                type="monotone"
                                dataKey="score"
                                stroke="#fbbf24"
                                strokeWidth={3}
                                activeDot={{ r: 6, fill: '#fbbf24', stroke: '#0f172a', strokeWidth: 2 }}
                                dot={{ r: 4, fill: '#0f172a', stroke: '#fbbf24', strokeWidth: 2 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
