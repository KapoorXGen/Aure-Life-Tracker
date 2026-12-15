"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  Check,
  Dumbbell,
  Layers,
  Pencil,
  Plus,
} from "lucide-react";

import DashboardDate from "@/components/dashboard/DashboardDate";
import ProgressCircle from "@/components/ui/ProgressCircle";
import PeriodDropdown from "@/components/ui/PeriodDropdown";
import type { WorkoutExercise, WorkoutPlan } from "@/components/workout/types";
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import styles from "./page.module.css";

type DayStatus = "scheduled" | "completed" | "not_completed" | "rest_day";
type Period = "weekly" | "monthly";

interface WorkoutDay {
  date: string;
  isScheduled?: boolean;
  status: DayStatus;
  completedExerciseIds?: string[];
}

interface DashboardResponse {
  success: boolean;
  message?: string;
  date: string;
  plan: WorkoutPlan | null;
  today: WorkoutDay | null;
  week: WorkoutDay[];
  upcoming: WorkoutDay[];
  history: WorkoutPlan[];
}

interface OverviewResponse {
  success: boolean;
  message?: string;
  period: Period;
  summary: {
    completed: number;
    totalScheduled: number;
    completedExercises: number;
    totalExercises: number;
    completionPercentage: number;
  };
  bars: {
    date: string;
    label: string;
    isScheduled: boolean;
    completed: boolean;
    completedExercises: number;
    totalExercises: number;
    completionPercentage: number;
  }[];
}

const overviewPeriods = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
] as const;

const localDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const formatExercise = (exercise: WorkoutExercise) =>
  exercise.type === "timed"
    ? `${exercise.durationSeconds} sec × ${exercise.sets ?? 1} sets`
    : `${exercise.sets} sets × ${exercise.reps} reps${exercise.weight === undefined ? "" : ` · ${exercise.weight} kg`}`;

const WorkoutPage = () => {
  const today = useMemo(() => localDate(), []);
  const timezoneOffset = new Date().getTimezoneOffset();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [weekSummary, setWeekSummary] = useState<
    OverviewResponse["summary"] | null
  >(null);
  const [period, setPeriod] = useState<Period>("weekly");
  const [isLoading, setIsLoading] = useState(true);
  const [isOverviewLoading, setIsOverviewLoading] = useState(true);
  const [savingExerciseIds, setSavingExerciseIds] = useState<Set<string>>(
    new Set(),
  );
  const savingCompletionRef = useRef(false);
  const [overviewRevision, setOverviewRevision] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  const fetchDashboard = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(
      `${API_BASE_URL}/workouts?date=${today}&timezoneOffset=${timezoneOffset}`,
      { credentials: "include", signal },
    );
    const data: DashboardResponse = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load workouts.");
    }
    return data;
  }, [today, timezoneOffset]);

  const fetchOverview = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(
      `${API_BASE_URL}/workouts/overview?period=${period}&date=${today}&timezoneOffset=${timezoneOffset}`,
      { credentials: "include", signal },
    );
    const data: OverviewResponse = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load workout overview.");
    }
    if (period === "weekly") {
      return { overview: data, weekSummary: data.summary };
    }

    const weeklyResponse = await fetch(
      `${API_BASE_URL}/workouts/overview?period=weekly&date=${today}&timezoneOffset=${timezoneOffset}`,
      { credentials: "include", signal },
    );
    const weeklyData: OverviewResponse = await weeklyResponse.json();
    if (!weeklyResponse.ok || !weeklyData.success) {
      throw new Error(
        weeklyData.message || "Unable to load this week's workout summary.",
      );
    }
    return { overview: data, weekSummary: weeklyData.summary };
  }, [period, today, timezoneOffset]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const loadDashboard = async () => {
      setIsLoading(true);
      try {
        setErrorMessage("");
        const data = await fetchDashboard(controller.signal);
        if (isActive) setDashboard(data);
      } catch (error) {
        if (isActive && !controller.signal.aborted) {
          setErrorMessage(
            reportApiFailure(
              "Loading workout plan failed",
              error,
              "Unable to load your workout plan. Please try again.",
            ),
          );
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    void loadDashboard();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [fetchDashboard]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const loadOverview = async () => {
      setIsOverviewLoading(true);
      try {
        const data = await fetchOverview(controller.signal);
        if (isActive && !controller.signal.aborted) {
          setOverview(data.overview);
          setWeekSummary(data.weekSummary);
        }
      } catch (error) {
        if (isActive) {
          setErrorMessage(
            reportApiFailure(
              "Loading workout overview failed",
              error,
              "Unable to load workout progress. Please try again.",
            ),
          );
        }
      } finally {
        if (isActive) setIsOverviewLoading(false);
      }
    };

    void loadOverview();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [fetchOverview, overviewRevision]);

  const toggleExerciseCompletion = async (
    exerciseKey: string,
    completed: boolean,
  ) => {
    if (savingCompletionRef.current || !dashboard?.today) return;

    savingCompletionRef.current = true;
    const previousDay = dashboard.today;
    const completedExerciseIds = new Set(
      previousDay.completedExerciseIds ?? [],
    );
    if (completed) completedExerciseIds.add(exerciseKey);
    else completedExerciseIds.delete(exerciseKey);

    const exercises = dashboard.plan?.exercises ?? [];
    const optimisticDay: WorkoutDay = {
      ...previousDay,
      completedExerciseIds: [...completedExerciseIds],
      status:
        exercises.length > 0 &&
        exercises.every((exercise) =>
          completedExerciseIds.has(exercise.exerciseKey),
        )
          ? "completed"
          : "scheduled",
    };

    setDashboard((current) =>
      current ? { ...current, today: optimisticDay } : current,
    );

    try {
      setSavingExerciseIds((previous) => new Set(previous).add(exerciseKey));
      setErrorMessage("");
      const response = await fetch(`${API_BASE_URL}/workouts/completion`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          date: today,
          timezoneOffset,
          exerciseKey,
          completed,
        }),
      });
      const data: {
        success: boolean;
        message?: string;
        day?: WorkoutDay;
      } = await response.json();
      if (!response.ok || !data.success || !data.day) {
        throw new Error(data.message || "Unable to update workout.");
      }
      setDashboard((current) =>
        current ? { ...current, today: data.day! } : current,
      );
      setOverviewRevision((revision) => revision + 1);
    } catch (error) {
      setDashboard((current) =>
        current ? { ...current, today: previousDay } : current,
      );
      setErrorMessage(
        reportApiFailure(
          "Updating workout completion failed",
          error,
          "Unable to update this exercise. Please try again.",
        ),
      );
    } finally {
      savingCompletionRef.current = false;
      setSavingExerciseIds((previous) => {
        const next = new Set(previous);
        next.delete(exerciseKey);
        return next;
      });
    }
  };

  const plan = dashboard?.plan ?? null;
  const activeOverview =
    overview?.period === period ? overview : null;
  const exercises = plan?.exercises ?? [];
  const completedExerciseIds = new Set(
    dashboard?.today?.completedExerciseIds ?? [],
  );
  const completedExercises = exercises.filter((exercise) =>
    completedExerciseIds.has(exercise.exerciseKey),
  ).length;
  const totalSets = exercises.reduce(
    (total, exercise) => total + (exercise.sets ?? 0),
    0,
  );
  const totalReps = exercises.reduce(
    (total, exercise) =>
      total +
      (exercise.type === "reps"
        ? (exercise.sets ?? 0) * (exercise.reps ?? 0)
        : 0),
    0,
  );
  const thisWeekPercent = weekSummary?.completionPercentage ?? 0;

  return (
    <>
      <DashboardDate date={today} />
      <main
        className={`${styles.workoutPage} aurePage`}
        data-workout-page
      >
        <header className={styles.pageHeader}>
          <div className={styles.pageIntro}>
            <h1>Today&apos;s Workout</h1>
            <p>Track your training, stay consistent and get stronger.</p>
          </div>
          <article className={`${styles.card} ${styles.historyCard}`}>
            <Link
              className={styles.historyCardLink}
              href="/dashboard/workout/plans"
              aria-label="View workout plan history"
            >
              <span className={styles.visuallyHidden}>
                View saved workout plans
              </span>
            </Link>
            <div className={styles.historyCardContent}>
              <div className={styles.cardHeading}>
                <h2>Workout Plan History</h2>
              </div>
              {isLoading ? (
                <p className={styles.historyEmpty}>Loading plan history...</p>
              ) : dashboard?.history.length ? (
                <p className={styles.historySummary}>
                  {dashboard.history.length} saved{" "}
                  {dashboard.history.length === 1 ? "plan" : "plans"} · View all
                </p>
              ) : (
                <p className={styles.historySummary}>
                  Your plans and their saved versions will appear here.
                </p>
              )}
            </div>
          </article>
        </header>

        {errorMessage && (
          <p role="alert" className={styles.errorMessage}>
            {errorMessage}
          </p>
        )}

        {isLoading ? (
          <div className={styles.emptyPanel}>Loading your workout plan...</div>
        ) : (
          <>
            <section className={styles.topGrid}>
            <article className={`${styles.card} ${styles.progressCard}`}>
              <h2>Today&apos;s Progress</h2>
              <div className={styles.progressContent}>
                <div className={styles.progressRingWrap}>
                  <ProgressCircle
                    completed={completedExercises}
                    total={exercises.length}
                  />
                  <span className={styles.progressCaption}>
                    Exercises completed
                  </span>
                </div>
                <div className={styles.metricList}>
                  <div className={styles.metric}>
                    <Dumbbell aria-hidden="true" />
                    <div>
                      <strong>{totalSets}</strong>
                      <span>Total sets</span>
                    </div>
                  </div>
                  <div className={styles.metric}>
                    <Layers aria-hidden="true" />
                    <div>
                      <strong>{totalReps}</strong>
                      <span title="Timed exercises are counted by duration, not reps.">
                        Rep-based reps
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </article>

            <article className={`${styles.card} ${styles.todayCard}`}>
              <div className={styles.cardHeading}>
                <div>
                  <h2>Today&apos;s Plan</h2>
                  {plan && (
                    <p className={styles.planSubtitle}>
                      {plan.name} · {completedExercises}/{exercises.length} done
                    </p>
                  )}
                </div>
                {plan && (
                  <Link
                    className={styles.secondaryButton}
                    href={`/dashboard/workout/plans/${plan._id}/edit`}
                  >
                    <Pencil aria-hidden="true" />
                    Edit
                  </Link>
                )}
              </div>

              {!plan ? (
                <div className={styles.cardEmpty}>
                  <p>No active workout plan yet.</p>
                  <Link
                    className={styles.primaryButton}
                    href="/dashboard/workout/plans/new"
                  >
                    <Plus aria-hidden="true" />
                    Create a plan
                  </Link>
                </div>
              ) : dashboard?.today?.status === "rest_day" ? (
                <div className={styles.restDay}>
                  <BedDouble aria-hidden="true" />
                  <div>
                    <strong>Rest day</strong>
                    <p>Your plan will resume on the next training day.</p>
                  </div>
                </div>
              ) : (
                <div className={styles.exerciseList}>
                  {exercises.map((exercise) => {
                    const checked = completedExerciseIds.has(
                      exercise.exerciseKey,
                    );
                    return (
                      <label
                        key={exercise.exerciseKey}
                        className={`${styles.exerciseRow} ${checked ? styles.exerciseCompleted : ""}`}
                        aria-busy={savingExerciseIds.has(exercise.exerciseKey)}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={savingExerciseIds.size > 0}
                          onChange={(event) =>
                            void toggleExerciseCompletion(
                              exercise.exerciseKey,
                              event.target.checked,
                            )
                          }
                        />
                        <span className={styles.checkmark}>
                          {checked && <Check aria-hidden="true" />}
                        </span>
                        <span className={styles.exerciseName}>
                          {exercise.name}
                        </span>
                        <span className={styles.exerciseConfig}>
                          {formatExercise(exercise)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </article>
            </section>

            <section className={styles.bottomGrid}>
            <article className={`${styles.card} ${styles.overviewCard}`}>
              <div className={styles.cardHeading}>
                <h2>Workout Overview</h2>
                <PeriodDropdown
                  ariaLabel="Workout overview period"
                  options={overviewPeriods}
                  value={period}
                  onChange={setPeriod}
                />
              </div>
              <div
                className={styles.chart}
                aria-label={`${period} workout completion`}
                aria-busy={isOverviewLoading}
              >
                {isOverviewLoading && !activeOverview ? (
                  <p className={styles.chartEmpty} role="status">
                    Loading workout overview...
                  </p>
                ) : activeOverview?.bars.length ? (
                  activeOverview.bars.map((bar) => (
                  <div className={styles.chartDay} key={bar.date}>
                    <strong
                      className={
                        period === "monthly"
                          ? styles.chartPercentageHidden
                          : undefined
                      }
                      aria-hidden={period === "monthly"}
                    >
                      {bar.isScheduled
                        ? `${bar.completionPercentage}%`
                        : "—"}
                    </strong>
                    <div className={styles.barTrack}>
                      <span
                        className={`${styles.barValue} ${bar.completionPercentage > 0 ? styles.barCompleted : ""} ${bar.isScheduled && bar.completionPercentage === 0 ? styles.barMissed : ""}`}
                        style={{
                          height: `${bar.completionPercentage}%`,
                        }}
                      />
                    </div>
                    <span>{bar.label}</span>
                  </div>
                  ))
                ) : !activeOverview?.bars.length ? (
                  <p className={styles.chartEmpty}>
                    Your scheduled workout days will appear here.
                  </p>
                ) : null}
              </div>
            </article>

            <article className={`${styles.card} ${styles.weekCard}`}>
              <h2>This Week</h2>
              <strong className={styles.weekPercentage}>
                {thisWeekPercent}%
              </strong>
              <p>Exercise completion this week</p>
              <div
                className={styles.weekProgressTrack}
                role="progressbar"
                aria-label="This week workout completion"
                aria-valuenow={thisWeekPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${thisWeekPercent}%` }} />
              </div>
              <span className={styles.weekSummary}>
                {weekSummary?.completed ?? 0} out of{" "}
                {weekSummary?.totalScheduled ?? 0} scheduled workouts
                completed.
              </span>
            </article>
            </section>

          </>
        )}
      </main>
    </>
  );
};

export default WorkoutPage;
