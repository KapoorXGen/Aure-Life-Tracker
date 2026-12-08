export type MeasurementUnit =
  | "questions"
  | "minutes"
  | "hours"
  | "topics"
  | "pages"
  | "articles"
  | "deliverables"
  | "custom";

export type StudyPlanStatus =
  | "draft"
  | "active"
  | "completed"
  | "replaced"
  | "archived";

export type StudyTaskStatus = "pending" | "in_progress" | "completed";

export interface StudySubTask {
  id: string;
  name: string;
  target: number;
  unit: MeasurementUnit;
  customUnit?: string;
}

export interface StudyTask {
  id: string;
  name: string;
  description: string;
  target: number;
  unit: MeasurementUnit;
  customUnit?: string;
  subItems: StudySubTask[];
}

export interface StudyPlan {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  status: StudyPlanStatus;
  tasks: StudyTask[];
  createdAt: string;
}

export interface StudySubTaskProgress {
  subTaskId: string;
  name: string;
  targetQuantity: number;
  actualCompletedQuantity: number;
  unit: MeasurementUnit;
  customUnit?: string;
  completionPercentage: number;
  status: StudyTaskStatus;
}

export interface StudyDailyRecord {
  date: string;
  planId: string;
  taskId: string;
  targetQuantity: number;
  actualCompletedQuantity: number;
  unit: MeasurementUnit | "parts";
  customUnit?: string;
  completionPercentage: number;
  status: StudyTaskStatus;
  subItems: StudySubTaskProgress[];
}

export interface StudiesState {
  plans: StudyPlan[];
  records: StudyDailyRecord[];
}
