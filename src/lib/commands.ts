export type Command = {
    id: string;
    label: string;
    description?: string;
    icon: any; // using any for now since we pass lucide component
    category: "navigate" | "create" | "action" | "search";
    keywords?: string[];
    action: () => void;
};

import {
    LayoutDashboard, GraduationCap, CalendarDays, Brain, KanbanSquare,
    Timer, BookMarked, Inbox, PlusCircle, FileText, CalendarPlus,
    CheckSquare, Zap, PlayCircle, SunMoon
} from 'lucide-react';

export const buildStaticCommands = (navigate: (module: string) => void): Command[] => [
    // Navigation
    { id: "nav-dashboard", label: "Go to Dashboard", icon: LayoutDashboard, category: "navigate", keywords: ["home", "main"], action: () => navigate("dashboard") },
    { id: "nav-academic", label: "Go to Academic", icon: GraduationCap, category: "navigate", keywords: ["subjects", "exams"], action: () => navigate("academic") },
    { id: "nav-calendar", label: "Go to Calendar", icon: CalendarDays, category: "navigate", keywords: ["events", "schedule"], action: () => navigate("calendar") },
    { id: "nav-revision", label: "Go to Revision", icon: Brain, category: "navigate", keywords: ["flashcards", "review"], action: () => navigate("revision") },
    { id: "nav-projects", label: "Go to Projects", icon: KanbanSquare, category: "navigate", keywords: ["kanban", "tasks"], action: () => navigate("projects") },
    { id: "nav-focus", label: "Go to Focus Mode", icon: Timer, category: "navigate", keywords: ["pomodoro", "work"], action: () => navigate("focus") },
    { id: "nav-manga", label: "Go to Manga Vault", icon: BookMarked, category: "navigate", keywords: ["anime", "reading"], action: () => navigate("manga") },
    { id: "nav-inbox", label: "Go to Inbox", icon: Inbox, category: "navigate", keywords: ["capture", "todos"], action: () => navigate("inbox") },

    // Create actions
    { id: "create-subject", label: "New Subject", icon: PlusCircle, category: "create", keywords: ["add", "course"], action: () => { navigate("academic"); /* trigger modal */ } },
    { id: "create-note", label: "New Note", icon: FileText, category: "create", keywords: ["write", "markdown"], action: () => { navigate("academic"); } },
    { id: "create-exam", label: "New Exam", icon: CalendarPlus, category: "create", keywords: ["test", "schedule"], action: () => { navigate("academic"); } },
    { id: "create-task", label: "New Task", icon: CheckSquare, category: "create", keywords: ["todo", "kanban"], action: () => { navigate("projects"); } },
    { id: "create-capture", label: "Quick Capture", icon: Zap, category: "create", keywords: ["inbox", "thought"], action: () => { /* open capture overlay */ } },

    // Actions
    { id: "focus-start", label: "Start Focus Session", icon: PlayCircle, category: "action", keywords: ["pomodoro", "timer"], action: () => navigate("focus") },
    { id: "theme-toggle", label: "Toggle Theme", icon: SunMoon, category: "action", keywords: ["dark", "light"], action: () => { navigate("settings") /* trigger theme toggle */ } },
];
