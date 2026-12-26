import type { TheoryModuleWithLessons } from './theory.types';

// Dificultad de generación. Gobierna la generación de ejercicios y examen.
export type StudyDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

// Ejercicio tal y como lo recibe el alumno: SIN solución ni explicación, que solo
// viajan en la respuesta de un intento (StudyExerciseAttemptResult).
export type StudyExerciseType = 'SINGLE' | 'TRUE_FALSE' | 'OPEN';

export interface StudyExercise {
  id: string; // id estable dentro de StudyPlan.exercises; base de ExerciseAttempt
  statement: string;
  type: StudyExerciseType;
  options: string[];
}

export type StudyExerciseVerdict = 'correct' | 'partial' | 'incorrect';

// Respuesta de POST /study-plans/:id/exercises/:exerciseId/attempt
export interface StudyExerciseAttemptResult {
  verdict: StudyExerciseVerdict;
  feedback?: string;
  solution: string;
  explanation: string;
}

// Qué secciones se generaron con éxito.
export interface StudySections {
  theory: boolean;
  exercises: boolean;
  exam: boolean;
}

// ── Plan de estudio (StudyPlan) ──
// Combina 1..N temas (oficiales del temario o libres) en teoría por tema +
// ejercicios y examen combinados. Es el flujo único de estudio.

export type StudyTopicSource = 'OFFICIAL' | 'CUSTOM';

// Tema del payload de creación: moduleId (oficial) XOR title (libre).
// subject solo acompaña a title cuando el tema es de otra asignatura matriculada.
export interface StudyPlanTopicInput {
  moduleId?: string;
  title?: string;
  subject?: string;
}

// Reparto de ejercicios POR TEMA: cada tema del plan recibe easy+medium+hard.
export interface StudyExercisesPerTopic {
  easy: number;
  medium: number;
  hard: number;
}

export interface CreateStudyPlanRequest {
  // Asignatura base: una del catálogo (courseId) o escrita por el alumno
  // (subject) cuando la suya no está en el listado. Exactamente una de las dos.
  courseId?: string;
  subject?: string;
  topics: StudyPlanTopicInput[]; // 1..6
  exercisesPerTopic: StudyExercisesPerTopic; // suma 1..10 (por tema)
}

// Ejercicio del plan: etiquetado con su tema y su dificultad.
export interface StudyPlanExercise extends StudyExercise {
  topicLabel: string;
  difficulty?: StudyDifficulty; // ausente en ejercicios generados antes del reparto
}

// ── Exámenes por nivel del plan (generación lazy desde la pestaña Examen) ──

export type StudyPlanExamLevel = 'BASIC' | 'MEDIUM' | 'HARD';

export interface StudyPlanExamInfo {
  id: string;
  title: string;
  level: StudyPlanExamLevel | null; // null = banco anterior a los niveles
  topicId: string | null; // null = examen combinado de todos los temas
  numQuestions: number;
  timeLimit: number | null;
  onlyOnce: boolean;
  attemptCount: number;
  bestScore: number | null; // mejor nota del alumno (0-100); aprobado = ≥50
}

export interface GenerateStudyPlanExamRequest {
  level: StudyPlanExamLevel;
  topicId?: string; // presente = examen de ese tema; ausente = combinado
  numQuestions?: number; // override del preset del nivel (3..20)
  difficulty?: StudyDifficulty; // override del preset del nivel
}

export interface RenameStudyPlanRequest {
  title: string; // 3..200
}

export interface RegenerateStudyPlanExercisesRequest {
  easy?: number;
  medium?: number;
  hard?: number;
}

export interface StudyPlanTopicSummary {
  id: string;
  order: number;
  source: StudyTopicSource;
  moduleId: string | null;
  title: string;
  subject: string | null;
  hasTheory: boolean; // false = deck fallido/pendiente → regenerable por tema
}

export interface StudyPlanSummary {
  id: string;
  title: string;
  summary: string;
  difficulty: StudyDifficulty;
  createdAt: string;
  course: { id: string; title: string };
  topics: StudyPlanTopicSummary[];
  // sections.theory = true solo si TODOS los temas tienen su deck generado
  sections: StudySections;
}

export interface StudyPlanTopicDetail extends StudyPlanTopicSummary {
  theory: TheoryModuleWithLessons | null;
}

export interface StudyPlanDetail extends Omit<StudyPlanSummary, 'topics'> {
  topics: StudyPlanTopicDetail[];
  exercises: StudyPlanExercise[] | null;
  /// Reparto por tema con el que se generaron los ejercicios (null en planes antiguos).
  exercisesConfig: StudyExercisesPerTopic | null;
  /// Exámenes generados (por nivel, combinados o por tema). Vacío hasta que el alumno genere el primero.
  exams: StudyPlanExamInfo[];
}
