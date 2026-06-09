import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, CheckCircle2, AlertCircle, ListTodo, X, Target, GripVertical, Check, Trash2, Calendar, Repeat2, ArrowLeft, ArrowRight } from 'lucide-react';
import { useAppStore } from '../../../stores';
import { TodoItem } from '../../../stores/todoSlice';
import { cn } from '../../../lib/utils';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ViewToggle } from '../../../components/shared/ViewToggle';
import { DataTable } from '../../../components/shared/DataTable';
import { ColumnDef } from '@tanstack/react-table';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, format, addMonths, subMonths } from 'date-fns';

function SortableTaskRow({ task, isSelected, onClick, onToggle }: { task: TodoItem; isSelected: boolean; onClick: () => void; onToggle: () => void }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 50 : 1,
    };

    return (
        <motion.div
            ref={setNodeRef}
            style={style}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            onClick={onClick}
            className={cn(
                "glass p-3 rounded-[10px] flex items-center gap-3 border border-transparent transition-all duration-150 cursor-pointer group mb-2 relative",
                isSelected ? "border-crimson/30 bg-crimson/5 backdrop-blur-md" : "hover:border-glass-border",
                task.completed && "opacity-50 grayscale select-none",
                isDragging && "shadow-2xl opacity-90 scale-[1.02] border-crimson/50"
            )}
        >
            {/* Priority Indicator */}
            <div className={cn(
                "absolute left-0 top-3 bottom-3 w-[2px] rounded-r-full",
                task.priority === 'high' ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" :
                    task.priority === 'medium' ? "bg-amber-500" :
                        task.priority === 'low' ? "bg-zinc-500" : "bg-transparent"
            )} />

            <button
                onClick={(e) => { e.stopPropagation(); onToggle(); }}
                className={cn(
                    "w-5 h-5 ml-2 rounded-full border-2 flex items-center justify-center transition-all shrink-0 cursor-pointer",
                    task.completed ? "border-crimson bg-crimson text-pearl" : "border-glass-border hover:border-crimson/60 text-transparent"
                )}
            >
                <Check size={12} strokeWidth={3} className={task.completed ? 'opacity-100' : 'opacity-0'} />
            </button>

            <div className="flex-1 min-w-0 pr-2 flex flex-col text-left">
                <span className={cn(
                    "text-sm font-medium truncate text-pearl transition-all",
                    task.completed && "line-through text-ash"
                )}>
                    {task.title}
                </span>
                {(task.repeat !== 'once' || task.dueDate || task.subtasks.length > 0) && (
                    <div className="flex items-center gap-2 mt-1">
                        {task.repeat !== 'once' && (
                            <span className={cn(
                                "text-[10px] px-1.5 py-[1px] rounded font-semibold inline-flex items-center gap-1",
                                task.repeat === 'daily' ? "bg-blue-500/15 text-blue-300" : "bg-purple-500/15 text-purple-300"
                            )}>
                                ↻ {task.repeat}
                            </span>
                        )}
                        {task.dueDate && (
                            <span className="text-[10px] px-1.5 py-[1px] rounded font-medium bg-[rgba(255,255,255,0.05)] text-ash">
                                📅 {task.dueDate}
                            </span>
                        )}
                        {task.subtasks.length > 0 && (
                            <div className="flex items-center gap-1 text-[10px] text-ash ml-1">
                                <div className="w-[40px] h-[3px] rounded-full bg-[rgba(255,255,255,0.1)] overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-crimson to-flame"
                                        style={{ width: `${(task.subtasks.filter(s => s.completed).length / task.subtasks.length) * 100}%` }}
                                    />
                                </div>
                                <span>{task.subtasks.filter(s => s.completed).length}/{task.subtasks.length}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>
            <div
                {...attributes}
                {...listeners}
                className="shrink-0 text-ash opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing p-1 hover:text-pearl"
                onClick={e => e.stopPropagation()}
            >
                <GripVertical size={16} />
            </div>
        </motion.div>
    );
}

export function TodoModule() {
    const {
        todos,
        filteredTodos,
        addTodo,
        toggleTodo,
        updateTodo,
        deleteTodo,
        toggleTodoSubtask,
        reorderTodos,
        todayCount,
        highPriorityCount,
        loadTodos,
        viewModes,
        setViewMode,
        loadViewMode
    } = useAppStore();

    useEffect(() => { loadTodos(); }, [loadTodos]);
    useEffect(() => { loadViewMode('todos'); }, [loadViewMode]);

    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [isAddingTask, setIsAddingTask] = useState(false);
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
    const [currentMonth, setCurrentMonth] = useState(new Date());

    const tasks = filteredTodos();
    const selectedTask = useMemo(() => todos.find(t => t.id === selectedTaskId), [todos, selectedTaskId]);
    const viewMode = (viewModes['todos'] || 'list') as 'list' | 'table' | 'calendar';

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleCreateTask = async (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && newTaskTitle.trim()) {
            await addTodo({
                title: newTaskTitle.trim(),
                repeat: 'once',
                priority: 'none',
                dueDate: null,
                linkedType: null,
                linkedId: null,
                linkedName: null,
                subtasks: [],
                notes: ''
            });
            setNewTaskTitle('');
            setIsAddingTask(false);
        } else if (e.key === 'Escape') {
            setIsAddingTask(false);
            setNewTaskTitle('');
        }
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            const oldIndex = tasks.findIndex((t) => t.id === active.id);
            const newIndex = tasks.findIndex((t) => t.id === over.id);
            const newTasks = arrayMove(tasks, oldIndex, newIndex);
            reorderTodos(newTasks.map(t => t.id));
        }
    };

    const handleAddSubtask = async (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && newSubtaskTitle.trim() && selectedTask) {
            const newSub = {
                id: crypto.randomUUID(),
                title: newSubtaskTitle.trim(),
                completed: false
            };
            await updateTodo(selectedTask.id, { subtasks: [...selectedTask.subtasks, newSub] });
            setNewSubtaskTitle('');
        }
    };

    const todoColumns = useMemo<ColumnDef<TodoItem>[]>(() => [
        {
            id: 'completed',
            header: '',
            cell: ({ row }) => {
                const task = row.original;
                return (
                    <button
                        onClick={(e) => { e.stopPropagation(); toggleTodo(task.id); }}
                        className={cn(
                            "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 cursor-pointer",
                            task.completed ? "border-crimson bg-crimson text-pearl" : "border-glass-border hover:border-crimson/60 text-transparent"
                        )}
                    >
                        <Check size={12} strokeWidth={3} className={task.completed ? 'opacity-100' : 'opacity-0'} />
                    </button>
                );
            },
            size: 40,
        },
        {
            accessorKey: 'title',
            header: 'Title',
            cell: ({ row }) => {
                const task = row.original;
                return (
                    <span className={cn("font-medium", task.completed && "line-through text-ash")}>
                        {task.title}
                    </span>
                );
            }
        },
        {
            accessorKey: 'priority',
            header: 'Priority',
            cell: ({ row }) => {
                const task = row.original;
                if (task.priority === 'none') return <span className="text-ash/40">-</span>;
                return (
                    <span className={cn(
                        "text-[10px] px-2 py-0.5 rounded-full font-bold uppercase",
                        task.priority === 'high' ? "bg-red-500/20 text-red-400 border border-red-500/30" :
                        task.priority === 'medium' ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" :
                        "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30"
                    )}>
                        {task.priority}
                    </span>
                );
            }
        },
        {
            accessorKey: 'repeat',
            header: 'Repeat',
            cell: ({ row }) => {
                const task = row.original;
                if (task.repeat === 'once') return <span className="text-ash/40">once</span>;
                return (
                    <span className="text-[10px] px-2 py-0.5 bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 rounded-md font-semibold capitalize inline-flex items-center gap-1">
                        ↻ {task.repeat}
                    </span>
                );
            }
        },
        {
            accessorKey: 'dueDate',
            header: 'Due Date',
            cell: ({ row }) => {
                const task = row.original;
                return task.dueDate ? <span className="font-mono text-ash">{task.dueDate}</span> : <span className="text-ash/30">No due date</span>;
            }
        }
    ], [toggleTodo]);

    const renderCalendarView = () => {
        const monthStart = startOfMonth(currentMonth);
        const monthEnd = endOfMonth(monthStart);
        const startDate = startOfWeek(monthStart);
        const endDate = endOfWeek(monthEnd);
        
        const days = eachDayOfInterval({ start: startDate, end: endDate });
        
        const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
        const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

        return (
            <div className="flex-1 flex flex-col gap-4 min-h-0 text-pearl p-4">
                {/* Calendar Month Header */}
                <div className="flex items-center justify-between bg-zinc-950/20 p-3 rounded-xl border border-glass-border/40 flex-shrink-0">
                    <span className="text-sm font-bold font-display uppercase tracking-wider">
                        {format(currentMonth, 'MMMM yyyy')}
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={prevMonth}
                            className="p-1.5 rounded-lg border border-glass-border hover:bg-white/5 transition-colors interactive"
                        >
                            <ArrowLeft size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setCurrentMonth(new Date())}
                            className="text-xs px-2.5 py-1 rounded-lg border border-glass-border hover:bg-white/5 transition-colors interactive"
                        >
                            Today
                        </button>
                        <button
                            type="button"
                            onClick={nextMonth}
                            className="p-1.5 rounded-lg border border-glass-border hover:bg-white/5 transition-colors interactive"
                        >
                            <ArrowRight size={14} />
                        </button>
                    </div>
                </div>

                {/* Calendar Grid */}
                <div className="flex-1 grid grid-cols-7 border border-glass-border/40 rounded-xl overflow-hidden bg-zinc-900/10 backdrop-blur min-h-[300px]">
                    {/* Week Days */}
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                        <div key={d} className="p-2 text-center text-xs font-bold text-ash/60 bg-zinc-950/30 border-b border-r border-glass-border/30 uppercase tracking-widest last:border-r-0 select-none">
                            {d}
                        </div>
                    ))}
                    
                    {/* Days Grid */}
                    {days.map((day) => {
                        const dayStr = format(day, 'yyyy-MM-dd');
                        const dayTasks = todos.filter((t) => t.dueDate === dayStr);
                        const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                        const isToday = isSameDay(day, new Date());
                        
                        return (
                            <div
                                key={dayStr}
                                className={cn(
                                    "p-2 min-h-[70px] border-b border-r border-glass-border/20 last:border-r-0 flex flex-col gap-1 transition-colors hover:bg-white/[0.02]",
                                    !isCurrentMonth && "opacity-25",
                                    isToday && "bg-indigo-500/5"
                                )}
                            >
                                <span className={cn(
                                    "text-xs font-bold self-end w-5 h-5 flex items-center justify-center rounded-full select-none",
                                    isToday ? "bg-indigo-500 text-pearl font-extrabold shadow-glow" : "text-ash/60"
                                )}>
                                    {format(day, 'd')}
                                </span>
                                
                                <div className="flex-1 overflow-y-auto flex flex-col gap-1 pr-1.5 scrollbar-thin max-h-[80px]">
                                    {dayTasks.map((t) => (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setSelectedTaskId(t.id)}
                                            className={cn(
                                                "w-full text-left text-[10px] p-1.5 rounded border leading-tight transition-all font-medium truncate interactive",
                                                t.completed
                                                    ? "bg-zinc-900/20 border-zinc-800 text-ash/40 line-through"
                                                    : t.priority === 'high'
                                                    ? "bg-red-500/10 border-red-500/20 text-red-300 hover:bg-red-500/20"
                                                    : t.priority === 'medium'
                                                    ? "bg-amber-500/10 border-amber-500/20 text-amber-300 hover:bg-amber-500/20"
                                                    : "bg-white/5 border-glass-border/30 text-pearl hover:bg-white/10"
                                            )}
                                        >
                                            {t.title}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="h-full flex flex-col p-6 animate-fade-in pl-10 pr-10">
            {/* Header */}
            <header className="flex items-center justify-between shrink-0 mb-6">
                <div className="text-left">
                    <h1 className="text-[28px] font-bold text-pearl tracking-tight leading-none mb-2 font-display">
                        Tasks
                    </h1>
                    <p className="text-[13px] text-ash tracking-wide">
                        Manage your workflows & habits
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <ViewToggle
                        pageKey="todos"
                        modes={['list', 'table', 'calendar']}
                        activeMode={viewMode}
                        onChange={(mode) => setViewMode('todos', mode)}
                    />
                    <button
                        onClick={() => { setIsAddingTask(true); setSelectedTaskId(null); }}
                        className="flex items-center gap-2 px-4 py-2 bg-crimson/10 border border-crimson/25 text-pearl rounded-lg font-bold text-[13px] shadow-[0_0_15px_rgba(99,102,241,0.1)] hover:shadow-[0_0_20px_rgba(99,102,241,0.2)] hover:bg-crimson/20 transition-all active:scale-95 cursor-pointer"
                    >
                        <Plus size={16} />
                        New Task
                    </button>
                </div>
            </header>

            {/* Filter Navigation Bar (No sidebars!) */}
            <div className="flex gap-2 overflow-x-auto pb-4 shrink-0 border-b border-glass-border/30 mb-6">
                <FilterButton id="all" label="All Tasks" icon={ListTodo} count={todos.filter(t => !t.completed).length} />
                <FilterButton id="today" label="Today" icon={Target} count={todayCount()} color="text-amber" />
                <FilterButton id="high" label="High Priority" icon={AlertCircle} count={highPriorityCount()} color="text-red-500" />
                <FilterButton id="done" label="Completed" icon={CheckCircle2} />
            </div>

            {/* Content Area */}
            <div className="flex-1 flex gap-6 min-h-0 relative">
                {/* Center Panel: Task List */}
                <main className="flex-1 min-w-0 flex flex-col glass rounded-[14px] border border-[rgba(255,255,255,0.05)] overflow-hidden shadow-2xl relative">
                    {viewMode === 'list' ? (
                        <div className="flex-1 overflow-y-auto p-4 scrollbar-cothon relative">
                            {isAddingTask && (
                                <div className="glass p-3 rounded-[10px] flex items-center gap-3 border border-crimson/50 mb-4 shadow-[0_0_20px_rgba(99,102,241,0.15)] bg-crimson/5 animate-fade-in">
                                    <div className="w-5 h-5 rounded-full border-2 border-glass-border shrink-0" />
                                    <input
                                        autoFocus
                                        type="text"
                                        value={newTaskTitle}
                                        onChange={e => setNewTaskTitle(e.target.value)}
                                        onKeyDown={handleCreateTask}
                                        onBlur={() => { if (!newTaskTitle) setIsAddingTask(false); }}
                                        placeholder="Type task title and press Enter..."
                                        className="flex-1 bg-transparent text-sm text-pearl font-medium outline-none placeholder:text-ash"
                                    />
                                    <kbd className="text-[10px] text-ash font-mono bg-[rgba(255,255,255,0.05)] px-1.5 py-0.5 rounded border border-[rgba(255,255,255,0.1)]">ESC</kbd>
                                </div>
                            )}

                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
                                    <AnimatePresence mode="popLayout">
                                        {tasks.map(task => (
                                            <SortableTaskRow
                                                key={task.id}
                                                task={task}
                                                isSelected={selectedTaskId === task.id}
                                                onClick={() => setSelectedTaskId(task.id)}
                                                onToggle={() => toggleTodo(task.id)}
                                            />
                                        ))}
                                    </AnimatePresence>
                                </SortableContext>
                            </DndContext>

                            {tasks.length === 0 && !isAddingTask && (
                                <div className="flex flex-col items-center justify-center h-full text-ash gap-3 animate-fade-in pointer-events-none">
                                    <ListTodo size={48} strokeWidth={1} className="opacity-20" />
                                    <p className="text-sm">No tasks here. You're all caught up!</p>
                                </div>
                            )}
                        </div>
                    ) : viewMode === 'table' ? (
                        <div className="flex-1 overflow-y-auto p-6 scrollbar-cothon">
                            <DataTable
                                data={tasks}
                                columns={todoColumns}
                                onRowClick={(task) => setSelectedTaskId(task.id)}
                                searchableColumn="title"
                                searchPlaceholder="Search tasks..."
                            />
                        </div>
                    ) : (
                        renderCalendarView()
                    )}
                </main>

                {/* Right Panel: Detail View (Slide in) */}
                <AnimatePresence>
                    {selectedTask && (
                        <motion.aside
                            initial={{ x: 20, opacity: 0, width: 0 }}
                            animate={{ x: 0, opacity: 1, width: 340 }}
                            exit={{ x: 20, opacity: 0, width: 0 }}
                            transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
                            className="glass-strong border border-[rgba(255,255,255,0.05)] shadow-[-10px_0_30px_rgba(0,0,0,0.5)] rounded-[14px] flex-shrink-0 flex flex-col overflow-hidden"
                        >
                            <div className="flex items-center justify-between p-4 border-b border-[rgba(255,255,255,0.05)] shrink-0 bg-[rgba(0,0,0,0.2)]">
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => toggleTodo(selectedTask.id)}
                                        className={cn(
                                            "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 cursor-pointer",
                                            selectedTask.completed ? "border-crimson bg-crimson text-pearl" : "border-glass-border hover:border-crimson/60 text-transparent"
                                        )}
                                    >
                                        <Check size={12} strokeWidth={3} className={selectedTask.completed ? 'opacity-100' : 'opacity-0'} />
                                    </button>
                                    <span className="text-[11px] font-bold text-ash uppercase tracking-widest">Detail View</span>
                                </div>
                                <button onClick={() => setSelectedTaskId(null)} className="text-ash hover:text-pearl transition-colors p-1 rounded hover:bg-[rgba(255,255,255,0.05)] cursor-pointer">
                                    <X size={16} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-5 pb-8 scrollbar-cothon flex flex-col gap-6">
                                {/* Title */}
                                <input
                                    type="text"
                                    value={selectedTask.title}
                                    onChange={(e) => updateTodo(selectedTask.id, { title: e.target.value })}
                                    className={cn(
                                        "text-xl font-bold text-pearl bg-transparent outline-none border-b border-transparent focus:border-[rgba(255,255,255,0.1)] transition-colors w-full pb-1 text-left",
                                        selectedTask.completed && "line-through text-ash"
                                    )}
                                />

                                {/* Settings */}
                                <div className="flex flex-col gap-4">
                                    <div className="flex flex-col gap-2 text-left">
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#5c5856]">Priority</span>
                                        <div className="flex gap-2">
                                            {['high', 'medium', 'low', 'none'].map(pLevel => (
                                                <button
                                                    key={pLevel}
                                                    onClick={() => updateTodo(selectedTask.id, { priority: pLevel as any })}
                                                    className={cn(
                                                        "px-3 py-1 rounded-full text-xs capitalize transition-all border cursor-pointer",
                                                        selectedTask.priority === pLevel
                                                            ? pLevel === 'high' ? "bg-red-500/15 border-red-500/30 text-red-300"
                                                                : pLevel === 'medium' ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                                                                    : pLevel === 'low' ? "bg-zinc-500/15 border-zinc-500/30 text-zinc-300"
                                                                        : "bg-abyss border-glass-border text-pearl"
                                                            : "glass border-transparent text-ash hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]"
                                                    )}
                                                >
                                                    {pLevel}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2 text-left">
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#5c5856]">Repeat</span>
                                        <div className="flex gap-2">
                                            {['once', 'daily', 'weekly'].map(rLevel => (
                                                <button
                                                    key={rLevel}
                                                    onClick={() => updateTodo(selectedTask.id, { repeat: rLevel as any })}
                                                    className={cn(
                                                        "px-3 py-1 rounded-[6px] text-xs capitalize transition-all border flex items-center gap-1.5 cursor-pointer",
                                                        selectedTask.repeat === rLevel
                                                            ? rLevel === 'daily' ? "bg-blue-500/15 border-blue-500/30 text-blue-300"
                                                                : rLevel === 'weekly' ? "bg-purple-500/15 border-purple-500/30 text-purple-300"
                                                                    : "bg-abyss border-glass-border text-pearl"
                                                            : "glass border-transparent text-ash hover:text-pearl hover:bg-[rgba(255,255,255,0.05)]"
                                                    )}
                                                >
                                                    {rLevel !== 'once' && <Repeat2 size={12} />}
                                                    {rLevel}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2 text-left">
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#5c5856]">Due Date</span>
                                        <div className="flex items-center gap-2">
                                            <div className="glass px-3 py-2 rounded-[8px] flex items-center gap-2 flex-1 border border-transparent focus-within:border-[rgba(255,255,255,0.1)]">
                                                <Calendar size={14} className="text-ash" />
                                                <input
                                                    type="date"
                                                    value={selectedTask.dueDate || ''}
                                                    onChange={e => updateTodo(selectedTask.id, { dueDate: e.target.value || null })}
                                                    className="bg-transparent outline-none text-[13px] text-pearl flex-1 w-full [color-scheme:dark]"
                                                />
                                            </div>
                                            {selectedTask.dueDate && (
                                                <button onClick={() => updateTodo(selectedTask.id, { dueDate: null })} className="p-2 text-ash hover:text-red-400 bg-[rgba(255,255,255,0.03)] rounded-[8px] hover:bg-red-500/10 transition-colors cursor-pointer">
                                                    <X size={14} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Subtasks */}
                                <div className="flex flex-col gap-3 mt-2 text-left">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#5c5856]">Subtasks</span>
                                    <div className="flex flex-col gap-1.5">
                                        {selectedTask.subtasks.map(sub => (
                                            <div key={sub.id} className="group flex items-center gap-2">
                                                <button
                                                    onClick={() => toggleTodoSubtask(selectedTask.id, sub.id)}
                                                    className={cn(
                                                        "w-[14px] h-[14px] rounded-[3px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer",
                                                        sub.completed ? "bg-crimson border-crimson text-pearl" : "border-glass-border text-transparent group-hover:border-crimson/50"
                                                    )}
                                                >
                                                    <Check size={10} strokeWidth={4} className={sub.completed ? 'opacity-100' : 'opacity-0'} />
                                                </button>
                                                <span className={cn(
                                                    "text-[13px] flex-1 truncate transition-all",
                                                    sub.completed ? "text-ash line-through" : "text-pearl"
                                                )}>
                                                    {sub.title}
                                                </span>
                                                <button
                                                    onClick={() => updateTodo(selectedTask.id, { subtasks: selectedTask.subtasks.filter(s => s.id !== sub.id) })}
                                                    className="opacity-0 group-hover:opacity-100 p-1 text-ash hover:text-red-400 transition-all rounded hover:bg-red-500/10 cursor-pointer"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        ))}

                                        <div className="flex items-center gap-2 mt-1">
                                            <Plus size={14} className="text-ash shrink-0 ml-[2px]" />
                                            <input
                                                type="text"
                                                value={newSubtaskTitle}
                                                onChange={e => setNewSubtaskTitle(e.target.value)}
                                                onKeyDown={handleAddSubtask}
                                                placeholder="Add a subtask..."
                                                className="bg-transparent text-[13px] text-pearl font-medium outline-none border-b border-transparent focus:border-[rgba(255,255,255,0.1)] transition-colors flex-1 placeholder:font-normal placeholder:text-[#5c5856]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Notes */}
                                <div className="flex flex-col gap-2 mt-2 text-left">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#5c5856]">Notes</span>
                                    <textarea
                                        value={selectedTask.notes}
                                        onChange={e => updateTodo(selectedTask.id, { notes: e.target.value })}
                                        placeholder="Add details, markdown, or links..."
                                        className="w-full h-[120px] bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.05)] rounded-[10px] p-3 text-[13px] text-ash font-mono outline-none focus:border-[rgba(255,255,255,0.15)] focus:bg-[rgba(255,255,255,0.04)] transition-all resize-none scrollbar-cothon"
                                    />
                                </div>

                                <div className="mt-auto pt-6 pb-2">
                                    <button
                                        onClick={() => { deleteTodo(selectedTask.id); setSelectedTaskId(null); }}
                                        className="flex items-center justify-center gap-2 text-[12px] font-bold text-red-400/80 hover:text-red-300 hover:bg-red-500/10 bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.05)] w-full py-2.5 rounded-[8px] transition-all cursor-pointer"
                                    >
                                        <Trash2 size={14} />
                                        Delete Task
                                    </button>
                                </div>
                            </div>
                        </motion.aside>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}

function FilterButton({ id, label, icon: Icon, count, color }: { id: string, label: string, icon: any, count?: number, color?: string }) {
    const { activeTodoFilter, setTodoFilter } = useAppStore();
    const isActive = activeTodoFilter === id;

    return (
        <button
            onClick={() => setTodoFilter(id as any)}
            className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all border whitespace-nowrap cursor-pointer",
                isActive ? "bg-crimson/10 text-pearl border-crimson/25 shadow-[0_0_12px_rgba(99,102,241,0.1)]"
                    : "text-ash hover:text-pearl hover:bg-white/5 border-transparent"
            )}
        >
            <Icon size={14} className={isActive ? "text-crimson" : color || "text-ash/60"} />
            <span>{label}</span>
            {count !== undefined && count > 0 && (
                <span className={cn(
                    "text-[10px] px-1.5 py-[0.5px] rounded-full font-bold ml-1 shrink-0",
                    isActive ? "bg-crimson text-white" : "bg-white/5 text-ash border border-glass-border"
                )}>
                    {count}
                </span>
            )}
        </button>
    );
}
