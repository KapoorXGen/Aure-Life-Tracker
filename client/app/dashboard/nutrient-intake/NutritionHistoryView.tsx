"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Utensils } from "lucide-react";

import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import styles from "./history.module.css";

type MealType = "Breakfast" | "Lunch" | "Snack" | "Dinner";

type NutritionTotals = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type NutritionHistoryEntry = {
  _id: string;
  mealType: MealType;
  name: string;
  quantity?: number;
  quantityUnit?: "g" | "ml";
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  createdAt: string;
};

type NutritionHistoryDay = {
  date: string;
  totals: NutritionTotals;
  entries: NutritionHistoryEntry[];
};

type NutritionHistoryResponse = {
  success: boolean;
  message?: string;
  days: NutritionHistoryDay[];
};

interface NutritionHistoryViewProps {
  startDate: string;
  endDate: string;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const formatDate = (
  date: string,
  options: Intl.DateTimeFormatOptions,
): string => {
  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  if (Number.isNaN(parsedDate.getTime())) return date;

  return parsedDate.toLocaleDateString("en-IN", {
    ...options,
    timeZone: "UTC",
  });
};

const formatNumber = (value: number) => value.toLocaleString("en-IN");

const getMealTime = (date: string) =>
  new Date(date).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

const NutritionDayDetails = ({ day }: { day: NutritionHistoryDay }) => (
  <article className={styles.dayCard} aria-live="polite">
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
          {day.entries.length
            ? `${day.entries.length} meal${day.entries.length === 1 ? "" : "s"} logged`
            : "No meals logged"}
        </span>
      </div>
    </header>

    <div className={styles.dayMetrics}>
      <div>
        <span>Calories</span>
        <strong>{formatNumber(day.totals.calories)} kcal</strong>
      </div>
      <div>
        <span>Protein</span>
        <strong>{formatNumber(day.totals.proteinG)} g</strong>
      </div>
      <div>
        <span>Carbs</span>
        <strong>{formatNumber(day.totals.carbsG)} g</strong>
      </div>
      <div>
        <span>Fat</span>
        <strong>{formatNumber(day.totals.fatG)} g</strong>
      </div>
    </div>

    {day.entries.length ? (
      <div className={styles.mealList}>
        {day.entries.map((entry) => (
          <div className={styles.mealRow} key={entry._id}>
            <Utensils size={19} aria-hidden="true" />
            <div className={styles.mealInfo}>
              <strong>{entry.name}</strong>
              <span>
                {entry.mealType}
                {entry.quantity && entry.quantityUnit
                  ? ` · ${formatNumber(entry.quantity)} ${entry.quantityUnit}`
                  : ""}
                {" · P "}
                {entry.proteinG}g · C {entry.carbsG}g · F{" "}
                {entry.fatG}g
              </span>
            </div>
            <div className={styles.mealAmount}>
              <strong>{formatNumber(entry.calories)} kcal</strong>
              <span>{getMealTime(entry.createdAt)}</span>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <p className={styles.emptyDay}>No nutrition entries for this day.</p>
    )}
  </article>
);

export default function NutritionHistoryView({
  startDate,
  endDate,
}: NutritionHistoryViewProps) {
  const [days, setDays] = useState<NutritionHistoryDay[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(
    startDate === endDate ? startDate : null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const loadHistory = async () => {
      try {
        const query = new URLSearchParams({ startDate, endDate });
        const response = await fetch(
          `${API_BASE_URL}/nutrition/history?${query.toString()}`,
          {
            credentials: "include",
            signal: controller.signal,
          },
        );
        const data: NutritionHistoryResponse = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load nutrition history.");
        }

        setDays(data.days);
      } catch (loadError) {
        if (controller.signal.aborted) return;

        setError(
          reportApiFailure(
            "Loading nutrition history failed",
            loadError,
            "Unable to load nutrition history. Please try again.",
          ),
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadHistory();

    return () => controller.abort();
  }, [endDate, startDate]);

  const isDateRange = startDate !== endDate;
  const firstDayOfWeek =
    (new Date(`${startDate}T00:00:00.000Z`).getUTCDay() + 6) % 7;
  const selectedDay = days.find((day) => day.date === selectedDate);
  const totalCalories = days.reduce(
    (total, day) => total + day.totals.calories,
    0,
  );
  const totalMeals = days.reduce(
    (total, day) => total + day.entries.length,
    0,
  );
  const loggedDays = days.filter((day) => day.entries.length > 0).length;
  const rangeLabel = isDateRange
    ? `${formatDate(startDate, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })} – ${formatDate(endDate, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })}`.toUpperCase()
    : formatDate(startDate, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).toUpperCase();

  return (
    <main className={styles.page}>
      <Link href="/dashboard/nutrient-intake" className={styles.backLink}>
        <ArrowLeft size={17} aria-hidden="true" />
        Nutrient Intake
      </Link>

      <header className={styles.header}>
        <div className={styles.headerInfo}>
          <span className={styles.eyebrow}>NUTRITION HISTORY</span>
          <p>
            {isDateRange
              ? "Choose a date to review its meals and nutrient totals."
              : "Review meals and nutrient totals for this day."}
          </p>
        </div>
        <h1>{rangeLabel}</h1>
      </header>

      {loading ? (
        <div className={styles.message} role="status">
          Loading nutrition history...
        </div>
      ) : error ? (
        <div className={styles.errorMessage} role="alert">
          <p>{error}</p>
          <Link href="/dashboard/nutrient-intake">Return to Nutrient Intake</Link>
        </div>
      ) : (
        <>
          {isDateRange && (
            <section className={styles.summary} aria-label="Period summary">
              <div className={styles.summaryCard}>
                <span>Total calories</span>
                <strong>{formatNumber(totalCalories)} kcal</strong>
              </div>
              <div className={styles.summaryCard}>
                <span>Meals logged</span>
                <strong>{totalMeals}</strong>
              </div>
              <div className={styles.summaryCard}>
                <span>Days with meals</span>
                <strong>
                  {loggedDays} / {days.length} days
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
                <p>Select a date to view its nutrition details.</p>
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
                      day.entries.length
                        ? styles.calendarDayHasMeals
                        : ""
                    }`}
                    type="button"
                    key={day.date}
                    aria-label={`${formatDate(day.date, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}: ${formatNumber(day.totals.calories)} calories`}
                    aria-pressed={selectedDate === day.date}
                    onClick={() => setSelectedDate(day.date)}
                  >
                    {Number(day.date.slice(-2))}
                  </button>
                ))}
              </div>

              {selectedDay ? (
                <NutritionDayDetails day={selectedDay} />
              ) : (
                <p className={styles.calendarHint}>
                  Choose a date above to see its nutrition details.
                </p>
              )}
            </section>
          ) : selectedDay ? (
            <NutritionDayDetails day={selectedDay} />
          ) : (
            <p className={styles.calendarHint}>
              No nutrition history was found for this date.
            </p>
          )}
        </>
      )}
    </main>
  );
}
