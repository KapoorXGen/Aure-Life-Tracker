"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Droplet,
  Dumbbell,
  Flame,
  Target,
  Utensils,
  X,
} from "lucide-react";

import API_BASE_URL from "@/lib/api";
import { useCurrentUser } from "@/components/dashboard/CurrentUserContext";
import DashboardDate from "@/components/dashboard/DashboardDate";
import {
  STUDIES_STORAGE_KEY_PREFIX,
  localDate,
  parseStudiesState,
} from "@/components/studies/utils";
import type { StudyDailyRecord, StudiesState } from "@/components/studies/types";
import styles from "./page.module.css";

type ApiTask = {
  _id: string;
  title: string;
  priority: number;
  completed: boolean;
  completedDate?: string;
  repeat: "Once" | "Daily" | "Custom";
  dueDate: string;
  sourceType?: "manual" | "water" | "workout" | "nutrition";
};

type OverviewBar = {
  startDate: string;
  endDate: string;
  completionPercentage: number;
};

type ModuleName = "Water Intake" | "Nutrient Intake" | "Workout" | "Studies";

type ModulePercentage = {
  name: ModuleName;
  percentage: number;
};

const MODULE_ROUTES: Record<ModuleName, string> = {
  "Water Intake": "/dashboard/water-intake",
  "Nutrient Intake": "/dashboard/nutrient-intake",
  Workout: "/dashboard/workout",
  Studies: "/dashboard/studies",
};

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

const average = (values: number[]) =>
  values.length
    ? Math.round(values.reduce((total, value) => total + value, 0) / values.length)
    : 0;

const loadStudiesState = (userId?: string): StudiesState => {
  if (!userId) return { plans: [], records: [] };

  const saved = window.localStorage.getItem(
    `${STUDIES_STORAGE_KEY_PREFIX}:${userId}`,
  );
  if (!saved) return { plans: [], records: [] };

  try {
    return parseStudiesState(saved);
  } catch {
    return { plans: [], records: [] };
  }
};

const addDays = (date: string, count: number) => {
  const value = new Date(`${date}T00:00:00`);
  value.setDate(value.getDate() + count);
  return localDate(value);
};

const getWeekStart = (date: string) => {
  const value = new Date(`${date}T00:00:00`);
  const day = value.getDay();
  return addDays(date, day === 0 ? -6 : 1 - day);
};

const formatSelectedDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

const ringStyle = (percentage: number) =>
  ({
    "--ring-progress": `${Math.max(0, Math.min(100, percentage)) * 2.64}px`,
  }) as CSSProperties;

export default function Dashboard() {
  const user = useCurrentUser();
  const today = useMemo(() => localDate(), []);
  const timezoneOffset = new Date().getTimezoneOffset();

  const [loading, setLoading] = useState(true);
  const [weeklyLoading, setWeeklyLoading] = useState(true);
  const [yearlyLoading, setYearlyLoading] = useState(true);
  const [error, setError] = useState("");
  const [tasks, setTasks] = useState<ApiTask[]>([]);
  const [modulePercentages, setModulePercentages] = useState<ModulePercentage[]>([
    { name: "Water Intake", percentage: 0 },
    { name: "Nutrient Intake", percentage: 0 },
    { name: "Workout", percentage: 0 },
    { name: "Studies", percentage: 0 },
  ]);
  const [weeklyBars, setWeeklyBars] = useState<
    Array<{ date: string; label: string; percentage: number }>
  >([]);
  const [yearlyBars, setYearlyBars] = useState<
    Array<{ label: string; percentage: number }>
  >([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [completedTaskNames, setCompletedTaskNames] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadTasks = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/todos`, {
          credentials: "include",
          signal: controller.signal,
        });
        const data: {
          success?: boolean;
          message?: string;
          tasks?: ApiTask[];
        } = await response.json();

        if (!response.ok || data.success !== true) {
          throw new Error(data.message || "Unable to load dashboard tasks.");
        }
        if (active) setTasks(data.tasks ?? []);
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load dashboard tasks.",
          );
        }
      }
    };

    void loadTasks();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const getData = async <T,>(path: string): Promise<T> => {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        credentials: "include",
        signal: controller.signal,
      });
      const data = (await response.json()) as T & {
        success?: boolean;
        message?: string;
      };
      if (!response.ok || data.success !== true) {
        throw new Error(data.message || "Unable to load dashboard data.");
      }
      return data;
    };

    const loadDailyData = async () => {
      setLoading(true);
      setError("");
      try {
        const [
          waterData,
          nutritionData,
          workoutData,
        ] = await Promise.all([
          getData<{ percentage?: number }>(`/water?date=${today}`),
          getData<{
            profile?: { goals?: { calories?: number } | null };
            totals?: { calories?: number };
          }>(`/nutrition?date=${today}`),
          getData<{
            plan?: {
              versions?: Array<{
                effectiveFrom: string;
                version: number;
                exercises: Array<{ exerciseKey: string }>;
              }>;
            } | null;
            today?: {
              completedExerciseIds?: string[];
              isScheduled?: boolean;
              status?: string;
            } | null;
          }>(
            `/workouts?date=${today}&timezoneOffset=${timezoneOffset}`,
          ),
        ]);

        if (!active) return;

        const studies = loadStudiesState(user?.id);

        const activeStudyPlan =
          studies.plans.find(
            (plan) =>
              plan.status === "active" &&
              plan.startDate <= today &&
              plan.endDate >= today,
          ) ?? null;
        const studyTodayRecords = activeStudyPlan
          ? studies.records.filter(
              (record) =>
                record.planId === activeStudyPlan.id && record.date === today,
            )
          : [];
        const studyPercentage = activeStudyPlan
          ? studyTodayRecords.length
            ? average(studyTodayRecords.map((record) => record.completionPercentage))
            : 0
          : 0;

        const calorieGoal = nutritionData.profile?.goals?.calories;
        const caloriesConsumed = nutritionData.totals?.calories ?? 0;
        const nutritionPercentage =
          calorieGoal && calorieGoal > 0
            ? clamp((caloriesConsumed / calorieGoal) * 100)
            : 0;

        const workoutExercises = workoutData.plan?.versions
          ?.filter((version: { effectiveFrom: string }) => version.effectiveFrom <= today)
          .sort(
            (
              left: { effectiveFrom: string; version: number },
              right: { effectiveFrom: string; version: number },
            ) => left.effectiveFrom.localeCompare(right.effectiveFrom) || left.version - right.version,
          )
          .at(-1)?.exercises ?? [];
        const completedExerciseIds = workoutData.today?.completedExerciseIds ?? [];
        const workoutPercentage =
          workoutData.today?.isScheduled === false || workoutExercises.length === 0
            ? workoutData.today?.status === "completed"
              ? 100
              : 0
            : clamp(completedExerciseIds.length / workoutExercises.length * 100);

        const moduleData: ModulePercentage[] = [
          { name: "Water Intake", percentage: clamp(waterData.percentage ?? 0) },
          { name: "Nutrient Intake", percentage: nutritionPercentage },
          { name: "Workout", percentage: workoutPercentage },
          { name: "Studies", percentage: studyPercentage },
        ];
        setModulePercentages(moduleData);
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load dashboard data.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const loadWeeklyData = async () => {
      setWeeklyLoading(true);
      try {
        const [waterData, nutritionData, workoutData] = await Promise.all([
          getData<{ bars?: OverviewBar[] }>(
            `/water/overview?period=weekly&date=${today}`,
          ),
          getData<{ bars?: OverviewBar[] }>(
            `/nutrition/overview?period=weekly&date=${today}`,
          ),
          getData<{
            bars?: Array<{
              date: string;
              isScheduled: boolean;
              completed: boolean;
            }>;
          }>(
            `/workouts/overview?period=weekly&date=${today}&timezoneOffset=${timezoneOffset}`,
          ),
        ]);
        if (!active) return;

        const studies = loadStudiesState(user?.id);
        const activeStudyPlan =
          studies.plans.find(
            (plan) =>
              plan.status === "active" &&
              plan.startDate <= today &&
              plan.endDate >= today,
          ) ?? null;
        const waterBars = waterData.bars ?? [];
        const nutritionBars = nutritionData.bars ?? [];
        const workoutBars = workoutData.bars ?? [];
        const weekStart = getWeekStart(today);
        setWeeklyBars(
          Array.from({ length: 7 }, (_, index) => {
            const date = addDays(weekStart, index);
            const values: number[] = [];
            const water = waterBars.find((bar) => bar.startDate === date);
            const nutrition = nutritionBars.find(
              (bar) => bar.startDate === date,
            );
            const workout = workoutBars.find((bar) => bar.date === date);
            if (water) values.push(clamp(water.completionPercentage));
            if (nutrition) values.push(clamp(nutrition.completionPercentage));
            if (workout?.isScheduled) values.push(workout.completed ? 100 : 0);

            const studyRecords = studies.records.filter(
              (record) =>
                record.date === date &&
                (!activeStudyPlan || record.planId === activeStudyPlan.id),
            );
            if (studyRecords.length) {
              values.push(
                average(
                  studyRecords.map((record) => record.completionPercentage),
                ),
              );
            }

            return {
              date,
              label: new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
                weekday: "short",
              }),
              percentage: average(values),
            };
          }),
        );
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load weekly dashboard data.",
          );
        }
      } finally {
        if (active) setWeeklyLoading(false);
      }
    };

    const loadYearlyData = async () => {
      setYearlyLoading(true);
      try {
        const [waterData, nutritionData] = await Promise.all([
          getData<{ bars?: OverviewBar[] }>(
            `/water/overview?period=yearly&date=${today}`,
          ),
          getData<{ bars?: OverviewBar[] }>(
            `/nutrition/overview?period=yearly&date=${today}`,
          ),
        ]);
        if (!active) return;

        const studies = loadStudiesState(user?.id);
        const waterBars = waterData.bars ?? [];
        const nutritionBars = nutritionData.bars ?? [];
        const monthNames = [
          "Jan", "Feb", "Mar", "Apr", "May", "Jun",
          "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];
        setYearlyBars(
          monthNames.map((label, monthIndex) => {
            const values: number[] = [];
            if (waterBars[monthIndex]) {
              values.push(clamp(waterBars[monthIndex].completionPercentage));
            }
            if (nutritionBars[monthIndex]) {
              values.push(
                clamp(nutritionBars[monthIndex].completionPercentage),
              );
            }

            const startDate = `${today.slice(0, 4)}-${String(monthIndex + 1).padStart(2, "0")}-01`;
            const endDate = `${today.slice(0, 4)}-${String(monthIndex + 1).padStart(2, "0")}-${new Date(
              Number(today.slice(0, 4)),
              monthIndex + 1,
              0,
            ).getDate()}`;
            const monthStudyRecords = studies.records.filter(
              (record) => record.date >= startDate && record.date <= endDate,
            );
            if (monthStudyRecords.length) {
              values.push(
                average(
                  monthStudyRecords.map(
                    (record) => record.completionPercentage,
                  ),
                ),
              );
            }

            return { label, percentage: average(values) };
          }),
        );
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load yearly dashboard data.",
          );
        }
      } finally {
        if (active) setYearlyLoading(false);
      }
    };

    void loadDailyData();
    void loadWeeklyData();
    void loadYearlyData();

    return () => {
      active = false;
      controller.abort();
    };
  }, [today, timezoneOffset, user?.id]);

  const openDay = async (date: string) => {
    setSelectedDate(date);
    setCompletedTaskNames([]);

    try {
      const names = new Set<string>();

      for (const task of tasks) {
        const completed =
          task.repeat === "Daily"
            ? task.completedDate === date
            : task.completed &&
              (!task.completedDate || task.completedDate === date) &&
              (!task.dueDate || task.dueDate === date);
        if (completed) names.add(task.title);
      }

      const [waterHistoryResponse, nutritionDashboardResponse] =
        await Promise.all([
          fetch(
            `${API_BASE_URL}/water/history?startDate=${date}&endDate=${date}`,
            { credentials: "include" },
          ),
          fetch(
            `${API_BASE_URL}/nutrition?date=${date}`,
            { credentials: "include" },
          ),
        ]);
      const [waterHistory, nutritionDashboard] = await Promise.all([
        waterHistoryResponse.json(),
        nutritionDashboardResponse.json(),
      ]);

      const waterDay = waterHistory.days?.[0];
      if (waterDay && waterDay.percentage >= 100) {
        names.add("Water Intake Goal");
      }

      const nutritionGoal = nutritionDashboard.profile?.goals?.calories;
      if (
        nutritionGoal &&
        nutritionGoal > 0 &&
        nutritionDashboard.totals?.calories >= nutritionGoal
      ) {
        names.add("Nutrient Intake Goal");
      }

      const savedStudies = user?.id
        ? window.localStorage.getItem(`${STUDIES_STORAGE_KEY_PREFIX}:${user.id}`)
        : null;
      if (savedStudies) {
        try {
          const studies = parseStudiesState(savedStudies);
          studies.records
            .filter(
              (record: StudyDailyRecord) =>
                record.date === date && record.status === "completed",
            )
            .forEach((record) => {
              const plan = studies.plans.find((item) => item.id === record.planId);
              const task = plan?.tasks.find((item) => item.id === record.taskId);
              if (task) names.add(task.name);
            });
        } catch {
          // A malformed local Studies record should not block the dashboard popup.
        }
      }

      setCompletedTaskNames(Array.from(names));
    } catch {
      setCompletedTaskNames([]);
    }
  };

  const dailyCompletionPercentage = average(
    modulePercentages.map((module) => module.percentage),
  );
  const modulesCompleted = modulePercentages.filter(
    (module) => module.percentage >= 100,
  ).length;
  const modulesCompletionPercentage = clamp(
    (modulesCompleted / modulePercentages.length) * 100,
  );
  const focusCompletionPercentage =
    modulePercentages.length > 0
      ? average(modulePercentages.map((module) => module.percentage))
      : 0;
  const overallCompletionPercentage = average([
    dailyCompletionPercentage,
    focusCompletionPercentage,
  ]);

  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? "Advik";

  return (
    <main className={styles.dashboard}>
      <DashboardDate date={today} />
      <header className={`${styles.header} aureHeader`}>
        <div>
          <h1>Good Evening, {firstName}</h1>
          <p>Here&apos;s your day at a glance.</p>
        </div>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}

      <section className={styles.topGrid} aria-label="Dashboard summary">
        <article className={styles.card}>
          <h2>Daily Completion</h2>
          <div className={styles.dailyContent}>
            <div className={styles.dailyRing} style={ringStyle(dailyCompletionPercentage)}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle className={styles.ringTrack} cx="50" cy="50" r="42" />
                <circle
                  className={styles.ringValue}
                  cx="50"
                  cy="50"
                  r="42"
                  strokeDasharray="264"
                  strokeDashoffset={264 * (1 - dailyCompletionPercentage / 100)}
                />
              </svg>
              <div className={styles.ringLabel}>
                <strong>{dailyCompletionPercentage}%</strong>
              </div>
            </div>

            <div className={styles.summaryStats}>
              <div>
                <CheckCircle2 size={22} strokeWidth={1.8} />
                <p><strong>{modulesCompletionPercentage}%</strong><span>Modules Completion</span></p>
              </div>
              <div>
                <Target size={22} strokeWidth={1.8} />
                <p><strong>{overallCompletionPercentage}%</strong><span>Overall Progress</span></p>
              </div>
              <div>
                <Flame size={22} strokeWidth={1.8} />
                <p><strong>{user?.currentStreak ?? 0}%</strong><span>Current Streak</span></p>
              </div>
            </div>
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.cardTitleRow}>
            <h2>Today&apos;s Focus</h2>
            <span className={styles.taskCount}>
              {modulePercentages.length} tasks
            </span>
          </div>
          <div className={styles.focusList}>
            {loading ? (
              <p className={styles.emptyState}>Loading progress...</p>
            ) : modulePercentages.length ? (
              modulePercentages.map((module) => (
                <Link
                  className={styles.focusRow}
                  href={MODULE_ROUTES[module.name]}
                  key={module.name}
                  aria-label={`Open ${module.name}`}
                >
                  <span>{module.name}</span>
                  <div className={styles.focusBar}>
                    <i style={{ width: `${module.percentage}%` }} />
                  </div>
                  <strong>{module.percentage}%</strong>
                </Link>
              ))
            ) : (
              <p className={styles.emptyState}>No tasks scheduled for today.</p>
            )}
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.cardTitleRow}>
            <h2>Goals Progress</h2>
            <button type="button" className={styles.viewAll}>
              View All →
            </button>
          </div>
          <p className={styles.emptyGoals}>
            No active goals available
          </p>
        </article>
      </section>

      <section
        className={styles.modulesSection}
        aria-label="Module progress"
      >
        <div className={styles.modulesGrid}>
          {modulePercentages.map((module) => {
            const Icon =
              module.name === "Water Intake"
                ? Droplet
                : module.name === "Nutrient Intake"
                  ? Utensils
                  : module.name === "Workout"
                    ? Dumbbell
                    : BookOpen;
            return (
              <Link
                className={styles.moduleCard}
                href={MODULE_ROUTES[module.name]}
                key={module.name}
                aria-label={`Open ${module.name}`}
              >
                <Icon size={22} strokeWidth={1.8} />
                <h3>{module.name}</h3>
                <div className={styles.moduleRing} style={ringStyle(module.percentage)}>
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle className={styles.ringTrack} cx="50" cy="50" r="42" />
                    <circle
                      className={styles.ringValue}
                      cx="50"
                      cy="50"
                      r="42"
                      strokeDasharray="264"
                      strokeDashoffset={264 * (1 - module.percentage / 100)}
                    />
                  </svg>
                  <strong>{module.percentage}%</strong>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className={styles.bottomGrid}>
        <article className={styles.chartCard}>
          <h2>Weekly Overview</h2>
          <div className={styles.weeklyBars} aria-busy={weeklyLoading}>
            {weeklyLoading && !weeklyBars.length ? (
              <p className={styles.emptyState} role="status">
                Loading weekly activity...
              </p>
            ) : weeklyBars.map((bar) => (
              <button
                type="button"
                className={styles.barColumn}
                key={bar.date}
                onClick={() => void openDay(bar.date)}
                aria-label={`View completed tasks for ${bar.label}`}
              >
                <strong>{bar.percentage}%</strong>
                <span className={styles.verticalTrack}>
                  <i style={{ height: `${bar.percentage}%` }} />
                </span>
                <small>{bar.label}</small>
              </button>
            ))}
          </div>
        </article>

        <article className={styles.chartCard}>
          <h2>Yearly Summary</h2>
          <div className={styles.yearlyBars} aria-busy={yearlyLoading}>
            {yearlyLoading && !yearlyBars.length ? (
              <p className={styles.emptyState} role="status">
                Loading yearly activity...
              </p>
            ) : yearlyBars.map((bar) => (
              <div className={styles.barColumn} key={bar.label}>
                <strong>{bar.percentage}%</strong>
                <span className={styles.verticalTrack}>
                  <i style={{ height: `${bar.percentage}%` }} />
                </span>
                <small>{bar.label}</small>
              </div>
            ))}
          </div>
        </article>
      </section>

      {selectedDate && (
        <div
          className={styles.popoverBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedDate(null);
          }}
        >
          <section
            className={styles.completedPopover}
            role="dialog"
            aria-modal="true"
            aria-labelledby="completed-date-title"
          >
            <header>
              <h2 id="completed-date-title">{formatSelectedDate(selectedDate)}</h2>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                aria-label="Close completed tasks"
              >
                <X size={18} />
              </button>
            </header>
            <h3>Completed Tasks</h3>
            {completedTaskNames.length ? (
              <ul>
                {completedTaskNames.map((name) => (
                  <li key={name}>
                    <CheckCircle2 size={16} />
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.noTasks}>No completed tasks on this day.</p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
