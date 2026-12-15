"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Apple,
  Beef,
  Check,
  Flame,
  GlassWater,
  LoaderCircle,
  Pencil,
  Plus,
  Scale,
  Salad,
  Target,
  Trash2,
  Utensils,
  X,
} from "lucide-react";

import DashboardDate from "@/components/dashboard/DashboardDate";
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import PeriodDropdown from "@/components/ui/PeriodDropdown";
import styles from "./page.module.css";

type GoalsMode = "suggested" | "custom";
type MealType = "Breakfast" | "Lunch" | "Snack" | "Dinner";

type NutritionGoals = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type NutritionProfile = {
  currentWeightKg: number | null;
  goalsMode: GoalsMode;
  goals: NutritionGoals | null;
};

type NutritionEntry = {
  _id: string;
  mealType: MealType;
  name: string;
  quantity?: number;
  quantityUnit?: "g" | "ml";
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type NutritionDashboard = {
  success: boolean;
  date: string;
  profile: NutritionProfile;
  totals: NutritionGoals;
  entries: NutritionEntry[];
};

type OverviewPeriod = "weekly" | "monthly" | "yearly";

type NutritionOverviewBar = {
  label: string;
  startDate: string;
  endDate: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  mealCount: number;
  goalCalories: number | null;
  completionPercentage: number;
};

type NutritionOverview = {
  success: boolean;
  period: OverviewPeriod;
  date: string;
  dateRange: { startDate: string; endDate: string };
  summary: {
    totalCalories: number;
    completionPercentage: number;
    averageDailyCalories: number;
    mealCount: number;
    loggedDays: number;
    totalDays: number;
  };
  goals: NutritionGoals | null;
  bars: NutritionOverviewBar[];
};

type GoalDraft = {
  currentWeightKg: string;
  goalsMode: GoalsMode;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
};

type MealDraft = {
  mealType: MealType;
  name: string;
  quantity: string;
  quantityUnit: "g" | "ml";
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
};

const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Snack", "Dinner"];
const OVERVIEW_PERIODS: ReadonlyArray<{
  value: OverviewPeriod;
  label: string;
}> = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

const getLocalDate = () => {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(now.getDate()).padStart(2, "0")}`;
};

const getSuggestedGoals = (weightKg: number): NutritionGoals => {
  const calories = Math.round(weightKg * 30);
  const proteinG = Math.round(weightKg * 1.6);
  const fatG = Math.round(weightKg * 0.8);

  return {
    calories,
    proteinG,
    fatG,
    carbsG: Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4)),
  };
};

const emptyMealDraft = (): MealDraft => ({
  mealType: "Breakfast",
  name: "",
  quantity: "",
  quantityUnit: "g",
  calories: "",
  proteinG: "",
  carbsG: "",
  fatG: "",
});

const withNutritionTotals = (
  dashboard: NutritionDashboard,
  entries: NutritionEntry[],
): NutritionDashboard => ({
  ...dashboard,
  entries,
  totals: entries.reduce(
    (totals, entry) => ({
      calories: totals.calories + entry.calories,
      proteinG: totals.proteinG + entry.proteinG,
      carbsG: totals.carbsG + entry.carbsG,
      fatG: totals.fatG + entry.fatG,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  ),
});

const formatNumber = (value: number) => value.toLocaleString("en-IN");

const clampNutritionPercentage = (percentage: number) =>
  Math.min(110, Math.max(0, percentage));

const formatDisplayDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function NutrientIntakePage() {
  const [today] = useState(getLocalDate);
  const [dashboard, setDashboard] = useState<NutritionDashboard | null>(null);
  const [overview, setOverview] = useState<NutritionOverview | null>(null);
  const [overviewPeriod, setOverviewPeriod] =
    useState<OverviewPeriod>("weekly");
  const [overviewRevision, setOverviewRevision] = useState(0);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const [modal, setModal] = useState<"goals" | "meal" | null>(null);
  const [goalDraft, setGoalDraft] = useState<GoalDraft>({
    currentWeightKg: "",
    goalsMode: "suggested",
    calories: "",
    proteinG: "",
    carbsG: "",
    fatG: "",
  });
  const [mealDraft, setMealDraft] = useState<MealDraft>(emptyMealDraft);

  const fetchDashboard = useCallback(
    async (date: string, signal?: AbortSignal) => {
      const response = await fetch(`${API_BASE_URL}/nutrition?date=${date}`, {
        credentials: "include",
        signal,
      });
      const data: NutritionDashboard & { message?: string } =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load nutrition data.");
      }

      return data;
    },
    [],
  );

  const fetchOverview = useCallback(
    async (date: string, period: OverviewPeriod, signal: AbortSignal) => {
      const query = new URLSearchParams({ date, period });
      const response = await fetch(
        `${API_BASE_URL}/nutrition/overview?${query.toString()}`,
        { credentials: "include", signal },
      );
      const data: NutritionOverview & { message?: string } =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load nutrition overview.");
      }

      return data;
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await fetchDashboard(today, controller.signal);

        if (active) setDashboard(data);
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(
            reportApiFailure(
              "Loading nutrition data failed",
              requestError,
              "Unable to load nutrition data. Please try again.",
            ),
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadDashboard();

    return () => {
      active = false;
      controller.abort();
    };
  }, [fetchDashboard, today]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadOverview = async () => {
      setOverviewLoading(true);
      setOverviewError("");

      try {
        const data = await fetchOverview(
          today,
          overviewPeriod,
          controller.signal,
        );

        if (active) setOverview(data);
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setOverviewError(
            reportApiFailure(
              "Loading nutrition overview failed",
              requestError,
              "Unable to load the nutrition overview. Please try again.",
            ),
          );
        }
      } finally {
        if (active) setOverviewLoading(false);
      }
    };

    void loadOverview();

    return () => {
      active = false;
      controller.abort();
    };
  }, [fetchOverview, overviewPeriod, overviewRevision, today]);

  const openGoalEditor = () => {
    const profile = dashboard?.profile;
    const goals = profile?.goals;

    setGoalDraft({
      currentWeightKg:
        profile?.currentWeightKg === null ||
        profile?.currentWeightKg === undefined
          ? ""
          : String(profile.currentWeightKg),
      goalsMode: profile?.goalsMode ?? "suggested",
      calories: goals ? String(goals.calories) : "",
      proteinG: goals ? String(goals.proteinG) : "",
      carbsG: goals ? String(goals.carbsG) : "",
      fatG: goals ? String(goals.fatG) : "",
    });
    setError("");
    setModal("goals");
  };

  const suggestedGoals = useMemo(() => {
    const weight = Number(goalDraft.currentWeightKg);

    return Number.isFinite(weight) && weight >= 20 && weight <= 350
      ? getSuggestedGoals(weight)
      : null;
  }, [goalDraft.currentWeightKg]);

  const goalsToDisplay =
    goalDraft.goalsMode === "suggested"
      ? suggestedGoals
      : {
          calories: Number(goalDraft.calories) || 0,
          proteinG: Number(goalDraft.proteinG) || 0,
          carbsG: Number(goalDraft.carbsG) || 0,
          fatG: Number(goalDraft.fatG) || 0,
        };

  const saveGoals = async () => {
    if (savingRef.current || !dashboard) return;

    const weight =
      goalDraft.currentWeightKg.trim() === ""
        ? null
        : Number(goalDraft.currentWeightKg);

    if (
      (weight !== null &&
        (!Number.isFinite(weight) || weight < 20 || weight > 350)) ||
      (goalDraft.goalsMode === "suggested" && weight === null)
    ) {
      setError("Enter a current weight between 20 and 350 kg.");
      return;
    }

    const goals =
      goalDraft.goalsMode === "custom"
        ? {
            calories: Number(goalDraft.calories),
            proteinG: Number(goalDraft.proteinG),
            carbsG: Number(goalDraft.carbsG),
            fatG: Number(goalDraft.fatG),
          }
        : undefined;

    if (
      goals &&
      (!Number.isSafeInteger(goals.calories) ||
        goals.calories < 1 ||
        goals.calories > 15000 ||
        !Number.isSafeInteger(goals.proteinG) ||
        goals.proteinG < 0 ||
        goals.proteinG > 1000 ||
        !Number.isSafeInteger(goals.carbsG) ||
        goals.carbsG < 0 ||
        goals.carbsG > 1000 ||
        !Number.isSafeInteger(goals.fatG) ||
        goals.fatG < 0 ||
        goals.fatG > 1000)
    ) {
      setError("Enter valid calorie and macro goals before saving.");
      return;
    }

    const previousDashboard = dashboard;
    const optimisticGoals = goals ?? suggestedGoals;
    if (!optimisticGoals) {
      setError("Enter a valid weight before saving suggested goals.");
      return;
    }

    savingRef.current = true;
    setDashboard((current) =>
      current
        ? {
            ...current,
            profile: {
              currentWeightKg: weight,
              goalsMode: goalDraft.goalsMode,
              goals: optimisticGoals,
            },
          }
        : current,
    );
    setModal(null);
    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/nutrition/profile`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentWeightKg: weight,
          goalsMode: goalDraft.goalsMode,
          effectiveFrom: today,
          ...(goals ? { goals } : {}),
        }),
      });
      const data: {
        success?: boolean;
        message?: string;
        profile?: NutritionProfile;
      } = await response.json();

      if (!response.ok || data.success !== true || !data.profile) {
        throw new Error(data.message || "Unable to save nutrition goals.");
      }

      setDashboard((current) =>
        current ? { ...current, profile: data.profile! } : current,
      );
      setOverviewRevision((revision) => revision + 1);
    } catch (requestError) {
      setDashboard(previousDashboard);
      setModal("goals");
      setError(
        reportApiFailure(
          "Saving nutrition goals failed",
          requestError,
          "Unable to save your nutrition goals. Please try again.",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const addMeal = async () => {
    if (savingRef.current || !dashboard) return;

    const quantity = Number(mealDraft.quantity);

    const values = {
      calories: Number(mealDraft.calories) || 0,
      proteinG: Number(mealDraft.proteinG) || 0,
      carbsG: Number(mealDraft.carbsG) || 0,
      fatG: Number(mealDraft.fatG) || 0,
    };

    if (!mealDraft.name.trim()) {
      setError("Enter a name for this meal.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity < 0.1 || quantity > 1000000) {
      setError("Enter a valid quantity between 0.1 and 1,000,000.");
      return;
    }

    if (
      Object.values(values).some(
        (value) => !Number.isFinite(value) || value < 0 || value > 1000000,
      ) ||
      Object.values(values).every((value) => value === 0)
    ) {
      setError("Enter valid nutrition values.");
      return;
    }

    const previousDashboard = dashboard;
    const temporaryId = `pending:${crypto.randomUUID()}`;
    const optimisticEntry: NutritionEntry = {
      _id: temporaryId,
      mealType: mealDraft.mealType,
      name: mealDraft.name.trim(),
      quantity,
      quantityUnit: mealDraft.quantityUnit,
      ...values,
    };

    savingRef.current = true;
    setDashboard((current) =>
      current
        ? withNutritionTotals(current, [...current.entries, optimisticEntry])
        : current,
    );
    setModal(null);
    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/nutrition/meals`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          mealType: mealDraft.mealType,
          name: mealDraft.name.trim(),
          quantity,
          quantityUnit: mealDraft.quantityUnit,
          localDate: today,
        }),
      });

      const data: {
        success?: boolean;
        message?: string;
        entry?: NutritionEntry;
      } = await response.json();

      if (!response.ok || data.success !== true || !data.entry) {
        throw new Error(data.message || "Unable to add meal.");
      }

      setDashboard((current) =>
        current
          ? withNutritionTotals(
              current,
              current.entries.map((entry) =>
                entry._id === temporaryId ? data.entry! : entry,
              ),
            )
          : current,
      );
      setMealDraft(emptyMealDraft());
      setOverviewRevision((revision) => revision + 1);
    } catch (requestError) {
      setDashboard(previousDashboard);
      setModal("meal");
      setError(
        reportApiFailure(
          "Adding nutrition entry failed",
          requestError,
          "Unable to add this meal. Please try again.",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const removeMeal = async (entryId: string) => {
    if (savingRef.current || !dashboard) return;
    const entry = dashboard.entries.find((meal) => meal._id === entryId);
    if (!entry) return;

    const previousDashboard = dashboard;
    savingRef.current = true;
    setDashboard((current) =>
      current
        ? withNutritionTotals(
            current,
            current.entries.filter((meal) => meal._id !== entryId),
          )
        : current,
    );
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/nutrition/meals/${entryId}`,
        { method: "DELETE", credentials: "include" },
      );
      const data: { success?: boolean; message?: string } =
        await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(data.message || "Unable to remove meal.");
      }

      setOverviewRevision((revision) => revision + 1);
    } catch (requestError) {
      setDashboard(previousDashboard);
      setError(
        reportApiFailure(
          "Removing nutrition entry failed",
          requestError,
          "Unable to remove this meal. Please try again.",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const closeModal = () => {
    if (saving) return;
    setModal(null);
    setError("");
  };

  const totals = dashboard?.totals ?? {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
  };
  const goals = dashboard?.profile.goals ?? null;
  const calorieProgress = goals
    ? clampNutritionPercentage(
        Math.round((totals.calories / goals.calories) * 100),
      )
    : 0;
  const ringCircumference = 2 * Math.PI * 94;
  const ringOffset =
    ringCircumference -
    (Math.min(calorieProgress, 100) / 100) * ringCircumference;

  const macroRows = [
    {
      label: "Protein",
      amount: totals.proteinG,
      goal: goals?.proteinG ?? 0,
      unit: "g",
      icon: Beef,
    },
    {
      label: "Carbs",
      amount: totals.carbsG,
      goal: goals?.carbsG ?? 0,
      unit: "g",
      icon: Salad,
    },
    {
      label: "Fat",
      amount: totals.fatG,
      goal: goals?.fatG ?? 0,
      unit: "g",
      icon: Flame,
    },
  ];

  const activeOverview =
    overview?.date === today && overview.period === overviewPeriod
      ? overview
      : null;
  const overviewBars = activeOverview?.bars ?? [];

  if (loading && !dashboard) {
    return (
      <main className={`${styles.loadingPage} aurePage`}>
        <LoaderCircle className={styles.loader} size={28} />
        <p>Loading your nutrition...</p>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={`${styles.header} aureHeader`}>
        <div>
          <h1>Today’s Nutrition</h1>
          <p>Track your macros, nutrients and stay in balance.</p>
        </div>

        <div className={styles.headerActions}>
          <DashboardDate date={today} />
          <div className={styles.weightBadge}>
            <Scale size={17} aria-hidden="true" />
            <span>
              {dashboard?.profile.currentWeightKg
                ? `${dashboard.profile.currentWeightKg} kg`
                : "Weight not set"}
            </span>
          </div>
        </div>
      </header>

      {error && (
        <div className={styles.errorMessage} role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}
      {saving && !modal && (
        <p role="status" aria-live="polite">
          Syncing nutrition changes...
        </p>
      )}

      <section className={styles.topGrid}>
        <article className={styles.card}>
          <div className={`${styles.cardHeading} ${styles.dailyHeading}`}>
            <h2>Daily Intake</h2>
            <button
              type="button"
              className={styles.outlineButton}
              onClick={openGoalEditor}
              disabled={saving || !dashboard}
            >
              <Pencil size={16} />
              Edit Goals
            </button>
          </div>
          <div className={styles.intakeContent}>
            <div className={styles.ring}>
              <svg viewBox="0 0 220 220" aria-hidden="true">
                <circle cx="110" cy="110" r="94" className={styles.ringTrack} />
                <circle
                  cx="110"
                  cy="110"
                  r="94"
                  className={styles.ringProgress}
                  style={{
                    strokeDasharray: ringCircumference,
                    strokeDashoffset: ringOffset,
                  }}
                />
              </svg>
              <div className={styles.ringContent}>
                <Utensils size={23} />
                <strong>{formatNumber(totals.calories)}</strong>
                <span>
                  {goals
                    ? `${formatNumber(goals.calories)} kcal`
                    : "kcal consumed"}
                </span>
              </div>
            </div>

            <div className={styles.intakeStats}>
              <div className={styles.stat}>
                <Flame size={25} />
                <div>
                  <strong>{formatNumber(totals.calories)} kcal</strong>
                  <span>Consumed</span>
                </div>
              </div>
              <div className={styles.stat}>
                <Target size={25} />
                <div>
                  <strong>
                    {goals ? `${formatNumber(goals.calories)} kcal` : "—"}
                  </strong>
                  <span>Daily Goal</span>
                </div>
              </div>
              <div className={styles.stat}>
                <Check size={25} />
                <div>
                  <strong>{goals ? `${calorieProgress}%` : "—"}</strong>
                  <span>Goal Completed</span>
                </div>
              </div>
            </div>
          </div>
        </article>

        <article className={`${styles.card} ${styles.mealsCard}`}>
          <div className={styles.cardHeading}>
            <h2>Today’s Meals</h2>
            <button
              type="button"
              className={styles.addButton}
              disabled={saving || !dashboard}
              onClick={() => {
                setMealDraft(emptyMealDraft());
                setError("");
                setModal("meal");
              }}
            >
              <Plus size={17} />
              Add Meal
            </button>
          </div>

          {dashboard?.entries.length ? (
            <div className={styles.mealList}>
              {dashboard.entries.map((entry) => {
                const Icon =
                  entry.quantityUnit === "ml" ? GlassWater : Utensils;

                return (
                  <div className={styles.mealRow} key={entry._id}>
                    <Icon size={23} aria-hidden="true" />
                    <div className={styles.mealInfo}>
                      <strong>{entry.name}</strong>
                      <span>
                        {entry.mealType}
                        {entry.quantity && entry.quantityUnit
                          ? ` · ${formatNumber(entry.quantity)} ${entry.quantityUnit}`
                          : ""}
                        {" · P "}
                        {entry.proteinG}g · C {entry.carbsG}g · F {entry.fatG}g
                      </span>
                    </div>
                    <strong className={styles.mealCalories}>
                      {formatNumber(entry.calories)} kcal
                    </strong>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => void removeMeal(entry._id)}
                      disabled={saving}
                      aria-label={`Remove ${entry.name}`}
                      title="Remove meal"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyMeals}>
              <Apple size={26} />
              <strong>No meals logged for this day.</strong>
              <span>Add a meal to start tracking your nutrition.</span>
            </div>
          )}
        </article>
      </section>

      <section className={styles.bottomGrid}>
        <article className={styles.card}>
          <div className={`${styles.cardHeading} ${styles.overviewHeading}`}>
            <h2>Nutrient Overview</h2>
            <div className={styles.overviewControls}>
              {activeOverview && (
                <span className={styles.overviewCompletion}>
                  {formatNumber(
                    activeOverview.summary.completionPercentage,
                  )}
                  % average
                </span>
              )}
              <PeriodDropdown
                ariaLabel="Nutrient overview period"
                options={OVERVIEW_PERIODS}
                value={overviewPeriod}
                onChange={setOverviewPeriod}
              />
            </div>
          </div>
          {overviewError ? (
            <p className={styles.chartError} role="alert">
              {overviewError}
            </p>
          ) : !activeOverview && overviewLoading ? (
            <p className={styles.chartHint} role="status">
              Loading nutrition overview...
            </p>
          ) : activeOverview ? (
            <>
              <div
                className={`${styles.overviewChart} ${
                  overviewPeriod === "monthly"
                    ? styles.monthlyChart
                    : overviewPeriod === "yearly"
                      ? styles.yearlyChart
                      : ""
                }`}
                aria-busy={overviewLoading}
              >
                {overviewBars.map((bar) => {
                  const completionPercentage = clampNutritionPercentage(
                    bar.completionPercentage,
                  );
                  const height = Math.max(
                    3,
                    (completionPercentage / 110) * 100,
                  );
                  const historyDateLabel =
                    bar.startDate === bar.endDate
                      ? formatDisplayDate(bar.startDate)
                      : `${formatDisplayDate(bar.startDate)} through ${formatDisplayDate(bar.endDate)}`;

                  return (
                    <Link
                      className={styles.overviewBar}
                      href={`/dashboard/nutrient-intake/history/${bar.startDate}/${bar.endDate}`}
                      key={`${bar.startDate}-${bar.endDate}`}
                      aria-label={`View nutrition history for ${historyDateLabel}: ${formatNumber(completionPercentage)}% of goal, ${formatNumber(bar.calories)} calories`}
                      title={`${historyDateLabel}: ${formatNumber(bar.calories)} kcal${
                        bar.goalCalories
                          ? `, ${completionPercentage}% of goal`
                          : ""
                      }`}
                    >
                      {overviewPeriod !== "monthly" && (
                        <strong className={styles.overviewBarValue}>
                          {formatNumber(completionPercentage)}%
                        </strong>
                      )}
                      <div className={styles.overviewBarTrack}>
                        <div
                          className={styles.overviewBarFill}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span className={styles.overviewBarLabel}>
                        {bar.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </>
          ) : (
            <p className={styles.chartHint}>
              No nutrition overview data available.
            </p>
          )}
        </article>

        <article className={`${styles.card} ${styles.macrosCard}`}>
          <div className={styles.cardHeading}>
            <h2>Macronutrients</h2>
            <span>of Daily Goal</span>
          </div>
          <div className={styles.macroList}>
            {macroRows.map((macro) => {
              const Icon = macro.icon;
              const percentage = macro.goal
                ? clampNutritionPercentage(
                    Math.round((macro.amount / macro.goal) * 100),
                  )
                : 0;

              return (
                <div className={styles.macroRow} key={macro.label}>
                  <Icon size={28} aria-hidden="true" />
                  <strong>{macro.label}</strong>
                  <div className={styles.macroProgress}>
                    <span>
                      {formatNumber(macro.amount)} {macro.unit} /{" "}
                      {macro.goal
                        ? `${formatNumber(macro.goal)} ${macro.unit}`
                        : "—"}
                    </span>
                    <div className={styles.progressTrack}>
                      <div
                        className={styles.progressFill}
                        style={{
                          width: `${Math.min(percentage, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <span className={styles.macroPercent}>
                    {macro.goal ? `${percentage}%` : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {modal && (
        <div className={styles.modalBackdrop} onClick={closeModal}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="nutrition-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            {error && (
              <p className={styles.errorMessage} role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              className={styles.modalClose}
              onClick={closeModal}
              aria-label="Close dialog"
            >
              <X size={19} />
            </button>

            {modal === "goals" ? (
              <>
                <div className={styles.modalIcon}>
                  <Target size={23} />
                </div>
                <h2 id="nutrition-modal-title">Daily Nutrition Goals</h2>
                <p>
                  Set your current weight and use suggested targets or enter
                  your own.
                </p>

                <label className={styles.fieldLabel} htmlFor="currentWeight">
                  Current weight
                </label>
                <div className={styles.inputWithUnit}>
                  <input
                    id="currentWeight"
                    type="number"
                    min="20"
                    max="350"
                    step="0.1"
                    placeholder="e.g. 70"
                    value={goalDraft.currentWeightKg}
                    onChange={(event) =>
                      setGoalDraft((draft) => ({
                        ...draft,
                        currentWeightKg: event.target.value,
                      }))
                    }
                  />
                  <span>kg</span>
                </div>

                <div className={styles.goalMode}>
                  <button
                    type="button"
                    className={
                      goalDraft.goalsMode === "suggested"
                        ? styles.modeActive
                        : ""
                    }
                    onClick={() =>
                      setGoalDraft((draft) => ({
                        ...draft,
                        goalsMode: "suggested",
                      }))
                    }
                  >
                    <Check size={15} />
                    Weight-based
                  </button>
                  <button
                    type="button"
                    className={
                      goalDraft.goalsMode === "custom" ? styles.modeActive : ""
                    }
                    onClick={() => {
                      setGoalDraft((draft) => {
                        const weight = Number(draft.currentWeightKg);
                        const suggested =
                          Number.isFinite(weight) &&
                          weight >= 20 &&
                          weight <= 350
                            ? getSuggestedGoals(weight)
                            : null;

                        if (draft.goalsMode === "custom") return draft;

                        return {
                          ...draft,
                          goalsMode: "custom",
                          calories: suggested ? String(suggested.calories) : "",
                          proteinG: suggested ? String(suggested.proteinG) : "",
                          carbsG: suggested ? String(suggested.carbsG) : "",
                          fatG: suggested ? String(suggested.fatG) : "",
                        };
                      });
                    }}
                  >
                    <Pencil size={15} />
                    Custom goals
                  </button>
                </div>

                {goalDraft.goalsMode === "suggested" ? (
                  <>
                    <div className={styles.suggestionNote}>
                      Suggested estimate: 30 kcal/kg, protein 1.6 g/kg and fat
                      0.8 g/kg. Carbs fill the remaining calories.
                    </div>
                    <div className={styles.goalPreview}>
                      <div>
                        <strong>
                          {goalsToDisplay
                            ? formatNumber(goalsToDisplay.calories)
                            : "—"}
                        </strong>
                        <span>Calories</span>
                      </div>
                      <div>
                        <strong>
                          {goalsToDisplay
                            ? `${goalsToDisplay.proteinG} g`
                            : "—"}
                        </strong>
                        <span>Protein</span>
                      </div>
                      <div>
                        <strong>
                          {goalsToDisplay ? `${goalsToDisplay.carbsG} g` : "—"}
                        </strong>
                        <span>Carbs</span>
                      </div>
                      <div>
                        <strong>
                          {goalsToDisplay ? `${goalsToDisplay.fatG} g` : "—"}
                        </strong>
                        <span>Fat</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className={styles.goalFields}>
                    {[
                      ["calories", "Calories", "kcal", 15000],
                      ["proteinG", "Protein", "g", 1000],
                      ["carbsG", "Carbs", "g", 1000],
                      ["fatG", "Fat", "g", 1000],
                    ].map(([field, label, unit, max]) => (
                      <label className={styles.goalField} key={field}>
                        <span>{label}</span>
                        <div className={styles.inputWithUnit}>
                          <input
                            type="number"
                            min={field === "calories" ? 1 : 0}
                            max={Number(max)}
                            step="1"
                            value={goalDraft[field as keyof GoalDraft]}
                            onChange={(event) =>
                              setGoalDraft((draft) => ({
                                ...draft,
                                [field]: event.target.value,
                              }))
                            }
                          />
                          <span>{unit}</span>
                        </div>
                      </label>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  className={styles.modalSubmit}
                  disabled={
                    saving ||
                    (goalDraft.goalsMode === "suggested" && !suggestedGoals)
                  }
                  onClick={() => void saveGoals()}
                >
                  {saving ? "Saving..." : "Save Goals"}
                </button>
              </>
            ) : (
              <>
                <div className={styles.modalIcon}>
                  <Apple size={23} />
                </div>
                <h2 id="nutrition-modal-title">Add a Meal</h2>
                <p>Add nutrition details for {formatDisplayDate(today)}.</p>

                <div className={styles.mealFormTop}>
                  <label>
                    <span>Item name</span>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="e.g. Oats"
                      value={mealDraft.name}
                      onChange={(event) =>
                        setMealDraft((draft) => ({
                          ...draft,
                          name: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className={styles.quantityField}>
                    <span className={styles.fieldLabel}>Quantity</span>
                    <div className={styles.inputWithUnit}>
                      <input
                        type="number"
                        min="0.1"
                        max="10000"
                        step="0.1"
                        aria-label="Quantity"
                        value={mealDraft.quantity}
                        onChange={(event) =>
                          setMealDraft((draft) => ({
                            ...draft,
                            quantity: event.target.value,
                          }))
                        }
                      />
                      <div
                        className={styles.quantityUnitSwitch}
                        role="group"
                        aria-label="Quantity unit"
                      >
                        {(["g", "ml"] as const).map((unit) => (
                          <button
                            type="button"
                            className={
                              mealDraft.quantityUnit === unit
                                ? styles.quantityUnitActive
                                : ""
                            }
                            aria-pressed={mealDraft.quantityUnit === unit}
                            key={unit}
                            onClick={() =>
                              setMealDraft((draft) => ({
                                ...draft,
                                quantityUnit: unit,
                              }))
                            }
                          >
                            {unit}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <label>
                    <span>Meal</span>
                    <select
                      className="appDropdown"
                      value={mealDraft.mealType}
                      onChange={(event) =>
                        setMealDraft((draft) => ({
                          ...draft,
                          mealType: event.target.value as MealType,
                        }))
                      }
                    >
                      {MEAL_TYPES.map((mealType) => (
                        <option key={mealType} value={mealType}>
                          {mealType}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className={styles.mealFormGrid}>
                  {[
                    ["calories", "Calories", "kcal"],
                    ["proteinG", "Protein", "g"],
                    ["carbsG", "Carbs", "g"],
                    ["fatG", "Fat", "g"],
                  ].map(([field, label, unit]) => (
                    <label className={styles.goalField} key={field}>
                      <span>{label}</span>
                      <div className={styles.inputWithUnit}>
                        <input
                          type="number"
                          min="0"
                          max={1000000}
                          step="any"
                          value={mealDraft[field as keyof MealDraft]}
                          onChange={(event) =>
                            setMealDraft((draft) => ({
                              ...draft,
                              [field]: event.target.value,
                            }))
                          }
                        />
                        <span>{unit}</span>
                      </div>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  className={styles.modalSubmit}
                  disabled={saving || !mealDraft.name.trim()}
                  onClick={() => void addMeal()}
                >
                  {saving ? "Saving..." : "Add Meal"}
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
