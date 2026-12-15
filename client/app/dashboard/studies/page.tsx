"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Check,
  CircleCheck,
  Clock3,
  Ellipsis,
  Lightbulb,
  Pencil,
  Plus,
  Target,
  TrendingUp,
  Trash2,
  X,
} from "lucide-react";

import DashboardDate from "@/components/dashboard/DashboardDate";
import { useCurrentUser } from "@/components/dashboard/CurrentUserContext";
import {
  loadStudiesState,
  saveStudiesState,
} from "@/components/studies/api";
import StudiesEditorModal, {
  type StudyPlanDraft,
} from "@/components/studies/StudiesEditorModal";
import PeriodDropdown from "@/components/ui/PeriodDropdown";
import type {
  StudiesState,
  StudyDailyRecord,
  StudyPlan,
  StudyPlanStatus,
  StudyTask,
} from "@/components/studies/types";
import {
  addDays,
  createDailyRecord,
  createId,
  dailyCompletion,
  daysBetween,
  emptyStudiesState,
  formatCompactDate,
  formatDate,
  formatDuration,
  groupRecordsByDate,
  localDate,
  STUDIES_STORAGE_KEY_PREFIX,
  planCompletion,
  statusLabel,
  successfulDays,
  taskTargetLabel,
  unitLabel,
  updateRecordProgress,
} from "@/components/studies/utils";
import styles from "./page.module.css";

type ProgressPeriod = "weekly" | "monthly";

const progressPeriods = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
] as const;

const weekStart = (date: string) => {
  const weekday = new Date(`${date}T00:00:00`).getDay();
  return addDays(date, weekday === 0 ? -6 : 1 - weekday);
};

const taskStatusLabel = (record: StudyDailyRecord) => {
  switch (record.status) {
    case "completed":
      return "Completed";
    case "in_progress":
      return "In Progress";
    default:
      return "Pending";
  }
};

const StudiesPage = () => {
  const user = useCurrentUser();
  const today = localDate();
  const storageKey = `${STUDIES_STORAGE_KEY_PREFIX}:${user?.id ?? "unavailable"}`;
  const [data, setData] = useState<StudiesState>(emptyStudiesState);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [canPersist, setCanPersist] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [notice, setNotice] = useState("");
  const [progressPeriod, setProgressPeriod] =
    useState<ProgressPeriod>("weekly");
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()));
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [editor, setEditor] = useState<
    | { mode: "create-plan" }
    | { mode: "edit-plan"; planId: string }
    | { mode: "edit-task"; planId: string; taskId: string }
    | null
  >(null);
  const [openTaskMenuId, setOpenTaskMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let isActive = true;

    void loadStudiesState(user.id)
      .then((studies) => {
        if (!isActive) return;
        setData(studies);
        setCanPersist(true);
        setStorageError("");
      })
      .catch((error: unknown) => {
        if (!isActive) return;
        setCanPersist(false);
        setStorageError(
          error instanceof Error
            ? `Unable to load saved study plans: ${error.message}`
            : "Unable to load saved study plans.",
        );
      })
      .finally(() => {
        if (isActive) setLoadedUserId(user.id);
      });

    return () => {
      isActive = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !canPersist || loadedUserId !== user.id) return;
    const snapshot = JSON.stringify(data);
    try {
      window.localStorage.setItem(storageKey, snapshot);
    } catch (error) {
      console.error("Saving the local Studies backup failed:", error);
    }

    let isActive = true;
    void saveStudiesState(user.id, data)
      .then(() => {
        if (isActive) setStorageError("");
      })
      .catch((error: unknown) => {
        try {
          window.localStorage.setItem(storageKey, snapshot);
        } catch (backupError) {
          console.error("Saving the local Studies backup failed:", backupError);
        }
        if (isActive) {
          setStorageError(
            error instanceof Error
              ? `Unable to sync study plans: ${error.message}`
              : "Unable to sync study plans. Your local backup was retained.",
          );
        }
      });

    return () => {
      isActive = false;
    };
  }, [canPersist, data, loadedUserId, storageKey, user?.id]);

  const activePlan = data.plans.find((plan) => plan.status === "active") ?? null;
  const planPercent = activePlan
    ? planCompletion(data.records, activePlan.id)
    : 0;
  const todaysRecords = activePlan
    ? activePlan.tasks.map(
        (task) =>
          data.records.find(
            (record) =>
              record.planId === activePlan.id &&
              record.taskId === task.id &&
              record.date === today,
          ) ?? createDailyRecord(activePlan, task, today),
      )
    : [];
  const completedTasks = todaysRecords.filter(
    (record) => record.status === "completed",
  ).length;
  const totalTasks = todaysRecords.length;
  const planSuccessfulDays = activePlan
    ? successfulDays(data.records, activePlan.id)
    : 0;
  const remainingDays = activePlan
    ? Math.max(0, daysBetween(today, activePlan.endDate))
    : 0;
  const currentDay = activePlan
    ? today < activePlan.startDate
      ? null
      : Math.min(activePlan.durationDays, daysBetween(activePlan.startDate, today) + 1)
    : null;
  const previousPlans = data.plans
    .filter((plan) => plan.id !== activePlan?.id)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const previousComparablePlan = activePlan
    ? previousPlans.find((plan) => {
        const hasCurrentRecords = data.records.some(
          (record) => record.planId === activePlan.id,
        );
        const hasPreviousRecords = data.records.some(
          (record) => record.planId === plan.id,
        );
        return hasCurrentRecords && hasPreviousRecords;
      })
    : undefined;
  const previousPlanChange = previousComparablePlan
    ? planPercent - planCompletion(data.records, previousComparablePlan.id)
    : null;

  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart(today), index);
    const records = data.records.filter((record) => record.date === date);
    return {
      date,
      label: dateFromWeekday(date),
      percentage: dailyCompletion(records),
    };
  });
  const monthPrefix = today.slice(0, 7);
  const daysInMonth = new Date(
    Number(today.slice(0, 4)),
    Number(today.slice(5, 7)),
    0,
  ).getDate();
  const monthWeeks = Array.from({ length: 4 }, (_, index) => {
    const startDay = index * 7 + 1;
    const endDay = Math.min(daysInMonth, (index + 1) * 7);
    const startDate = `${monthPrefix}-${String(startDay).padStart(2, "0")}`;
    const recordedDays = Array.from(
      groupRecordsByDate(
        data.records.filter(
          (record) =>
            record.date >= startDate &&
            record.date <=
              `${monthPrefix}-${String(endDay).padStart(2, "0")}`,
        ),
      ).values(),
      dailyCompletion,
    );

    return {
      date: startDate,
      label: `Week ${index + 1}`,
      percentage: recordedDays.length
        ? Math.round(
            recordedDays.reduce((sum, percentage) => sum + percentage, 0) /
              recordedDays.length,
          )
        : 0,
    };
  });
  const availableYears = Array.from(
    new Set([
      new Date().getFullYear(),
      ...data.records.map((record) => Number(record.date.slice(0, 4))),
      ...data.plans.map((plan) => Number(plan.startDate.slice(0, 4))),
    ]),
  )
    .filter(Number.isFinite)
    .sort((left, right) => right - left);
  const yearValue = availableYears.includes(Number(selectedYear))
    ? Number(selectedYear)
    : availableYears[0];
  const yearMonths = Array.from({ length: 12 }, (_, monthIndex) => {
    const month = String(monthIndex + 1).padStart(2, "0");
    const monthRecords = data.records.filter(
      (record) =>
        record.date.slice(0, 4) === String(yearValue) &&
        record.date.slice(5, 7) === month,
    );
    const dailyRates = Array.from(
      groupRecordsByDate(monthRecords).values(),
      dailyCompletion,
    );
    return {
      label: new Date(yearValue, monthIndex, 1)
        .toLocaleDateString("en", { month: "short" })
        .slice(0, 3),
      percentage: dailyRates.length
        ? Math.round(
            dailyRates.reduce((sum, percentage) => sum + percentage, 0) /
              dailyRates.length,
          )
        : 0,
    };
  });

  const currentPlanDayRate =
    activePlan && activePlan.durationDays > 0
      ? (currentDay ?? 0) / activePlan.durationDays
      : 0;
  const activeStatusText = !activePlan
    ? "No active plan"
    : planPercent >= Math.round(currentPlanDayRate * 100)
      ? "On Track"
      : "Needs Focus";

  const updateTaskProgress = (
    taskId: string,
    subTaskId: string | null,
    value: number,
  ) => {
    if (!activePlan || !Number.isFinite(value)) return;
    setNotice("");
    setData((current) => {
      const currentPlan = current.plans.find(
        (plan) => plan.id === activePlan.id && plan.status === "active",
      );
      if (!currentPlan) return current;
      const currentTask = currentPlan.tasks.find((task) => task.id === taskId);
      if (!currentTask) return current;
      const dailyRecords = current.records.filter(
        (record) => record.planId === currentPlan.id && record.date === today,
      );
      const originalRecord = dailyRecords.find(
        (record) => record.taskId === currentTask.id,
      );
      const record =
        originalRecord ?? createDailyRecord(currentPlan, currentTask, today);
      const nextRecord = updateRecordProgress(record, subTaskId, value);
      const recordsForToday = currentPlan.tasks.map((planTask) => {
        const existing = dailyRecords.find(
          (entry) => entry.taskId === planTask.id,
        );
        return existing ?? createDailyRecord(currentPlan, planTask, today);
      });
      const nextRecordsForToday = recordsForToday.map((entry) =>
        entry.taskId === currentTask.id ? nextRecord : entry,
      );
      const otherRecords = current.records.filter(
        (entry) => entry.planId !== currentPlan.id || entry.date !== today,
      );
      return { ...current, records: [...otherRecords, ...nextRecordsForToday] };
    });
  };

  const savePlan = (draft: StudyPlanDraft, activate: boolean) => {
    const planId = createId();
    const plan: StudyPlan = {
      ...draft,
      id: planId,
      status: activate ? "active" : "draft",
      createdAt: new Date().toISOString(),
    };
    setData((current) => ({
      ...current,
      plans: [
        ...current.plans.map((item) =>
          activate && item.status === "active"
            ? { ...item, status: "replaced" as const }
            : item,
        ),
        plan,
      ],
    }));
    setEditor(null);
    setNotice(activate ? "" : `${plan.name} was saved as a draft.`);
  };

  const saveEditedPlan = (draft: StudyPlanDraft) => {
    if (editor?.mode !== "edit-plan") return;
    setData((current) => ({
      ...current,
      plans: current.plans.map((plan) =>
        plan.id === editor.planId &&
        (plan.status === "active" || plan.status === "draft")
          ? { ...plan, ...draft }
          : plan,
      ),
    }));
    setEditor(null);
    setNotice("Plan details saved. Existing daily records were preserved.");
  };

  const saveEditedTask = (editedTask: StudyTask) => {
    if (editor?.mode !== "edit-task") return;
    setData((current) => ({
      ...current,
      plans: current.plans.map((plan) =>
        plan.id === editor.planId && plan.status === "active"
          ? {
              ...plan,
              tasks: plan.tasks.map((task) =>
                task.id === editedTask.id ? editedTask : task,
              ),
            }
          : plan,
      ),
    }));
    setEditor(null);
    setOpenTaskMenuId(null);
    setNotice("Task saved. Existing daily records were preserved.");
  };

  const changePlanStatus = (
    planId: string,
    status: StudyPlanStatus,
  ) => {
    const plan = data.plans.find((item) => item.id === planId);
    if (!plan) return;
    if (status === "completed" && !window.confirm(`Complete "${plan.name}"?`)) {
      return;
    }
    if (status === "archived" && !window.confirm(`Archive "${plan.name}"?`)) {
      return;
    }
    setData((current) => ({
      ...current,
      plans: current.plans.map((item) => {
        if (item.id === planId) return { ...item, status };
        if (status === "active" && item.status === "active") {
          return { ...item, status: "replaced" };
        }
        return item;
      }),
    }));
    setNotice(
      status === "active"
        ? ""
        : `${plan.name} was marked ${statusLabel(status).toLowerCase()}. Its history remains saved.`,
    );
  };

  const removeTask = (planId: string, task: StudyTask) => {
    if (!window.confirm(`Remove "${task.name}" from this plan? Past records will be preserved.`)) {
      return;
    }
    setData((current) => ({
      ...current,
      plans: current.plans.map((plan) =>
        plan.id === planId && plan.status === "active"
          ? { ...plan, tasks: plan.tasks.filter((item) => item.id !== task.id) }
          : plan,
      ),
    }));
    setOpenTaskMenuId(null);
    setNotice(`${task.name} was removed. Its daily history remains saved.`);
  };

  const selectedPlan = data.plans.find((plan) => plan.id === selectedPlanId) ?? null;
  const editorPlan =
    editor?.mode === "edit-plan"
      ? data.plans.find((plan) => plan.id === editor.planId)
      : undefined;
  const editorTask =
    editor?.mode === "edit-task"
      ? data.plans
          .find((plan) => plan.id === editor.planId)
          ?.tasks.find((task) => task.id === editor.taskId)
      : undefined;

  if (!user?.id || loadedUserId !== user.id) {
    return (
      <main className={`${styles.studiesPage} aurePage`}>
        <DashboardDate date={today} />
        <div className={styles.loadingPanel}>Loading your study plans...</div>
      </main>
    );
  }

  if (!canPersist) {
    return (
      <main className={`${styles.studiesPage} aurePage`}>
        <DashboardDate date={today} />
        <p role="alert" className={styles.errorMessage}>
          {storageError || "Unable to sync study plans. Please refresh to retry."}
        </p>
      </main>
    );
  }

  return (
    <main className={`${styles.studiesPage} aurePage`}>
      <DashboardDate date={today} />
      <header className={`${styles.pageHeader} aureHeader`}>
        <div>
          <h1>Studies</h1>
          <p>Plan, execute, and track your learning and personal growth.</p>
        </div>
        <button
          type="button"
          className={styles.createButton}
          onClick={() => setEditor({ mode: "create-plan" })}
        >
          <Plus aria-hidden="true" />
          Create Plan
        </button>
      </header>

      {storageError && (
        <p role="alert" className={styles.errorMessage}>
          {storageError}
        </p>
      )}
      {notice && (
        <p role="status" className={styles.notice}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">
            <X aria-hidden="true" />
          </button>
        </p>
      )}

      <section className={styles.topGrid}>
        <article className={`${styles.card} ${styles.todayOverview}`}>
          <section className={styles.progressPanel}>
            <h2>Plan Progress</h2>
            {activePlan ? (
              <>
                <div
                  className={styles.progressRing}
                  role="img"
                  aria-label={`Plan completion ${planPercent}%`}
                  style={{ "--progress": `${planPercent * 3.6}deg` } as React.CSSProperties}
                >
                  <div className={styles.progressRingInner}>
                    <BookOpen aria-hidden="true" />
                    <strong>{planPercent}%</strong>
                    <span>Plan<br />Completion</span>
                  </div>
                </div>
                <p className={styles.progressSummary}>
                  {completedTasks} of {totalTasks} tasks complete today
                </p>
              </>
            ) : (
              <div className={styles.emptyProgress}>
                <BookOpen aria-hidden="true" />
                <strong>Start a plan</strong>
                <span>Progress will appear here.</span>
              </div>
            )}
          </section>

          <section className={styles.tasksPanel}>
            <div className={styles.sectionTitle}>
              <h2>Today&apos;s Tasks</h2>
              {activePlan && (
                <span className={styles.taskCount}>
                  {completedTasks}/{totalTasks}
                </span>
              )}
            </div>
            {!activePlan ? (
              <div className={styles.emptyTasks}>
                <p>No active study plan.</p>
                <button
                  type="button"
                  className={styles.inlineButton}
                  onClick={() => setEditor({ mode: "create-plan" })}
                >
                  <Plus aria-hidden="true" />
                  Create your first plan
                </button>
              </div>
            ) : activePlan.tasks.length ? (
              <div className={styles.taskList}>
                {activePlan.tasks.map((task) => {
                  const record =
                    data.records.find(
                      (item) =>
                        item.planId === activePlan.id &&
                        item.taskId === task.id &&
                        item.date === today,
                    ) ?? createDailyRecord(activePlan, task, today);
                  return (
                    <article className={styles.taskRow} key={task.id}>
                      <div className={styles.taskInfo}>
                        <strong title={task.name}>{task.name}</strong>
                        <span>
                          {task.description || `Target: ${taskTargetLabel(task)}`}
                        </span>
                      </div>
                      <div
                        className={styles.taskProgressTrack}
                        role="progressbar"
                        aria-label={`${task.name} completion`}
                        aria-valuenow={record.completionPercentage}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <span
                          style={{ width: `${record.completionPercentage}%` }}
                        />
                      </div>
                      <div className={styles.taskQuantity}>
                        {record.subItems.length ? (
                          <span>
                            {record.actualCompletedQuantity}/
                            {record.targetQuantity} parts
                          </span>
                        ) : (
                          <>
                            <span>
                              {record.actualCompletedQuantity}/
                              {record.targetQuantity}{" "}
                              {unitLabel(
                                record.unit === "parts" ? "custom" : record.unit,
                                record.customUnit,
                              )}
                            </span>
                            <div className={styles.quantityControls}>
                              <button
                                type="button"
                                aria-label={`Decrease ${task.name} progress`}
                                disabled={record.actualCompletedQuantity <= 0}
                                onClick={() =>
                                  updateTaskProgress(
                                    task.id,
                                    null,
                                    record.actualCompletedQuantity - 1,
                                  )
                                }
                              >
                                −
                              </button>
                              <input
                                type="number"
                                min="0"
                                max={record.targetQuantity}
                                step="any"
                                aria-label={`${task.name} completed quantity`}
                                value={record.actualCompletedQuantity}
                                onChange={(event) =>
                                  updateTaskProgress(
                                    task.id,
                                    null,
                                    Number(event.target.value),
                                  )
                                }
                              />
                              <button
                                type="button"
                                aria-label={`Increase ${task.name} progress`}
                                disabled={
                                  record.actualCompletedQuantity >=
                                  record.targetQuantity
                                }
                                onClick={() =>
                                  updateTaskProgress(
                                    task.id,
                                    null,
                                    record.actualCompletedQuantity + 1,
                                  )
                                }
                              >
                                +
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                      <span
                        className={`${styles.statusBadge} ${styles[`task${record.status}`]}`}
                      >
                        <i aria-hidden="true" />
                        {taskStatusLabel(record)}
                      </span>
                      <div className={styles.taskMenuWrap}>
                        <button
                          type="button"
                          className={styles.menuButton}
                          aria-label={`Actions for ${task.name}`}
                          aria-expanded={openTaskMenuId === task.id}
                          onClick={() =>
                            setOpenTaskMenuId((current) =>
                              current === task.id ? null : task.id,
                            )
                          }
                        >
                          <Ellipsis aria-hidden="true" />
                        </button>
                        {openTaskMenuId === task.id && (
                          <div className={styles.taskMenu}>
                            <button
                              type="button"
                              onClick={() =>
                                setEditor({
                                  mode: "edit-task",
                                  planId: activePlan.id,
                                  taskId: task.id,
                                })
                              }
                            >
                              <Pencil aria-hidden="true" />
                              Edit task
                            </button>
                            <button
                              type="button"
                              className={styles.removeTaskAction}
                              onClick={() => removeTask(activePlan.id, task)}
                            >
                              <Trash2 aria-hidden="true" />
                              Remove task
                            </button>
                          </div>
                        )}
                      </div>
                      {record.subItems.length > 0 && (
                        <div className={styles.subTaskProgressList}>
                          {record.subItems.map((item) => (
                            <div
                              className={styles.subTaskProgress}
                              key={item.subTaskId}
                            >
                              <span className={styles.subTaskName}>{item.name}</span>
                              <span className={styles.subTaskAmount}>
                                {item.actualCompletedQuantity}/{item.targetQuantity}{" "}
                                {unitLabel(item.unit, item.customUnit)}
                              </span>
                              <div className={styles.subTaskControls}>
                                <button
                                  type="button"
                                  aria-label={`Decrease ${item.name}`}
                                  disabled={item.actualCompletedQuantity <= 0}
                                  onClick={() =>
                                    updateTaskProgress(
                                      task.id,
                                      item.subTaskId,
                                      item.actualCompletedQuantity - 1,
                                    )
                                  }
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  max={item.targetQuantity}
                                  step="any"
                                  aria-label={`${item.name} completed quantity`}
                                  value={item.actualCompletedQuantity}
                                  onChange={(event) =>
                                    updateTaskProgress(
                                      task.id,
                                      item.subTaskId,
                                      Number(event.target.value),
                                    )
                                  }
                                />
                                <button
                                  type="button"
                                  aria-label={`Increase ${item.name}`}
                                  disabled={
                                    item.actualCompletedQuantity >= item.targetQuantity
                                  }
                                  onClick={() =>
                                    updateTaskProgress(
                                      task.id,
                                      item.subTaskId,
                                      item.actualCompletedQuantity + 1,
                                    )
                                  }
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptyTasks}>
                <p>This plan has no daily tasks yet.</p>
                <button
                  type="button"
                  className={styles.inlineButton}
                  onClick={() => setEditor({ mode: "edit-plan", planId: activePlan.id })}
                >
                  <Plus aria-hidden="true" />
                  Add tasks
                </button>
              </div>
            )}
          </section>
        </article>

        <article className={`${styles.card} ${styles.insightsCard}`}>
          <h2>
            <Lightbulb aria-hidden="true" />
            Plan Insights
          </h2>
          {activePlan ? (
            <>
              <div className={styles.insightScore}>
                <strong>{planPercent}%</strong>
                <span>Plan Completion</span>
                <small>{remainingDays} days remaining in this plan</small>
              </div>
              <div className={styles.insightMetrics}>
                <div>
                  <CalendarDays aria-hidden="true" />
                  <strong>{planSuccessfulDays}</strong>
                  <span>Successful Days</span>
                </div>
                <div>
                  <Target aria-hidden="true" />
                  <strong>
                    {previousPlanChange === null
                      ? "—"
                      : `${previousPlanChange > 0 ? "+" : ""}${previousPlanChange}%`}
                  </strong>
                  <span>vs. Previous Plan</span>
                </div>
                <div>
                  <TrendingUp aria-hidden="true" />
                  <strong className={styles.trackStatus}>{activeStatusText}</strong>
                  <span>Plan Status</span>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.emptyInsight}>
              <Lightbulb aria-hidden="true" />
              <p>Create or activate a plan to see progress insights.</p>
            </div>
          )}
        </article>
      </section>

      <section className={`${styles.card} ${styles.currentPlanCard}`}>
        <div className={styles.currentPlanIdentity}>
          <span>Current Plan</span>
          <div>
            <h2>{activePlan?.name ?? "No active plan"}</h2>
            {activePlan && (
              <span className={`${styles.statusBadge} ${styles.planActive}`}>
                <i aria-hidden="true" />
                Active
              </span>
            )}
          </div>
        </div>
        {activePlan ? (
          <>
            <div className={styles.currentPlanFact}>
              <CalendarDays aria-hidden="true" />
              <span>Duration: {formatDuration(activePlan.durationDays)}</span>
            </div>
            <div className={styles.currentPlanFact}>
              <CalendarDays aria-hidden="true" />
              <span>
                {formatCompactDate(activePlan.startDate)} –{" "}
                {formatDate(activePlan.endDate)}
              </span>
            </div>
            <div className={styles.currentPlanFact}>
              <Target aria-hidden="true" />
              <span>
                {currentDay === null
                  ? `Starts in ${daysBetween(today, activePlan.startDate)} days`
                  : `Day ${currentDay} of ${activePlan.durationDays}`}
              </span>
            </div>
            <button
              type="button"
              className={styles.viewPlanButton}
              onClick={() => setSelectedPlanId(activePlan.id)}
            >
              View Plan
            </button>
          </>
        ) : (
          <button
            type="button"
            className={styles.viewPlanButton}
            onClick={() => setSelectedPlanId("__history__")}
            disabled={!data.plans.length}
          >
            View Plans
          </button>
        )}
      </section>

      <section className={styles.bottomGrid}>
        <article className={`${styles.card} ${styles.chartCard}`}>
          <div className={styles.chartHeader}>
            <h2>Weekly Progress</h2>
            <PeriodDropdown
              ariaLabel="Study progress period"
              options={progressPeriods}
              value={progressPeriod}
              onChange={setProgressPeriod}
            />
          </div>
          <div
            className={`${styles.weeklyChart} ${
              progressPeriod === "monthly" ? styles.monthlyProgressChart : ""
            }`}
          >
            {(progressPeriod === "weekly" ? weekDays : monthWeeks).map((day) => (
              <div className={styles.chartColumn} key={day.date}>
                <strong>{day.percentage}%</strong>
                <div
                  className={styles.chartTrack}
                  role="img"
                  aria-label={`${day.label}: ${day.percentage}% complete`}
                >
                  <span style={{ height: `${day.percentage}%` }} />
                </div>
                <span>{day.label}</span>
              </div>
            ))}
          </div>
        </article>

        <article className={`${styles.card} ${styles.chartCard}`}>
          <div className={styles.chartHeader}>
            <h2>Yearly Summary</h2>
            <select
              className={styles.chartSelect}
              aria-label="Choose a year"
              value={yearValue}
              onChange={(event) => setSelectedYear(event.target.value)}
            >
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.yearlyChart}>
            {yearMonths.map((month) => (
              <div className={styles.chartColumn} key={month.label}>
                <strong>{month.percentage}%</strong>
                <div
                  className={styles.chartTrack}
                  role="img"
                  aria-label={`${month.label} ${yearValue}: ${month.percentage}% complete`}
                >
                  <span style={{ height: `${month.percentage}%` }} />
                </div>
                <span>{month.label}</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      {editor?.mode === "create-plan" && (
        <StudiesEditorModal
          mode="create-plan"
          onClose={() => setEditor(null)}
          onSavePlan={savePlan}
        />
      )}
      {editor?.mode === "edit-plan" && editorPlan && (
        <StudiesEditorModal
          key={editorPlan.id}
          mode="edit-plan"
          plan={editorPlan}
          onClose={() => setEditor(null)}
          onSavePlan={(draft) => saveEditedPlan(draft)}
        />
      )}
      {editor?.mode === "edit-task" && editorTask && (
        <StudiesEditorModal
          key={editorTask.id}
          mode="edit-task"
          task={editorTask}
          onClose={() => setEditor(null)}
          onSaveTask={saveEditedTask}
        />
      )}

      {(selectedPlan || selectedPlanId === "__history__") && (
        <div
          className={styles.detailBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedPlanId(null);
          }}
        >
          <section
            className={styles.detailModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-detail-title"
          >
            <header className={styles.detailHeader}>
              <div>
                <h2 id="plan-detail-title">
                  {selectedPlan?.name ?? "Study plans"}
                </h2>
                {selectedPlan && (
                  <p>
                    {formatDate(selectedPlan.startDate)} –{" "}
                    {formatDate(selectedPlan.endDate)} ·{" "}
                    {formatDuration(selectedPlan.durationDays)}
                  </p>
                )}
              </div>
              <button
                type="button"
                className={styles.detailClose}
                onClick={() => setSelectedPlanId(null)}
                aria-label="Close plan details"
              >
                <X aria-hidden="true" />
              </button>
            </header>
            {selectedPlan && (
              <>
                <div className={styles.detailPlanHeading}>
                  <span
                    className={`${styles.statusBadge} ${styles[`plan${selectedPlan.status}`]}`}
                  >
                    {statusLabel(selectedPlan.status)}
                  </span>
                  <div className={styles.detailActions}>
                    {selectedPlan.status !== "active" && (
                      <button
                        type="button"
                        className={styles.primaryAction}
                        onClick={() =>
                          changePlanStatus(selectedPlan.id, "active")
                        }
                      >
                        Activate
                      </button>
                    )}
                    {(selectedPlan.status === "active" ||
                      selectedPlan.status === "draft") && (
                      <button
                        type="button"
                        className={styles.secondaryAction}
                        onClick={() => {
                          setEditor({ mode: "edit-plan", planId: selectedPlan.id });
                          setSelectedPlanId(null);
                        }}
                      >
                        <Pencil aria-hidden="true" />
                        Edit
                      </button>
                    )}
                    {selectedPlan.status === "active" && (
                      <button
                        type="button"
                        className={styles.secondaryAction}
                        onClick={() =>
                          changePlanStatus(selectedPlan.id, "completed")
                        }
                      >
                        <Check aria-hidden="true" />
                        Complete
                      </button>
                    )}
                    {selectedPlan.status !== "archived" && (
                      <button
                        type="button"
                        className={styles.secondaryAction}
                        onClick={() =>
                          changePlanStatus(selectedPlan.id, "archived")
                        }
                      >
                        <Trash2 aria-hidden="true" />
                        Archive
                      </button>
                    )}
                  </div>
                </div>
                <div className={styles.detailFacts}>
                  <span>
                    <CircleCheck aria-hidden="true" />
                    {planCompletion(data.records, selectedPlan.id)}% recorded completion
                  </span>
                  <span>
                    <Clock3 aria-hidden="true" />
                    {successfulDays(data.records, selectedPlan.id)} successful days
                  </span>
                </div>
                <h3>Daily tasks</h3>
                {selectedPlan.tasks.length ? (
                  <ul className={styles.detailTaskList}>
                    {selectedPlan.tasks.map((task) => (
                      <li key={task.id}>
                        <span>
                          <strong>{task.name}</strong>
                          {task.description && <small>{task.description}</small>}
                        </span>
                        <span className={styles.detailTarget}>
                          {task.subItems.length
                            ? task.subItems
                                .map(
                                  (item) =>
                                    `${item.name}: ${item.target} ${unitLabel(item.unit, item.customUnit)}`,
                                )
                                .join(" · ")
                            : taskTargetLabel(task)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.detailEmpty}>No tasks in this plan yet.</p>
                )}
              </>
            )}
            <div className={styles.historySection}>
              <h3>{selectedPlan ? "Previous and other plans" : "All study plans"}</h3>
              {data.plans.length ? (
                <ul className={styles.historyList}>
                  {[...data.plans]
                    .sort((left, right) =>
                      right.createdAt.localeCompare(left.createdAt),
                    )
                    .map((plan) => (
                      <li key={plan.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedPlanId(plan.id)}
                          aria-current={plan.id === selectedPlanId}
                        >
                          <span>
                            <strong>{plan.name}</strong>
                            <small>
                              {formatCompactDate(plan.startDate)} –{" "}
                              {formatCompactDate(plan.endDate)}
                            </small>
                          </span>
                          <span
                            className={`${styles.statusBadge} ${styles[`plan${plan.status}`]}`}
                          >
                            {statusLabel(plan.status)}
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className={styles.detailEmpty}>
                  Your previous plans will appear here.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
};

const dateFromWeekday = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en", { weekday: "short" });

export default StudiesPage;
