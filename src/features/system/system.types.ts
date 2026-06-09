export interface Project {
    id: string;
    name: string;
    description: string | null;
    path: string;
    editorCmd: string;
    icon: string | null;
    color: string;
    techStack: string | null;
    isActive: boolean;
    status: string;
    startDate: string | null;
    hardDeadline: string | null;
    githubUrl: string | null;
    developerNotes: string | null;
    scratchpad: string | null;
    lastOpenedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ProjectSession {
    id: string;
    projectId: string;
    startTime: string;
    endTime: string | null;
}

export interface GitStatus {
    isRepo: boolean;
    branch: string;
    commits: string[];
    modifiedCount: number;
}

export interface DependencyHealth {
    manager: string;
    outdatedCount: number;
    statusText: string;
    isClean: boolean;
}

export interface Sprint {
    id: string;
    projectId: string;
    title: string;
    goal: string | null;
    startDate: string;
    endDate: string;
    createdAt: string;
    updatedAt: string;
}

export interface KanbanCard {
    id: string;
    sprintId: string;
    title: string;
    description: string | null;
    status: string; // BACKLOG | DOING | DONE
    order: number;
    createdAt: string;
    updatedAt: string;
}

export interface Note {
    id: string;
    title: string;
    content: string;
    noteType: string;
    parentId: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface NoteInput {
    title: string;
    content: string;
    noteType: string;
    parentId: string | null;
}

export interface NoteLink {
    id: string;
    sourceId: string;
    targetId: string;
    createdAt: string;
}

export interface GraphNode {
    id: string;
    title: string;
    noteType: string;
    parentId: string | null;
}

export interface GraphEdge {
    source: string;
    target: string;
}

export interface GraphData {
    nodes: GraphNode[];
    edges: GraphEdge[];
}

export interface NoteMetadata {
    id: string;
    noteId: string;
    tags: string | null;
    status: string;
    confidence: number;
    linkedSubject: string | null;
    reviewDate: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface Canvas {
    id: string;
    name: string;
    canvasData: string;
    parentType: string | null;
    parentId: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface CanvasInput {
    name: string;
    parentType: string | null;
    parentId: string | null;
}

export interface Template {
    id: string;
    name: string;
    category: string;
    markdownBody: string;
    isDefault: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface TemplateInput {
    name: string;
    category: string;
    markdownBody: string;
}

export interface DailyNoteHeader {
    timetableSlots: any[];
    revisionsDue: any[];
    activeTasks: any[];
    pendingTodos: any[];
}
