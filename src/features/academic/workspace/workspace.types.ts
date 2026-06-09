export interface SubjectFile {
    id: string;
    subjectId: string;
    fileName: string;
    filePath: string;
    fileType: string;
    category: 'courses' | 'exams' | 'files';
    createdAt: string;
}

export interface SubjectNote {
    id: string;
    subjectId: string;
    title: string;
    content: string;
    createdAt: string;
    updatedAt: string;
}

export interface SubjectRevision {
    id: string;
    subjectId: string;
    date: string;
    type: string;
    status: 'pending' | 'completed';
}
