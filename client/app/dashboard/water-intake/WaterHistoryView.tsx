"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, GlassWater, Pencil, Trash2 } from "lucide-react";

import API_BASE_URL from "@/lib/api";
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
}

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

const getLocalDate = () => {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(now.getDate()).padStart(2, "0")}`;
};

export default function WaterHistoryView({
  startDate,
  endDate,
}: WaterHistoryViewProps) {
  const [days, setDays] = useState<WaterHistoryDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [savingLog, setSavingLog] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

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

        if (!response.ok) {
          throw new Error(data.message || "Unable to load water history.");
        }

        setDays(data.days);
      } catch (loadError) {
        if (controller.signal.aborted) return;

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load water history.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadHistory();

    return () => controller.abort();
  }, [endDate, historyVersion, startDate]);

  const saveEditedLog = async () => {
    if (!editingLogId) return;

    const amountMl = Number(editAmount);

    if (!Number.isSafeInteger(amountMl) || amountMl < 1 || amountMl > 10000) {
      setActionError("Enter a valid amount between 1 and 10,000 ml.");
      return;
    }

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
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update entry.");
      }

      setEditingLogId(null);
      setHistoryVersion((version) => version + 1);
    } catch (saveError) {
      setActionError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to update entry.",
      );
    } finally {
      setSavingLog(false);
    }
  };

  const deleteLog = async (logId: string) => {
    if (savingLog) return;

    setSavingLog(true);
    setActionError("");

    try {
      const response = await fetch(`${API_BASE_URL}/water/logs/${logId}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentDate: getLocalDate() }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete entry.");
      }

      if (editingLogId === logId) setEditingLogId(null);
      setHistoryVersion((version) => version + 1);
    } catch (deleteError) {
      setActionError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete entry.",
      );
    } finally {
      setSavingLog(false);
    }
  };

  const totalIntakeMl = days.reduce((total, day) => total + day.totalMl, 0);
  const totalGoalMl = days.reduce((total, day) => total + day.targetMl, 0);
  const completedDays = days.filter((day) => day.completed).length;
  const completionPercentage =
    totalGoalMl > 0 ? Math.round((totalIntakeMl / totalGoalMl) * 100) : 0;
  const isSingleDay = startDate === endDate;
  const rangeLabel = isSingleDay
    ? formatDate(startDate, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : `${formatDate(startDate, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })} – ${formatDate(endDate, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}`;

  return (
    <main className={styles.page}>
      <Link href="/dashboard/water-intake" className={styles.backLink}>
        <ArrowLeft size={17} aria-hidden="true" />
        Water Intake
      </Link>

      <header className={styles.header}>
        <span className={styles.eyebrow}>WATER INTAKE HISTORY</span>
        <h1>{rangeLabel}</h1>
        <p>Review your intake and goal progress for this period.</p>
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

          <section className={styles.records}>
            {actionError && (
              <p className={styles.actionError} role="alert">
                {actionError}
              </p>
            )}

            <div className={styles.recordsHeader}>
              <h2>{isSingleDay ? "Daily record" : "Daily records"}</h2>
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
                      {day.completed ? "Daily goal reached" : "Daily goal progress"}
                    </span>
                  </div>
                  <strong className={styles.dayPercentage}>
                    {day.percentage}%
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
                  aria-valuenow={Math.min(day.percentage, 100)}
                >
                  <span
                    className={styles.progressFill}
                    style={{ width: `${Math.min(day.percentage, 100)}%` }}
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
                                  className={styles.logActionButton}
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
                  <p className={styles.emptyDay}>No water logged on this day.</p>
                )}
              </article>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
