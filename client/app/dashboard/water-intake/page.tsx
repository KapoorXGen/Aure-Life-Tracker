"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  GlassWater,
  Target,
  ChartNoAxesColumnIncreasing,
  SlidersHorizontal,
  X,
  Pencil,
  Trash2,
  LoaderCircle,
} from "lucide-react";

import API_BASE_URL from "@/lib/api";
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

const formatTime = (date: string) =>
  new Date(date).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

export default function WaterIntakePage() {
  const [today] = useState(getLocalDate);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [period, setPeriod] = useState<Period>("weekly");
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [modal, setModal] = useState<ModalType>(null);
  const [customAmount, setCustomAmount] = useState("100");
  const [newGoal, setNewGoal] = useState("2500");

  const [editingLog, setEditingLog] = useState<WaterLog | null>(null);
  const [editAmount, setEditAmount] = useState("");

  const selectedPeriodLabel =
    PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? "Weekly";

  const periodDropdownRef = useRef<HTMLDivElement>(null);
  const periodTriggerRef = useRef<HTMLButtonElement>(null);
  const periodOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const fetchDashboard = useCallback(async () => {
    const response = await fetch(`${API_BASE_URL}/water?date=${today}`, {
      credentials: "include",
    });

    const data: DashboardData & { message?: string } = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load water intake.");
    }

    return data;
  }, [today]);

  const fetchOverview = useCallback(async () => {
    const response = await fetch(
      `${API_BASE_URL}/water/overview?period=${period}&date=${today}`,
      { credentials: "include" },
    );

    const data: OverviewData & { message?: string } = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load overview.");
    }

    return data;
  }, [period, today]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [dashboardData, overviewData] = await Promise.all([
        fetchDashboard(),
        fetchOverview(),
      ]);

      setDashboard(dashboardData);
      setNewGoal(String(dashboardData.goal.targetMl));
      setOverview(overviewData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [fetchDashboard, fetchOverview]);

  useEffect(() => {
    let active = true;

    const loadInitialData = async () => {
      try {
        const [dashboardData, overviewData] = await Promise.all([
          fetchDashboard(),
          fetchOverview(),
        ]);

        if (!active) return;

        setDashboard(dashboardData);
        setNewGoal(String(dashboardData.goal.targetMl));
        setOverview(overviewData);
        setError("");
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Something went wrong.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadInitialData();

    return () => {
      active = false;
    };
  }, [fetchDashboard, fetchOverview]);

  useEffect(() => {
    if (!periodMenuOpen) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !periodDropdownRef.current?.contains(event.target)
      ) {
        setPeriodMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPeriodMenuOpen(false);
        periodTriggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    document.addEventListener("keydown", handleEscape);

    const selectedIndex = PERIOD_OPTIONS.findIndex(
      (option) => option.value === period,
    );
    periodOptionRefs.current[selectedIndex]?.focus();

    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [period, periodMenuOpen]);

  const handlePeriodMenuKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    const activeIndex = periodOptionRefs.current.findIndex(
      (option) => option === document.activeElement,
    );
    const currentIndex = Math.max(activeIndex, 0);
    let nextIndex: number;

    switch (event.key) {
      case "ArrowDown":
        nextIndex = (currentIndex + 1) % PERIOD_OPTIONS.length;
        break;
      case "ArrowUp":
        nextIndex =
          (currentIndex - 1 + PERIOD_OPTIONS.length) % PERIOD_OPTIONS.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = PERIOD_OPTIONS.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    periodOptionRefs.current[nextIndex]?.focus();
  };

  const logWater = async (amountMl: number) => {
    if (!Number.isSafeInteger(amountMl) || amountMl < 1) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/water/logs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMl,
          localDate: today,
          loggedAt: new Date().toISOString(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to log water.");
      }

      setModal(null);
      setCustomAmount("100");
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to log water.");
    } finally {
      setSaving(false);
    }
  };

  const updateGoal = async () => {
    const targetMl = Number(newGoal);

    if (!Number.isSafeInteger(targetMl) || targetMl < 250 || targetMl > 10000) {
      setError("Daily goal must be between 250 ml and 10,000 ml.");
      return;
    }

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

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update goal.");
      }

      setModal(null);
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update goal.");
    } finally {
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

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update entry.");
      }

      setModal(null);
      setEditingLog(null);
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update entry.");
    } finally {
      setSaving(false);
    }
  };

  const deleteLog = async (logId: string) => {
    if (saving) return;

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

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete entry.");
      }

      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete entry.");
    } finally {
      setSaving(false);
    }
  };

  const progress = Math.min(dashboard?.percentage ?? 0, 100);
  const circumference = 2 * Math.PI * 145;
  const ringOffset = circumference - (progress / 100) * circumference;

  const bars = useMemo(() => overview?.bars ?? [], [overview]);

  const chartMax = useMemo(() => {
    const max = Math.max(100, ...bars.map((bar) => bar.completionPercentage));
    return Math.ceil(max / 20) * 20;
  }, [bars]);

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
          <span className={styles.todayDate}>
            {new Date(`${today}T00:00:00`)
              .toLocaleDateString("en-IN", {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
              .toUpperCase()}
          </span>
          <h1>Today’s Intake</h1>
          <p>Track your water and reach your daily goal.</p>
        </div>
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
                <strong>{dashboard?.percentage ?? 0}%</strong>
                <span>Goal Completed</span>
              </div>
            </div>
          </div>
        </div>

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
                      disabled={saving}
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
            disabled={saving}
          >
            <GlassWater size={20} /> 250 ml
          </button>

          <button
            type="button"
            className={styles.logButton}
            onClick={() => logWater(500)}
            disabled={saving}
          >
            <GlassWater size={20} /> 500 ml
          </button>

          <button
            type="button"
            className={styles.logButton}
            onClick={() => logWater(750)}
            disabled={saving}
          >
            <GlassWater size={20} /> 750 ml
          </button>

          <button
            type="button"
            className={styles.logButton}
            onClick={() => setModal("custom")}
            disabled={saving}
          >
            <SlidersHorizontal size={19} /> Custom
          </button>
        </div>
      </section>

      <section className={styles.overviewSection}>
        <div className={styles.overviewCard}>
          <div className={styles.overviewHeader}>
            <h2>Overview</h2>

            <div
              className={styles.periodDropdown}
              ref={periodDropdownRef}
              onBlur={(event) => {
                if (
                  event.relatedTarget instanceof Node &&
                  !event.currentTarget.contains(event.relatedTarget)
                ) {
                  setPeriodMenuOpen(false);
                }
              }}
            >
              <button
                ref={periodTriggerRef}
                type="button"
                className={styles.periodSelect}
                aria-label={`Overview period: ${selectedPeriodLabel}`}
                aria-haspopup="menu"
                aria-expanded={periodMenuOpen}
                aria-controls="water-intake-period-menu"
                onClick={() => setPeriodMenuOpen((isOpen) => !isOpen)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" && !periodMenuOpen) {
                    event.preventDefault();
                    setPeriodMenuOpen(true);
                  }
                }}
              >
                <span>{selectedPeriodLabel}</span>
                <ChevronDown
                  size={15}
                  className={
                    periodMenuOpen ? styles.periodChevronOpen : undefined
                  }
                  aria-hidden="true"
                />
              </button>

              {periodMenuOpen && (
                <div
                  id="water-intake-period-menu"
                  className={styles.periodMenu}
                  role="menu"
                  aria-label="Overview period"
                  onKeyDown={handlePeriodMenuKeyDown}
                >
                  {PERIOD_OPTIONS.map((option, index) => (
                    <button
                      ref={(element) => {
                        periodOptionRefs.current[index] = element;
                      }}
                      key={option.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={period === option.value}
                      className={`${styles.periodOption} ${
                        period === option.value
                          ? styles.periodOptionSelected
                          : ""
                      }`}
                      onClick={() => {
                        setPeriod(option.value);
                        setPeriodMenuOpen(false);
                        periodTriggerRef.current?.focus();
                      }}
                    >
                      <CalendarDays size={16} aria-hidden="true" />
                      <span>{option.label}</span>
                      {period === option.value && (
                        <Check size={15} aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {bars.length ? (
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
                const height = Math.max(
                  3,
                  Math.min(100, (bar.completionPercentage / chartMax) * 100),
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
                        {bar.completionPercentage}%
                      </strong>
                    )}

                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{ height: `${height}%` }}
                        title={`${bar.label}: ${bar.completionPercentage}%`}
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
            {overview?.summary.completionPercentage ?? 0}%
          </span>

          <div className={styles.completionDivider} />

          <h3>{periodTitle}</h3>
          <p>Daily goal achievement</p>

          <div className={styles.completionDetails}>
            <span>
              {formatLitres(overview?.summary.totalIntakeMl ?? 0)} consumed
            </span>
            <span>
              {formatLitres(overview?.summary.averageDailyIntakeMl ?? 0)} daily
              average
            </span>
            <span>
              {overview?.summary.completedDays ?? 0} goal days achieved
            </span>
          </div>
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