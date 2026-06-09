export interface Subject {
    id: string;
    name: string;
    code: string | null;
    coefficient: number;
    semester: number | null;
    color: string;
    createdAt: string;
    updatedAt: string;
}

export interface SubjectInput {
    name: string;
    code: string | null;
    coefficient: number;
    semester: number | null;
    color: string;
}

export interface Exam {
    id: string;
    subjectId: string;
    type: string;
    title: string;
    date: string;
    duration: number | null;
    room: string | null;
    difficulty: number;
    notes: string | null;
    isCompleted: boolean;
    score: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface ExamInput {
    subjectId: string;
    type: string;
    title: string;
    date: string;
    duration: number | null;
    room: string | null;
    difficulty: number;
    notes: string | null;
}

export interface TimetableSlot {
    id: string;
    subjectId: string;
    dayOfWeek: number; // 1=Mon … 5=Fri (ESPRIT)
    startTime: string; // "08:30"
    endTime: string;   // "10:00"
    room: string | null;
    type: string;      // COURSE | LAB | TD
    instructor: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface TimetableSlotInput {
    subjectId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room: string | null;
    type: string;
    instructor: string | null;
}
