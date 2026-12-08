"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  BookOpen,
  CalendarDays,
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

type ModulePercentage = {
  name: string;
  percentage: number;
};

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

const average = (values: number[]) =>
  values.length
    ? Math.round(values.reduce((total, value) => total + value, 0) / values.length)
    : 0;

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
  const [error, setError] = useState("");
  const [tasks, setTasks] = useState<ApiTask[]>([]);
  const [modulePercentages, setModulePercentages] = useState<ModulePercentage[]>([
    { name: "Water Intake", percentage: 0 },
    { name: "Nutrient Intake", percentage: 0 },
    { name: "Workout", percentage: 0 },
    { name: "Studies", percentage: 0 },
  ]);
  const [focusTasks, setFocusTasks] = useState<
    Array<{ name: string; percentage: number }>
  >([]);
  const [weeklyBars, setWeeklyBars] = useState<
    Array<{ date: string; label: string; percentage: number }>
  >([]);
  const [yearlyBars, setYearlyBars] = useState<
    Array<{ label: string; percentage: number }>
  >([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [completedTaskNames, setCompletedTaskNames] = useState<string[]>([]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const [
          tasksResponse,
          waterResponse,
          nutritionResponse,
          workoutResponse,
          waterWeekResponse,
          nutritionWeekResponse,
          workoutWeekResponse,
          waterYearResponse,
          nutritionYearResponse,
        ] = await Promise.all([
          fetch(`${API_BASE_URL}/todos`, { credentials: "include" }),
          fetch(`${API_BASE_URL}/water?date=${today}`, { credentials: "include" }),
          fetch(`${API_BASE_URL}/nutrition?date=${today}`, { credentials: "include" }),
          fetch(
            `${API_BASE_URL}/workouts?date=${today}&timezoneOffset=${timezoneOffset}`,
            { credentials: "include" },
          ),
          fetch(`${API_BASE_URL}/water/overview?period=weekly&date=${today}`, {
            credentials: "include",
          }),
          fetch(`${API_BASE_URL}/nutrition/overview?period=weekly&date=${today}`, {
            credentials: "include",
          }),
          fetch(
            `${API_BASE_URL}/workouts/overview?period=weekly&date=${today}&timezoneOffset=${timezoneOffset}`,
            { credentials: "include" },
          ),
          fetch(`${API_BASE_URL}/water/overview?period=yearly&date=${today}`, {
            credentials: "include",
          }),
          fetch(
            `${API_BASE_URL}/nutrition/overview?period=yearly&date=${today}`,
            { credentials: "include" },
          ),
        ]);

        const [
          tasksData,
          waterData,
          nutritionData,
          workoutData,
          waterWeekData,
          nutritionWeekData,
          workoutWeekData,
          waterYearData,
          nutritionYearData,
        ] = await Promise.all([
          tasksResponse.json(),
          waterResponse.json(),
          nutritionResponse.json(),
          workoutResponse.json(),
          waterWeekResponse.json(),
          nutritionWeekResponse.json(),
          workoutWeekResponse.json(),
          waterYearResponse.json(),
          nutritionYearResponse.json(),
        ]);

        if (
          !tasksResponse.ok ||
          !waterResponse.ok ||
          !nutritionResponse.ok ||
          !workoutResponse.ok
        ) {
          throw new Error("Unable to load dashboard data.");
        }

        const apiTasks: ApiTask[] = tasksData.tasks ?? [];
        setTasks(apiTasks);

        let studies: StudiesState = { plans: [], records: [] };
        if (user?.id) {
          const saved = window.localStorage.getItem(
            `${STUDIES_STORAGE_KEY_PREFIX}:${user.id}`,
          );
          if (saved) {
            try {
              studies = parseStudiesState(saved);
            } catch {
              studies = { plans: [], records: [] };
            }
          }
        }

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
        const nutritionPercentage =
          calorieGoal && calorieGoal > 0
            ? clamp(nutritionData.totals?.calories / calorieGoal * 100)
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

        const studyFocus = activeStudyPlan
          ? activeStudyPlan.tasks.map((task) => {
              const record = studies.records.find(
                (item) =>
                  item.planId === activeStudyPlan.id &&
                  item.taskId === task.id &&
                  item.date === today,
              );
              return {
                name: task.name,
                percentage: record ? record.completionPercentage : 0,
              };
            })
          : [];

        const apiFocus = apiTasks
          .filter((task) => {
            if (task.repeat === "Daily") return task.dueDate === "" || task.dueDate <= today;
            return !task.dueDate || task.dueDate <= today;
          })
          .map((task) => ({
            name: task.title,
            percentage:
              task.repeat === "Daily"
                ? task.completedDate === today
                  ? 100
                  : 0
                : task.completed
                  ? 100
                  : 0,
          }));

        setFocusTasks(
          [...apiFocus, ...studyFocus]
            .filter(
              (task, index, list) =>
                list.findIndex((item) => item.name === task.name) === index,
            )
            .slice(0, 4),
        );

        const waterBars: OverviewBar[] = waterWeekData.bars ?? [];
        const nutritionBars: OverviewBar[] = nutritionWeekData.bars ?? [];
        const workoutBars: Array<{
          date: string;
          isScheduled: boolean;
          completed: boolean;
        }> = workoutWeekData.bars ?? [];

        const weekStart = getWeekStart(today);
        const weeks = Array.from({ length: 7 }, (_, index) => {
          const date = addDays(weekStart, index);
          const values: number[] = [];
          const water = waterBars.find((bar) => bar.startDate === date);
          const nutrition = nutritionBars.find((bar) => bar.startDate === date);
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
            values.push(average(studyRecords.map((record) => record.completionPercentage)));
          }

          return {
            date,
            label: new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
              weekday: "short",
            }),
            percentage: average(values),
          };
        });
        setWeeklyBars(weeks);

        const waterYearBars: OverviewBar[] = waterYearData.bars ?? [];
        const nutritionYearBars: OverviewBar[] = nutritionYearData.bars ?? [];
        const monthNames = [
          "Jan", "Feb", "Mar", "Apr", "May", "Jun",
          "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];

        setYearlyBars(
          monthNames.map((label, monthIndex) => {
            const values: number[] = [];
            if (waterYearBars[monthIndex]) {
              values.push(clamp(waterYearBars[monthIndex].completionPercentage));
            }
            if (nutritionYearBars[monthIndex]) {
              values.push(clamp(nutritionYearBars[monthIndex].completionPercentage));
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
                  monthStudyRecords.map((record) =>
                    record.completionPercentage,
                  ),
                ),
              );
            }

            return { label, percentage: average(values) };
          }),
        );
      } catch (requestError) {
        if (active) {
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

    void load();
    return () => {
      active = false;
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
    focusTasks.length > 0
      ? average(focusTasks.map((task) => task.percentage))
      : 0;
  const overallCompletionPercentage = average([
    dailyCompletionPercentage,
    focusCompletionPercentage,
  ]);

  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? "Advik";
  const formattedHeaderDate = new Date(`${today}T00:00:00`).toLocaleDateString(
    "en-IN",
    {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    },
  );

  return (
    <main className={styles.dashboard}>
      <header className={styles.header}>
        <div>
          <h1>Good Evening, {firstName}</h1>
          <p>Here&apos;s your day at a glance.</p>
        </div>
        <time dateTime={today} className={styles.headerDate}>
          {formattedHeaderDate}
          <CalendarDays size={20} strokeWidth={1.8} />
        </time>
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
                <CheckCircle2 size={17} strokeWidth={2} />
                <strong>{dailyCompletionPercentage}%</strong>
                <span>Daily Completion</span>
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
              {focusTasks.length} {focusTasks.length === 1 ? "task" : "tasks"}
            </span>
          </div>
          <div className={styles.focusList}>
            {loading ? (
              <p className={styles.emptyState}>Loading tasks...</p>
            ) : focusTasks.length ? (
              focusTasks.map((task) => (
                <div className={styles.focusRow} key={task.name}>
                  <span>{task.name}</span>
                  <div className={styles.focusBar}>
                    <i style={{ width: `${task.percentage}%` }} />
                  </div>
                  <strong>{task.percentage}%</strong>
                </div>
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

      <section className={styles.modulesSection} aria-labelledby="modules-title">
        <h2 id="modules-title">Modules at a Glance</h2>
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
              <article className={styles.moduleCard} key={module.name}>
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
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles.bottomGrid}>
        <article className={styles.chartCard}>
          <h2>Weekly Overview</h2>
          <div className={styles.weeklyBars}>
            {weeklyBars.map((bar) => (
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
          <div className={styles.yearlyBars}>
            {yearlyBars.map((bar) => (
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
