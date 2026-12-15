"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  GlassWater,
  Target,
  ChartNoAxesColumnIncreasing,
  CalendarDays,
  X,
  Pencil,
  Trash2,
  LoaderCircle,
} from "lucide-react";

import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import DashboardDate from "@/components/dashboard/DashboardDate";
import PeriodDropdown from "@/components/ui/PeriodDropdown";
import styles from "./page.module.css";

type WaterLog = {
  _id: string;
  amountMl: number;
  localDate: string;
  loggedAt: string;
};

type DashboardData = {
  success: boolean;
  date: string;
  goal: { targetMl: number; effectiveFrom: string };
  totalMl: number;
  remainingMl: number;
  percentage: number;
  completed: boolean;
  glasses: number;
  logs: WaterLog[];
};

type OverviewBar = {
  label: string;
  startDate: string;
  endDate: string;
  totalIntakeMl: number;
  totalTargetMl: number;
  completionPercentage: number;
  completedDays: number;
};

type OverviewData = {
  success: boolean;
  period: "weekly" | "monthly" | "yearly";
  summary: {
    totalIntakeMl: number;
    totalTargetMl: number;
    averageDailyIntakeMl: number;
    completionPercentage: number;
    completedDays: number;
    totalDays: number;
    dailyGoalSuccessRate: number;
  };
  bars: OverviewBar[];
};

type Period = "weekly" | "monthly" | "yearly";
type ModalType = "custom" | "goal" | "edit" | null;

const PERIOD_OPTIONS: ReadonlyArray<{ value: Period; label: string }> = [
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

const formatLitres = (ml: number) => `${(ml / 1000).toFixed(2)} L`;

const clampPercentage = (percentage: number) =>
  Math.min(100, Math.max(0, percentage));

const formatTime = (date: string) =>
  new Date(date).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

const withWaterMetrics = (
  dashboard: DashboardData,
  logs: WaterLog[],
  totalMl: number,
  targetMl = dashboard.goal.targetMl,
): DashboardData => ({
  ...dashboard,
  goal: { ...dashboard.goal, targetMl },
  totalMl,
  remainingMl: Math.max(targetMl - totalMl, 0),
  percentage: clampPercentage(Math.round((totalMl / targetMl) * 100)),
  completed: totalMl >= targetMl,
  glasses: Math.floor(totalMl / 250),
  logs,
});

export default function WaterIntakePage() {
  const [today] = useState(getLocalDate);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [period, setPeriod] = useState<Period>("weekly");

  const [loading, setLoading] = useState(true);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewRevision, setOverviewRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);

  const [modal, setModal] = useState<ModalType>(null);
  const [customAmount, setCustomAmount] = useState("100");
  const [newGoal, setNewGoal] = useState("2500");

  const [editingLog, setEditingLog] = useState<WaterLog | null>(null);
  const [editAmount, setEditAmount] = useState("");

  const fetchDashboard = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(`${API_BASE_URL}/water?date=${today}`, {
      credentials: "include",
      signal,
    });

    const data: DashboardData & { message?: string } = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load water intake.");
    }

    return data;
  }, [today]);

  const fetchOverview = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(
      `${API_BASE_URL}/water/overview?period=${period}&date=${today}`,
      { credentials: "include", signal },
    );

    const data: OverviewData & { message?: string } = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load overview.");
    }

    return data;
  }, [period, today]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadDashboard = async () => {
      try {
        const dashboardData = await fetchDashboard(controller.signal);
        if (!active) return;
        setDashboard(dashboardData);
        setNewGoal(String(dashboardData.goal.targetMl));
      } catch (err) {
        if (active && !controller.signal.aborted) {
          setError(
            reportApiFailure(
              "Loading water intake failed",
              err,
              "Unable to load your water intake. Please try again.",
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
  }, [fetchDashboard]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadOverview = async () => {
      setOverviewLoading(true);
      try {
        const overviewData = await fetchOverview(controller.signal);
        if (active) setOverview(overviewData);
      } catch (err) {
        if (active && !controller.signal.aborted) {
          setError(
            reportApiFailure(
              "Loading water overview failed",
              err,
              "Unable to load your water overview. Please try again.",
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
  }, [fetchOverview, overviewRevision]);

  const logWater = async (amountMl: number) => {
    if (
      savingRef.current ||
      !Number.isSafeInteger(amountMl) ||
      amountMl < 1 ||
      !dashboard
    ) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");
    const previousDashboard = dashboard;
    const temporaryId = `pending:${crypto.randomUUID()}`;
    const loggedAt = new Date().toISOString();
    const optimisticLog: WaterLog = {
      _id: temporaryId,
      amountMl,
      localDate: today,
      loggedAt,
    };
    setDashboard((current) =>
      current
        ? withWaterMetrics(
            current,
            [...current.logs, optimisticLog],
            current.totalMl + amountMl,
          )
        : current,
    );

    try {
      const response = await fetch(`${API_BASE_URL}/water/logs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMl,
          localDate: today,
          loggedAt,
        }),
      });

      const data: {
        success?: boolean;
        message?: string;
        log?: WaterLog;
        totalMl?: number;
      } = await response.json();

      if (
        !response.ok ||
        data.success !== true ||
        !data.log ||
        !Number.isFinite(data.totalMl)
      ) {
        throw new Error(data.message || "Unable to log water.");
      }

      setDashboard((current) =>
        current
          ? withWaterMetrics(
              current,
              current.logs.map((log) =>
                log._id === temporaryId ? data.log! : log,
              ),
              data.totalMl!,
            )
          : current,
      );
      setOverviewRevision((revision) => revision + 1);
      setModal(null);
      setCustomAmount("100");
    } catch (err) {
      setDashboard(previousDashboard);
      setError(
        reportApiFailure(
          "Logging water failed",
          err,
          "Unable to log water right now. Please try again.",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const updateGoal = async () => {
    const targetMl = Number(newGoal);

    if (!Number.isSafeInteger(targetMl) || targetMl < 250 || targetMl > 10000) {
      setError("Daily goal must be between 250 ml and 10,000 ml.");
      return;
    }

    if (savingRef.current || !dashboard) return;

    savingRef.current = true;
    const previousDashboard = dashboard;
    setDashboard((current) =>
      current
        ? withWaterMetrics(
            current,
            current.logs,
            current.totalMl,
            targetMl,
          )
        : current,
    );
    setModal(null);
    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/water/goal`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetMl,
          effectiveFrom: today,
        }),
      });

      const data: { success?: boolean; message?: string } =
        await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(data.message || "Unable to update goal.");
      }

      setOverviewRevision((revision) => revision + 1);
    } catch (err) {
      setDashboard(previousDashboard);
      setModal("goal");
      setError(
        reportApiFailure(
          "Updating water goal failed",
          err,
          "Unable to update your water goal. Please try again.",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const saveEditedLog = async () => {
    if (!editingLog) return;

    const amount = Number(editAmount);

    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10000) {
      setError("Enter a valid amount between 1 and 10,000 ml.");
      return;
    }

    if (savingRef.current || !dashboard) return;

    savingRef.current = true;
    const previousDashboard = dashboard;
    setDashboard((current) => {
      if (!current) return current;
      const logs = current.logs.map((log) =>
        log._id === editingLog._id ? { ...log, amountMl: amount } : log,
      );
      return withWaterMetrics(
        current,
        logs,
        current.totalMl - editingLog.amountMl + amount,
      );
    });
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/water/logs/${editingLog._id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amountMl: amount,
            currentDate: today,
          }),
        },
      );

      const data: {
        success?: boolean;
        message?: string;
        log?: WaterLog;
        totalMl?: number;
      } = await response.json();

      if (
        !response.ok ||
        data.success !== true ||
        !data.log ||
        !Number.isFinite(data.totalMl)
      ) {
        throw new Error(data.message || "Unable to update entry.");
      }

      setDashboard((current) =>
        current
          ? withWaterMetrics(
              current,
              current.logs.map((log) =>
                log._id === editingLog._id ? data.log! : log,
              ),
              data.totalMl!,
            )
          : current,
      );
      setOverviewRevision((revision) => revision + 1);
      setModal(null);
      setEditingLog(null);
    } catch (err) {
      setDashboard(previousDashboard);
      setError(
        reportApiFailure(
          "Updating water entry failed",
          err,
          "Unable to update this entry. Please try again.",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const deleteLog = async (logId: string) => {
    if (savingRef.current || !dashboard) return;

    savingRef.current = true;
    const previousDashboard = dashboard;
    const deletedLog = dashboard.logs.find((log) => log._id === logId);
    if (!deletedLog) {
      savingRef.current = false;
      return;
    }
    setDashboard((current) => {
      if (!current) return current;
      const logs = current.logs.filter((log) => log._id !== logId);
      return withWaterMetrics(current, logs, current.totalMl - deletedLog.amountMl);
    });
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/water/logs/${logId}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            currentDate: today,
          }),
        },
      );

      const data: {
        success?: boolean;
        message?: string;
        totalMl?: number;
      } = await response.json();

      if (
        !response.ok ||
        data.success !== true ||
        !Number.isFinite(data.totalMl)
      ) {
        throw new Error(data.message || "Unable to delete entry.");
      }

      setDashboard((current) =>
        current
          ? withWaterMetrics(
              current,
              current.logs,
              data.totalMl!,
            )
          : current,
      );
      setOverviewRevision((revision) => revision + 1);
    } catch (err) {
      setDashboard(previousDashboard);
      setError(
        reportApiFailure(
          "Deleting water entry failed",
          err,
          "Unable to delete this entry. Please try again.",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const progress = Math.min(dashboard?.percentage ?? 0, 100);
  const circumference = 2 * Math.PI * 145;
  const ringOffset = circumference - (progress / 100) * circumference;

  const activeOverview =
    overview?.period === period ? overview : null;
  const bars = useMemo(
    () => activeOverview?.bars ?? [],
    [activeOverview],
  );

  const chartMax = 100;

  const periodTitle = {
    weekly: "This Week Completion",
    monthly: "This Month Completion",
    yearly: "This Year Completion",
  }[period];

  const closeModal = () => {
    if (saving) return;

    setModal(null);
    setEditingLog(null);
    setError("");
  };

  if (loading && !dashboard) {
    return (
      <main className={styles.loadingPage}>
        <LoaderCircle className={styles.loader} size={28} />
        <p>Loading your water intake...</p>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.pageHeading}>
          <h1>Today’s Intake</h1>
          <p>Track your water and reach your daily goal.</p>
        </div>
        <DashboardDate date={today} />
      </header>

      {error && (
        <div className={styles.errorMessage} role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <section className={styles.topSection}>
        <article className={styles.progressCard}>
          <h2 className={styles.progressHeading}>Daily Intake</h2>
          <div className={styles.progressArea}>
            <div className={styles.ring}>
              <svg viewBox="0 0 320 320" className={styles.progressSvg}>
                <circle cx="160" cy="160" r="145" className={styles.ringTrack} />

                <circle
                  cx="160"
                  cy="160"
                  r="145"
                  className={styles.ringProgress}
                  style={{
                    strokeDasharray: circumference,
                    strokeDashoffset: ringOffset,
                  }}
                />
              </svg>

              <div className={styles.ringContent}>
                <strong>{formatLitres(dashboard?.totalMl ?? 0)}</strong>
                <span>of {formatLitres(dashboard?.goal.targetMl ?? 2500)}</span>
                <button
                  type="button"
                  className={styles.goalEditButton}
                  disabled={saving || !dashboard}
                  onClick={() => {
                    setNewGoal(String(dashboard?.goal.targetMl ?? 2500));
                    setError("");
                    setModal("goal");
                  }}
                >
                  <Pencil size={13} />
                  Edit Goal
                </button>
              </div>
            </div>

            <div className={styles.stats}>
              <div className={styles.statItem}>
                <GlassWater size={29} />
                <div>
                  <strong>{dashboard?.glasses ?? 0}</strong>
                  <span>Glasses (250 ml)</span>
                </div>
              </div>

              <div className={styles.statItem}>
                <Target size={29} />
                <div>
                  <strong>
                    {formatLitres(dashboard?.goal.targetMl ?? 2500)}
                  </strong>
                  <span>Daily Goal</span>
                </div>
              </div>

              <div className={styles.statItem}>
                <ChartNoAxesColumnIncreasing size={29} />
                <div>
                  <strong>{clampPercentage(dashboard?.percentage ?? 0)}%</strong>
                  <span>Goal Completed</span>
                </div>
              </div>
            </div>
          </div>
        </article>

        <section className={styles.historyCard}>
          <div className={styles.historyHeader}>
            <h2>Today’s History</h2>
            <span>{dashboard?.logs.length ?? 0} entries</span>
          </div>

          {dashboard?.logs.length ? (
            <div className={styles.historyList}>
              {dashboard.logs.map((log) => (
                <div className={styles.historyItem} key={log._id}>
                  <span className={styles.historyDot} />

                  <div className={styles.historyInfo}>
                    <strong>{formatTime(log.loggedAt)}</strong>
                    <span className={styles.amountPill}>
                      {log.amountMl.toLocaleString("en-IN")} ml
                    </span>
                  </div>

                  <div className={styles.historyActions}>
                    <button
                      type="button"
                      className={styles.editButton}
                      title="Edit entry"
                      aria-label="Edit water entry"
                      onClick={() => {
                        setEditingLog(log);
                        setEditAmount(String(log.amountMl));
                        setError("");
                        setModal("edit");
                      }}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      className={styles.deleteButton}
                      title="Delete entry"
                      aria-label="Delete water entry"
                      onClick={() => deleteLog(log._id)}
                      disabled={saving || !dashboard}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.emptyHistory}>
              <GlassWater size={30} />
              <p>No water logged yet today.</p>
              <span>Your entries will appear here.</span>
            </div>
          )}
        </section>
      </section>

      <section className={styles.logSection}>
        <h2>Log Water</h2>

        <div className={styles.logButtons}>
          <button
            type="button"
            className={styles.logButton}
            onClick={() => logWater(250)}
            disabled={saving || !dashboard}
          >
            <GlassWater size={20} /> 250 ml
          </button>

          <button
            type="button"
            className={styles.logButton}
            onClick={() => logWater(500)}
            disabled={saving || !dashboard}
          >
            <GlassWater size={20} /> 500 ml
          </button>

          <button
            type="button"
            className={styles.logButton}
            onClick={() => logWater(750)}
            disabled={saving || !dashboard}
          >
            <GlassWater size={20} /> 750 ml
          </button>

          <button
            type="button"
            className={styles.logButton}
            onClick={() => setModal("custom")}
            disabled={saving}
          >
            <CalendarDays size={19} /> Custom
          </button>
        </div>
      </section>

      <section className={styles.overviewSection}>
        <div className={styles.overviewCard} aria-busy={overviewLoading}>
          <div className={styles.overviewHeader}>
            <h2>Overview</h2>

            <PeriodDropdown
              ariaLabel="Overview period"
              options={PERIOD_OPTIONS}
              value={period}
              onChange={setPeriod}
            />
          </div>

          {overviewLoading && !activeOverview ? (
            <div className={styles.emptyChart} role="status">
              Loading overview...
            </div>
          ) : bars.length ? (
            <div
              className={`${styles.chart} ${
                period === "monthly"
                  ? styles.monthlyChart
                  : period === "yearly"
                    ? styles.yearlyChart
                    : ""
              }`}
            >
              {bars.map((bar, index) => {
                const completionPercentage = clampPercentage(
                  bar.completionPercentage,
                );
                const height = Math.max(
                  3,
                  (completionPercentage / chartMax) * 100,
                );
                const dateLabel = new Date(
                  `${bar.startDate}T00:00:00.000Z`,
                ).toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                });
                const historyDateLabel =
                  bar.startDate === bar.endDate
                    ? dateLabel
                    : `${dateLabel} through ${new Date(
                        `${bar.endDate}T00:00:00.000Z`,
                      ).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                        timeZone: "UTC",
                      })}`;
                const barContent = (
                  <>
                    {period !== "monthly" && (
                      <strong className={styles.barPercentage}>
                        {completionPercentage}%
                      </strong>
                    )}

                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{ height: `${height}%` }}
                        title={`${bar.label}: ${completionPercentage}%`}
                      />
                    </div>

                    <span className={styles.barLabel}>
                      {period === "monthly"
                        ? new Date(`${bar.startDate}T00:00:00`).getDate()
                        : bar.label}
                    </span>
                  </>
                );
                const historyHref = `/dashboard/water-intake/history/${bar.startDate}/${bar.endDate}${
                  period === "monthly" ? "?view=summary" : ""
                }`;

                return (
                  <Link
                    className={`${styles.barColumn} ${styles.barColumnLink}`}
                    href={historyHref}
                    key={`${bar.startDate}-${index}`}
                    aria-label={`View water intake record for ${historyDateLabel}`}
                    title={`View water intake record for ${historyDateLabel}`}
                  >
                    {barContent}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyChart}>No overview data available.</div>
          )}

          {period === "monthly" && (
            <p className={styles.chartHint}>
              Daily intake achievement across the selected month.
            </p>
          )}
        </div>

        <aside className={styles.completionCard}>
          <span className={styles.completionValue}>
            {clampPercentage(
              activeOverview?.summary.completionPercentage ?? 0,
            )}
            %
          </span>

          <div className={styles.completionDivider} />

          <h3>{periodTitle}</h3>
          <p>Daily goal achievement</p>
        </aside>
      </section>

      {modal && (
        <div className={styles.modalBackdrop} onClick={closeModal}>
          <section
            className={styles.modal}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={styles.modalClose}
              onClick={closeModal}
              aria-label="Close"
            >
              <X size={20} />
            </button>

            {error && (
              <p className={styles.errorMessage} role="alert">
                {error}
              </p>
            )}

            {modal === "custom" && (
              <>
                <div className={styles.modalIcon}>
                  <GlassWater size={26} />
                </div>

                <h2>Custom Water Intake</h2>
                <p>Enter the amount of water you just drank.</p>

                <label htmlFor="customAmount">Amount in millilitres</label>

                <div className={styles.inputWithUnit}>
                  <input
                    id="customAmount"
                    type="number"
                    min="1"
                    max="10000"
                    value={customAmount}
                    onChange={(event) => setCustomAmount(event.target.value)}
                  />
                  <span>ml</span>
                </div>

                <button
                  type="button"
                  className={styles.modalSubmit}
                  disabled={
                    saving ||
                    !Number.isSafeInteger(Number(customAmount)) ||
                    Number(customAmount) < 1 ||
                    Number(customAmount) > 10000
                  }
                  onClick={() => logWater(Number(customAmount))}
                >
                  {saving ? "Saving..." : "Log Water"}
                </button>
              </>
            )}

            {modal === "goal" && (
              <>
                <div className={styles.modalIcon}>
                  <Target size={26} />
                </div>

                <h2>Change Daily Goal</h2>

                <p>
                  Your new goal applies from today. Previous days keep their
                  original targets.
                </p>

                <label htmlFor="newGoal">Daily target in millilitres</label>

                <div className={styles.inputWithUnit}>
                  <input
                    id="newGoal"
                    type="number"
                    min="250"
                    max="10000"
                    step="50"
                    value={newGoal}
                    onChange={(event) => setNewGoal(event.target.value)}
                  />
                  <span>ml</span>
                </div>

                <button
                  type="button"
                  className={styles.modalSubmit}
                  disabled={
                    saving ||
                    !Number.isSafeInteger(Number(newGoal)) ||
                    Number(newGoal) < 250 ||
                    Number(newGoal) > 10000
                  }
                  onClick={updateGoal}
                >
                  {saving ? "Saving..." : "Save Daily Goal"}
                </button>
              </>
            )}

            {modal === "edit" && editingLog && (
              <>
                <div className={styles.modalIcon}>
                  <Pencil size={25} />
                </div>

                <h2>Edit Water Entry</h2>

                <p>
                  Update the quantity for your {formatTime(editingLog.loggedAt)}{" "}
                  entry.
                </p>

                <label htmlFor="editAmount">Amount in millilitres</label>

                <div className={styles.inputWithUnit}>
                  <input
                    id="editAmount"
                    type="number"
                    min="1"
                    max="10000"
                    value={editAmount}
                    onChange={(event) => setEditAmount(event.target.value)}
                  />
                  <span>ml</span>
                </div>

                <button
                  type="button"
                  className={styles.modalSubmit}
                  disabled={
                    saving ||
                    !Number.isSafeInteger(Number(editAmount)) ||
                    Number(editAmount) < 1 ||
                    Number(editAmount) > 10000
                  }
                  onClick={saveEditedLog}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </>
            )}

          </section>
        </div>
      )}

      {saving && (
        <div className={styles.savingIndicator}>
          <LoaderCircle size={16} className={styles.loader} />
          Saving your update...
        </div>
      )}
    </main>
  );
}