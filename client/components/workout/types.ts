export type ExerciseType = "reps" | "timed";
export type PlanStatus = "active" | "completed" | "replaced" | "archived";

export interface WorkoutExercise {
  exerciseKey: string;
  name: string;
  type: ExerciseType;
  sets?: number;
  reps?: number;
  weight?: number;
  durationSeconds?: number;
}

export interface PlanVersion {
  version: number;
  effectiveFrom: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutPlan {
  _id: string;
  name: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  trainingDays: number[];
  status: PlanStatus;
  versions: PlanVersion[];
  exercises?: WorkoutExercise[];
  currentVersion?: number;
  completedWorkouts: number;
}
