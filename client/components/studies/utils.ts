import type {
  MeasurementUnit,
  StudiesState,
  StudyDailyRecord,
  StudyPlan,
  StudyPlanStatus,
  StudySubTask,
  StudySubTaskProgress,
  StudyTask,
  StudyTaskStatus,
} from "./types";

export const STUDIES_STORAGE_KEY_PREFIX = "aure-studies-v1";

export const measurementOptions: ReadonlyArray<{
  value: MeasurementUnit;
  label: string;
}> = [
  { value: "questions", label: "Questions" },
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "topics", label: "Topics" },
  { value: "pages", label: "Pages" },
  { value: "articles", label: "Articles" },
  { value: "deliverables", label: "Deliverables" },
  { value: "custom", label: "Custom quantity" },
];

export const emptyStudiesState = (): StudiesState => ({
  plans: [],
  records: [],
});

export const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const dateFromString = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const addDays = (value: string, days: number) => {
  const date = dateFromString(value);
  date.setDate(date.getDate() + days);
  return localDate(date);
};

export const daysBetween = (startDate: string, endDate: string) => {
  const start = dateFromString(startDate);
  const end = dateFromString(endDate);
  return Math.round((end.getTime() - start.getTime()) / 86400000);
};

export const formatDate = (value: string) =>
  dateFromString(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const formatCompactDate = (value: string) =>
  dateFromString(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

export const formatDuration = (days: number) => {
  const months = Math.floor(days / 30);
  const remainingDays = days % 30;
  if (months && !remainingDays) return `${months} ${months === 1 ? "month" : "months"}`;
  if (months) return `${months} ${months === 1 ? "month" : "months"}, ${remainingDays} days`;
  const weeks = Math.floor(days / 7);
  const daysLeft = days % 7;
  if (weeks && !daysLeft) return `${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  if (weeks) return `${weeks} ${weeks === 1 ? "week" : "weeks"}, ${daysLeft} days`;
  return `${days} ${days === 1 ? "day" : "days"}`;
};

export const unitLabel = (unit: MeasurementUnit, customUnit?: string) =>
  unit === "custom" ? customUnit?.trim() || "units" : unit;

export const createId = () => crypto.randomUUID();

export const statusFromRatio = (ratio: number): StudyTaskStatus => {
  if (ratio <= 0) return "pending";
  if (ratio >= 1) return "completed";
  return "in_progress";
};

const clampRatio = (value: number) => Math.min(1, Math.max(0, value));

export const subTaskRatio = (item: StudySubTaskProgress) =>
  item.targetQuantity <= 0
    ? 0
    : clampRatio(item.actualCompletedQuantity / item.targetQuantity);

export const recordRatio = (record: StudyDailyRecord) => {
  if (record.subItems.length) {
    return record.subItems.reduce((sum, item) => sum + subTaskRatio(item), 0) /
      record.subItems.length;
  }
  return record.targetQuantity <= 0
    ? 0
    : clampRatio(record.actualCompletedQuantity / record.targetQuantity);
};

const makeSubTaskProgress = (item: StudySubTask): StudySubTaskProgress => ({
  subTaskId: item.id,
  name: item.name,
  targetQuantity: item.target,
  actualCompletedQuantity: 0,
  unit: item.unit,
  customUnit: item.customUnit,
  completionPercentage: 0,
  status: "pending",
});

export const createDailyRecord = (
  plan: StudyPlan,
  task: StudyTask,
  date: string,
): StudyDailyRecord => {
  const subItems = task.subItems.map(makeSubTaskProgress);
  const record: StudyDailyRecord = {
    date,
    planId: plan.id,
    taskId: task.id,
    targetQuantity: subItems.length ? subItems.length : task.target,
    actualCompletedQuantity: 0,
    unit: subItems.length ? "parts" : task.unit,
    customUnit: task.customUnit,
    completionPercentage: 0,
    status: "pending",
    subItems,
  };
  return record;
};

export const updateRecordProgress = (
  record: StudyDailyRecord,
  subTaskId: string | null,
  value: number,
): StudyDailyRecord => {
  const completed = Math.min(
    Math.max(0, value),
    subTaskId
      ? record.subItems.find((item) => item.subTaskId === subTaskId)
          ?.targetQuantity ?? 0
      : record.targetQuantity,
  );
  const subItems = subTaskId
    ? record.subItems.map((item) => {
        if (item.subTaskId !== subTaskId) return item;
        const ratio =
          item.targetQuantity > 0
            ? clampRatio(completed / item.targetQuantity)
            : 0;
        return {
          ...item,
          actualCompletedQuantity: completed,
          completionPercentage: Math.round(ratio * 100),
          status: statusFromRatio(ratio),
        };
      })
    : record.subItems;
  const actualCompletedQuantity = subItems.length
    ? subItems.filter((item) => item.status === "completed").length
    : completed;
  const provisional = {
    ...record,
    actualCompletedQuantity,
    subItems,
  };
  const ratio = recordRatio(provisional);
  return {
    ...provisional,
    completionPercentage: Math.round(ratio * 100),
    status: statusFromRatio(ratio),
  };
};

export const planCompletion = (records: StudyDailyRecord[], planId: string) => {
  const planRecords = records.filter((record) => record.planId === planId);
  if (!planRecords.length) return 0;
  const byDay = groupRecordsByDate(planRecords);
  const dayRates = Array.from(byDay.values(), (dayRecords) =>
    average(dayRecords.map(recordRatio)),
  );
  return Math.round(average(dayRates) * 100);
};

export const groupRecordsByDate = (records: StudyDailyRecord[]) => {
  const byDate = new Map<string, StudyDailyRecord[]>();
  for (const record of records) {
    byDate.set(record.date, [...(byDate.get(record.date) ?? []), record]);
  }
  return byDate;
};

export const average = (values: number[]) =>
  values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : 0;

export const dailyCompletion = (records: StudyDailyRecord[]) =>
  Math.round(average(records.map(recordRatio)) * 100);

export const successfulDays = (records: StudyDailyRecord[], planId: string) =>
  Array.from(groupRecordsByDate(records.filter((item) => item.planId === planId)).values())
    .filter(
      (dayRecords) =>
        dayRecords.length > 0 &&
        dayRecords.every((record) => record.status === "completed"),
    ).length;

export const statusLabel = (status: StudyPlanStatus) => {
  switch (status) {
    case "active":
      return "Active";
    case "completed":
      return "Completed";
    case "replaced":
      return "Replaced";
    case "archived":
      return "Archived";
    default:
      return "Draft";
  }
};

export const taskTargetLabel = (task: StudyTask) =>
  task.subItems.length
    ? `${task.subItems.length} parts`
    : `${task.target} ${unitLabel(task.unit, task.customUnit)}`;

export const isStudiesState = (value: unknown): value is StudiesState => {
  if (!isObject(value)) return false;
  const plans = value.plans;
  const records = value.records;
  if (!Array.isArray(plans) || !Array.isArray(records)) return false;
  if (!plans.every(isStudyPlan) || !records.every(isStudyDailyRecord)) {
    return false;
  }
  const planIds = new Set(plans.map((plan) => plan.id));
  const recordKeys = records.map(
    (record) => `${record.planId}:${record.taskId}:${record.date}`,
  );
  return (
    planIds.size === plans.length &&
    plans.filter((plan) => plan.status === "active").length <= 1 &&
    records.every((record) => planIds.has(record.planId)) &&
    new Set(recordKeys).size === recordKeys.length
  );
};

export const parseStudiesState = (value: string): StudiesState => {
  const parsed: unknown = JSON.parse(value);
  if (!isStudiesState(parsed)) {
    throw new Error("Saved Studies data has an invalid format.");
  }
  return parsed;
};

export const mergeStudiesStates = (
  current: StudiesState,
  legacy: StudiesState,
): StudiesState => {
  const plansById = new Map(legacy.plans.map((plan) => [plan.id, plan]));
  for (const plan of current.plans) {
    plansById.set(plan.id, plan);
  }

  const plans = [...plansById.values()];
  const activePlans = plans
    .filter((plan) => plan.status === "active")
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const activePlanId = activePlans[0]?.id;
  const normalizedPlans = plans.map((plan) =>
    plan.status === "active" && plan.id !== activePlanId
      ? { ...plan, status: "replaced" as const }
      : plan,
  );

  const recordsByKey = new Map(
    legacy.records.map((record) => [
      `${record.planId}:${record.taskId}:${record.date}`,
      record,
    ]),
  );
  for (const record of current.records) {
    recordsByKey.set(
      `${record.planId}:${record.taskId}:${record.date}`,
      record,
    );
  }

  return {
    plans: normalizedPlans,
    records: [...recordsByKey.values()],
  };
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(dateFromString(value).getTime()) &&
  localDate(dateFromString(value)) === value;

const isUnit = (value: unknown): value is MeasurementUnit =>
  measurementOptions.some((option) => option.value === value);

const isPlanStatus = (value: unknown): value is StudyPlanStatus =>
  value === "draft" ||
  value === "active" ||
  value === "completed" ||
  value === "replaced" ||
  value === "archived";

const isTaskStatus = (value: unknown): value is StudyTaskStatus =>
  value === "pending" || value === "in_progress" || value === "completed";

const isStudySubTask = (value: unknown): value is StudySubTask => {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.target === "number" &&
    Number.isFinite(value.target) &&
    value.target > 0 &&
    isUnit(value.unit) &&
    (value.customUnit === undefined || typeof value.customUnit === "string")
  );
};

const isStudyTask = (value: unknown): value is StudyTask => {
  if (!isObject(value) || !Array.isArray(value.subItems)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    typeof value.target === "number" &&
    Number.isFinite(value.target) &&
    value.target >= 0 &&
    isUnit(value.unit) &&
    (value.customUnit === undefined || typeof value.customUnit === "string") &&
    value.subItems.every(isStudySubTask)
  );
};

const isStudyPlan = (value: unknown): value is StudyPlan => {
  if (!isObject(value) || !Array.isArray(value.tasks)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    isDate(value.startDate) &&
    isDate(value.endDate) &&
    typeof value.durationDays === "number" &&
    Number.isInteger(value.durationDays) &&
    value.durationDays > 0 &&
    isPlanStatus(value.status) &&
    typeof value.createdAt === "string" &&
    value.tasks.every(isStudyTask)
  );
};

const isStudySubTaskProgress = (
  value: unknown,
): value is StudySubTaskProgress => {
  if (!isObject(value)) return false;
  return (
    typeof value.subTaskId === "string" &&
    typeof value.name === "string" &&
    typeof value.targetQuantity === "number" &&
    Number.isFinite(value.targetQuantity) &&
    value.targetQuantity > 0 &&
    typeof value.actualCompletedQuantity === "number" &&
    Number.isFinite(value.actualCompletedQuantity) &&
    value.actualCompletedQuantity >= 0 &&
    value.actualCompletedQuantity <= value.targetQuantity &&
    isUnit(value.unit) &&
    (value.customUnit === undefined || typeof value.customUnit === "string") &&
    typeof value.completionPercentage === "number" &&
    value.completionPercentage >= 0 &&
    value.completionPercentage <= 100 &&
    isTaskStatus(value.status)
  );
};

const isStudyDailyRecord = (value: unknown): value is StudyDailyRecord => {
  if (!isObject(value) || !Array.isArray(value.subItems)) return false;
  return (
    isDate(value.date) &&
    typeof value.planId === "string" &&
    typeof value.taskId === "string" &&
    typeof value.targetQuantity === "number" &&
    Number.isFinite(value.targetQuantity) &&
    value.targetQuantity > 0 &&
    typeof value.actualCompletedQuantity === "number" &&
    Number.isFinite(value.actualCompletedQuantity) &&
    value.actualCompletedQuantity >= 0 &&
    value.actualCompletedQuantity <= value.targetQuantity &&
    (isUnit(value.unit) || value.unit === "parts") &&
    (value.customUnit === undefined || typeof value.customUnit === "string") &&
    typeof value.completionPercentage === "number" &&
    value.completionPercentage >= 0 &&
    value.completionPercentage <= 100 &&
    isTaskStatus(value.status) &&
    value.subItems.every(isStudySubTaskProgress)
  );
};

