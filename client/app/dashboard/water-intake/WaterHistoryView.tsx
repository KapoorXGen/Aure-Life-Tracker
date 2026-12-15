"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, GlassWater, Pencil, Trash2 } from "lucide-react";

import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import styles from "./history.module.css";

interface WaterHistoryLog {
  _id: string;
  amountMl: number;
  loggedAt: string;
}

interface WaterHistoryDay {
  date: string;
  targetMl: number;
  totalMl: number;
  remainingMl: number;
  percentage: number;
  completed: boolean;
  glasses: number;
  logs: WaterHistoryLog[];
}

interface WaterHistoryResponse {
  success: boolean;
  message?: string;
  days: WaterHistoryDay[];
}

interface WaterHistoryViewProps {
  startDate: string;
  endDate: string;
  summaryOnly?: boolean;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-IN", {
    ...options,
    timeZone: "UTC",
  });

const formatTime = (date: string) =>
  new Date(date).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

const formatLitres = (amountMl: number) => `${(amountMl / 1000).toFixed(2)} L`;

const clampPercentage = (percentage: number) =>
  Math.min(100, Math.max(0, percentage));

const withHistoryMetrics = (
  day: WaterHistoryDay,
  logs: WaterHistoryLog[],
  totalMl: number,
): WaterHistoryDay => ({
  ...day,
  logs,
  totalMl,
  remainingMl: Math.max(day.targetMl - totalMl, 0),
  percentage: clampPercentage(Math.round((totalMl / day.targetMl) * 100)),
  completed: totalMl >= day.targetMl,
  glasses: Math.floor(totalMl / 250),
});

const getLocalDate = () => {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(now.getDate()).padStart(2, "0")}`;
};

const DailySummaryCard = ({ day }: { day: WaterHistoryDay }) => (
  <article className={styles.selectedDayCard} aria-live="polite">
    <header className={styles.selectedDayHeader}>
      <div>
        <time dateTime={day.date}>
          {formatDate(day.date, {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </time>
        <span>{day.completed ? "Daily goal reached" : "Daily summary"}</span>
      </div>
      <strong>{clampPercentage(day.percentage)}%</strong>
    </header>

    <div className={styles.selectedDayMetrics}>
      <div>
        <span>Total intake</span>
        <strong>{formatLitres(day.totalMl)}</strong>
      </div>
      <div>
        <span>Daily goal</span>
        <strong>{formatLitres(day.targetMl)}</strong>
      </div>
      <div>
        <span>Glasses</span>
        <strong>{day.glasses}</strong>
      </div>
    </div>

    <div
      className={styles.progressTrack}
      role="progressbar"
      aria-label={`Water goal progress for ${formatDate(day.date, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(clampPercentage(day.percentage), 100)}
    >
      <span
        className={styles.progressFill}
        style={{ width: `${Math.min(clampPercentage(day.percentage), 100)}%` }}
      />
    </div>
  </article>
);

export default function WaterHistoryView({
  startDate,
  endDate,
  summaryOnly = false,
}: WaterHistoryViewProps) {
  const [days, setDays] = useState<WaterHistoryDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [savingLog, setSavingLog] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const loadHistory = async () => {
      try {
        const query = new URLSearchParams({ startDate, endDate });
        const response = await fetch(
          `${API_BASE_URL}/water/history?${query.toString()}`,
          {
            credentials: "include",
            signal: controller.signal,
          },
        );

        const data: WaterHistoryResponse = await response.json();

        if (!response.ok || !data.success || !Array.isArray(data.days)) {
          throw new Error(data.message || "Unable to load water history.");
        }

        setDays(data.days);
      } catch (loadError) {
        if (controller.signal.aborted) return;

        setError(
          reportApiFailure(
            "Loading water history failed",
            loadError,
            "Unable to load water history. Please try again.",
          ),
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadHistory();

    return () => controller.abort();
  }, [endDate, startDate]);

  const saveEditedLog = async () => {
    if (!editingLogId || savingLog) return;

    const amountMl = Number(editAmount);

    if (!Number.isSafeInteger(amountMl) || amountMl < 1 || amountMl > 10000) {
      setActionError("Enter a valid amount between 1 and 10,000 ml.");
      return;
    }

    const previousDays = days;
    const oldLog = days
      .flatMap((day) => day.logs)
      .find((log) => log._id === editingLogId);
    const logDay = days.find((day) =>
      day.logs.some((log) => log._id === editingLogId),
    );
    if (!oldLog || !logDay) {
      setActionError("This entry is no longer available. Reload the page.");
      return;
    }

    setDays((current) =>
      current.map((day) => {
        if (day.date !== logDay.date) return day;
        const logs = day.logs.map((log) =>
          log._id === editingLogId ? { ...log, amountMl } : log,
        );
        return withHistoryMetrics(
          day,
          logs,
          day.totalMl - oldLog.amountMl + amountMl,
        );
      }),
    );
    setSavingLog(true);
    setActionError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/water/logs/${editingLogId}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amountMl, currentDate: getLocalDate() }),
        },
      );
      const data: {
        success?: boolean;
        message?: string;
        log?: WaterHistoryLog;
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

      setDays((current) =>
        current.map((day) =>
          day.date === logDay.date
            ? withHistoryMetrics(
                day,
                day.logs.map((log) =>
                  log._id === editingLogId ? data.log! : log,
                ),
                data.totalMl!,
              )
            : day,
        ),
      );
      setEditingLogId(null);
    } catch (saveError) {
      setDays(previousDays);
      setActionError(
        reportApiFailure(
          "Updating water history entry failed",
          saveError,
          "Unable to update this entry. Please try again.",
        ),
      );
    } finally {
      setSavingLog(false);
    }
  };

  const deleteLog = async (logId: string) => {
    if (savingLog) return;

    const previousDays = days;
    const deletedLog = days
      .flatMap((day) => day.logs)
      .find((log) => log._id === logId);
    const logDay = days.find((day) =>
      day.logs.some((log) => log._id === logId),
    );
    if (!deletedLog || !logDay) return;

    setDays((current) =>
      current.map((day) => {
        if (day.date !== logDay.date) return day;
        const logs = day.logs.filter((log) => log._id !== logId);
        return withHistoryMetrics(
          day,
          logs,
          day.totalMl - deletedLog.amountMl,
        );
      }),
    );
    setSavingLog(true);
    setActionError("");

    try {
      const response = await fetch(`${API_BASE_URL}/water/logs/${logId}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentDate: getLocalDate() }),
      });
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

      if (editingLogId === logId) setEditingLogId(null);
      setDays((current) =>
        current.map((day) =>
          day.date === logDay.date
            ? withHistoryMetrics(day, day.logs, data.totalMl!)
            : day,
        ),
      );
    } catch (deleteError) {
      setDays(previousDays);
      setActionError(
        reportApiFailure(
          "Deleting water history entry failed",
          deleteError,
          "Unable to delete this entry. Please try again.",
        ),
      );
    } finally {
      setSavingLog(false);
    }
  };

  const totalIntakeMl = days.reduce((total, day) => total + day.totalMl, 0);
  const completedDays = days.filter((day) => day.completed).length;
  const completionPercentage = clampPercentage(
    days.length
      ? Math.round(
          days.reduce(
            (total, day) => total + clampPercentage(day.percentage),
            0,
          ) / days.length,
        )
      : 0,
  );
  const isSingleDay = startDate === endDate;
  const isDateRange = !isSingleDay;
  const firstDayOfWeek =
    (new Date(`${startDate}T00:00:00.000Z`).getUTCDay() + 6) % 7;
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const selectedDay = days.find((day) => day.date === selectedDate);
  const rangeLabel = isSingleDay
    ? formatDate(startDate, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).toUpperCase()
    : `${formatDate(startDate, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })} – ${formatDate(endDate, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })}`.toUpperCase();

  return (
    <main className={styles.page}>
      <Link href="/dashboard/water-intake" className={styles.backLink}>
        <ArrowLeft size={17} aria-hidden="true" />
        Water Intake
      </Link>

      <header className={styles.header}>
        <div className={styles.headerInfo}>
          <span className={styles.eyebrow}>WATER INTAKE HISTORY</span>
          <p>
            {isDateRange
              ? "Choose a date below to view its daily total."
              : summaryOnly
                ? "Daily intake summary."
                : "Review your intake and goal progress for this day."}
          </p>
        </div>
        <h1>{rangeLabel}</h1>
      </header>

      {loading ? (
        <div className={styles.message} role="status">
          Loading water records...
        </div>
      ) : error ? (
        <div className={styles.errorMessage} role="alert">
          <p>{error}</p>
          <Link href="/dashboard/water-intake">Return to Water Intake</Link>
        </div>
      ) : (
        <>
          {!summaryOnly && (
            <section className={styles.summary} aria-label="Period summary">
              <div className={styles.summaryCard}>
                <span>Total intake</span>
                <strong>{formatLitres(totalIntakeMl)}</strong>
              </div>
              <div className={styles.summaryCard}>
                <span>Average daily intake</span>
                <strong>
                  {formatLitres(
                    days.length ? Math.round(totalIntakeMl / days.length) : 0,
                  )}
                </strong>
              </div>
              <div className={styles.summaryCard}>
                <span>Daily goal completion</span>
                <strong>
                  {completedDays} / {days.length} days
                </strong>
              </div>
            </section>
          )}

          {isDateRange ? (
            <section className={styles.calendarSection}>
              <header className={styles.calendarHeader}>
                <h2>
                  Dates in{" "}
                  {formatDate(startDate, { month: "long", year: "numeric" })}
                </h2>
                <p>Select a date to view its total intake.</p>
              </header>

              <div
                className={styles.calendarGrid}
                role="group"
                aria-label={`Dates in ${rangeLabel}`}
              >
                {WEEKDAYS.map((weekday) => (
                  <span className={styles.weekdayLabel} key={weekday}>
                    {weekday}
                  </span>
                ))}
                {Array.from({ length: firstDayOfWeek }, (_, index) => (
                  <span
                    className={styles.calendarBlank}
                    key={`blank-${index}`}
                    aria-hidden="true"
                  />
                ))}
                {days.map((day) => (
                  <button
                    className={`${styles.calendarDay} ${
                      selectedDate === day.date ? styles.calendarDaySelected : ""
                    } ${
                      day.totalMl > 0 ? styles.calendarDayHasIntake : ""
                    }`}
                    type="button"
                    key={day.date}
                    aria-label={`${formatDate(day.date, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}: ${formatLitres(day.totalMl)} intake`}
                    aria-pressed={selectedDate === day.date}
                    onClick={() => setSelectedDate(day.date)}
                  >
                    {Number(day.date.slice(-2))}
                  </button>
                ))}
              </div>

              {selectedDay ? (
                <DailySummaryCard day={selectedDay} />
              ) : (
                <p className={styles.calendarHint}>
                  Choose a date above to see its daily summary.
                </p>
              )}
            </section>
          ) : summaryOnly && days[0] ? (
            <DailySummaryCard day={days[0]} />
          ) : (
            <section className={styles.records}>
              {actionError && (
                <p className={styles.actionError} role="alert">
                  {actionError}
                </p>
              )}

              <div className={styles.recordsHeader}>
                <h2>Daily record</h2>
                <span>{completionPercentage}% overall</span>
              </div>

              {days.map((day) => (
                <article className={styles.dayCard} key={day.date}>
                  <header className={styles.dayHeader}>
                    <div>
                      <time dateTime={day.date}>
                        {formatDate(day.date, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </time>
                      <span>
                        {day.completed
                          ? "Daily goal reached"
                          : "Daily goal progress"}
                      </span>
                    </div>
                    <strong className={styles.dayPercentage}>
                      {clampPercentage(day.percentage)}%
                    </strong>
                  </header>

                  <div className={styles.intakeSummary}>
                    <div>
                      <strong>{formatLitres(day.totalMl)}</strong>
                      <span> of {formatLitres(day.targetMl)}</span>
                    </div>
                    <span>{day.glasses} glasses</span>
                  </div>

                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label={`Water goal progress for ${formatDate(day.date, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(clampPercentage(day.percentage), 100)}
                  >
                    <span
                      className={styles.progressFill}
                      style={{
                        width: `${Math.min(clampPercentage(day.percentage), 100)}%`,
                      }}
                    />
                  </div>

                  {day.logs.length ? (
                    <ul className={styles.logList}>
                      {day.logs.map((log) => (
                        <li className={styles.logItem} key={log._id}>
                          <div className={styles.logDetails}>
                            <span className={styles.logTime}>
                              <GlassWater size={16} aria-hidden="true" />
                              {formatTime(log.loggedAt)}
                            </span>
                            {editingLogId === log._id ? (
                              <form
                                className={styles.editForm}
                                onSubmit={(event) => {
                                  event.preventDefault();
                                  void saveEditedLog();
                                }}
                              >
                                <input
                                  className={styles.editInput}
                                  type="number"
                                  min="1"
                                  max="10000"
                                  inputMode="numeric"
                                  aria-label="Water amount in millilitres"
                                  value={editAmount}
                                  onChange={(event) =>
                                    setEditAmount(event.target.value)
                                  }
                                  autoFocus
                                />
                                <span>ml</span>
                                <button
                                  className={styles.saveButton}
                                  type="submit"
                                  disabled={savingLog}
                                >
                                  {savingLog ? "Saving..." : "Save"}
                                </button>
                                <button
                                  className={styles.cancelButton}
                                  type="button"
                                  disabled={savingLog}
                                  onClick={() => {
                                    setEditingLogId(null);
                                    setActionError("");
                                  }}
                                >
                                  Cancel
                                </button>
                              </form>
                            ) : (
                              <>
                                <strong>
                                  {log.amountMl.toLocaleString("en-IN")} ml
                                </strong>
                                <div className={styles.logActions}>
                                  <button
                                    className={styles.logActionButton}
                                    type="button"
                                    title="Edit entry"
                                    aria-label={`Edit ${log.amountMl} ml entry at ${formatTime(
                                      log.loggedAt,
                                    )}`}
                                    disabled={savingLog}
                                    onClick={() => {
                                      setEditingLogId(log._id);
                                      setEditAmount(String(log.amountMl));
                                      setActionError("");
                                    }}
                                  >
                                    <Pencil size={15} aria-hidden="true" />
                                  </button>
                                  <button
                                    className={`${styles.logActionButton} ${styles.deleteActionButton}`}
                                    type="button"
                                    title="Delete entry"
                                    aria-label={`Delete ${log.amountMl} ml entry at ${formatTime(
                                      log.loggedAt,
                                    )}`}
                                    disabled={savingLog}
                                    onClick={() => void deleteLog(log._id)}
                                  >
                                    <Trash2 size={15} aria-hidden="true" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.emptyDay}>
                      No water logged on this day.
                    </p>
                  )}
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
