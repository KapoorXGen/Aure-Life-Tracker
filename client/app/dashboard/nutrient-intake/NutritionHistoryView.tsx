"use client";

// React hooks
import { useEffect, useState } from "react";

// Next.js navigation
import Link from "next/link";

// Icons
import { ArrowLeft, Utensils } from "lucide-react";

// API utilities
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";

// Component styles
import styles from "./history.module.css";

// Available meal categories
type MealType = "Breakfast" | "Lunch" | "Snack" | "Dinner";

// Nutritional totals for a day
type NutritionTotals = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

// Individual nutrition entry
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

// Nutrition data grouped by date
type NutritionHistoryDay = {
  date: string;
  totals: NutritionTotals;
  entries: NutritionHistoryEntry[];
};

// Expected response from the nutrition history API
type NutritionHistoryResponse = {
  success: boolean;
  message?: string;
  days: NutritionHistoryDay[];
};

// Date range received by the history component
interface NutritionHistoryViewProps {
  startDate: string;
  endDate: string;
}

// Weekday labels used in the calendar
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Format a date using the Indian locale
const formatDate = (
  date: string,
  options: Intl.DateTimeFormatOptions,
): string => {
  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return parsedDate.toLocaleDateString("en-IN", {
    ...options,
    timeZone: "UTC",
  });
};

// Format numerical values using the Indian number system
const formatNumber = (value: number) => {
  return value.toLocaleString("en-IN");
};

// Format the time when a meal was recorded
const getMealTime = (date: string) => {
  return new Date(date).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

// Display nutrition details for a selected day
const NutritionDayDetails = ({ day }: { day: NutritionHistoryDay }) => (
  <article className={styles.dayCard} aria-live="polite">
    {/* Selected date and meal count */}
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

    {/* Daily nutritional summary */}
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

    {/* Display the meals recorded for the selected day */}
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
                {entry.proteinG}g · C {entry.carbsG}g · F {entry.fatG}g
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
  // Store nutrition history received from the backend
  const [days, setDays] = useState<NutritionHistoryDay[]>([]);

  // Select the date automatically when the range contains one day
  const [selectedDate, setSelectedDate] = useState<string | null>(
    startDate === endDate ? startDate : null,
  );

  // Store the initial loading state and API errors
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch nutrition history whenever the date range changes
  useEffect(() => {
    const controller = new AbortController();

    const loadHistory = async () => {
      try {
        // Build the date range query parameters
        const query = new URLSearchParams({
          startDate,
          endDate,
        });

        // Request nutrition history from the backend
        const response = await fetch(
          `${API_BASE_URL}/nutrition/history?${query.toString()}`,
          {
            credentials: "include",
            signal: controller.signal,
          },
        );

        const data: NutritionHistoryResponse = await response.json();

        // Handle unsuccessful API responses
        if (!response.ok) {
          throw new Error(data.message || "Unable to load nutrition history.");
        }

        // Store the returned nutrition history
        setDays(data.days);
      } catch (loadError) {
        // Ignore errors caused by an aborted request
        if (controller.signal.aborted) return;

        // Store a readable error message
        setError(
          reportApiFailure(
            "Loading nutrition history failed",
            loadError,
            "Unable to load nutrition history. Please try again.",
          ),
        );
      } finally {
        // Stop the loading state when the request completes
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadHistory();

    // Cancel the previous request when the component unmounts
    // or the selected date range changes
    return () => controller.abort();
  }, [endDate, startDate]);

  // Check whether the selected period contains multiple dates
  const isDateRange = startDate !== endDate;

  // Calculate the weekday position of the first calendar date
  const firstDayOfWeek =
    (new Date(`${startDate}T00:00:00.000Z`).getUTCDay() + 6) % 7;

  // Find the currently selected day's nutrition details
  const selectedDay = days.find((day) => day.date === selectedDate);

  // Calculate total calories across the selected date range
  const totalCalories = days.reduce(
    (total, day) => total + day.totals.calories,
    0,
  );

  // Calculate the total number of recorded meals
  const totalMeals = days.reduce((total, day) => total + day.entries.length, 0);

  // Count the days that contain at least one meal
  const loggedDays = days.filter((day) => day.entries.length > 0).length;

  // Format the selected date or date range for the page heading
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
      {/* Navigation back to the nutrition dashboard */}
      <Link href="/dashboard/nutrient-intake" className={styles.backLink}>
        <ArrowLeft size={17} aria-hidden="true" />
        Nutrient Intake
      </Link>

      {/* Page heading and selected date information */}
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

      {/* Display loading, error or nutrition history content */}
      {loading ? (
        <div className={styles.message} role="status">
          Loading nutrition history...
        </div>
      ) : error ? (
        <div className={styles.errorMessage} role="alert">
          <p>{error}</p>

          <Link href="/dashboard/nutrient-intake">
            Return to Nutrient Intake
          </Link>
        </div>
      ) : (
        <>
          {/* Display summary cards for multi-day history */}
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

          {/* Display the calendar for multi-day history */}
          {isDateRange ? (
            <section className={styles.calendarSection}>
              <header className={styles.calendarHeader}>
                <h2>
                  Dates in{" "}
                  {formatDate(startDate, {
                    month: "long",
                    year: "numeric",
                  })}
                </h2>

                <p>Select a date to view its nutrition details.</p>
              </header>

              <div
                className={styles.calendarGrid}
                role="group"
                aria-label={`Dates in ${rangeLabel}`}
              >
                {/* Calendar weekday headings */}
                {WEEKDAYS.map((weekday) => (
                  <span className={styles.weekdayLabel} key={weekday}>
                    {weekday}
                  </span>
                ))}

                {/* Empty spaces before the first calendar date */}
                {Array.from({ length: firstDayOfWeek }, (_, index) => (
                  <span
                    className={styles.calendarBlank}
                    key={`blank-${index}`}
                    aria-hidden="true"
                  />
                ))}

                {/* Calendar date selection buttons */}
                {days.map((day) => (
                  <button
                    className={`${styles.calendarDay} ${
                      selectedDate === day.date
                        ? styles.calendarDaySelected
                        : ""
                    } ${day.entries.length ? styles.calendarDayHasMeals : ""}`}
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

              {/* Display details for the selected calendar date */}
              {selectedDay ? (
                <NutritionDayDetails day={selectedDay} />
              ) : (
                <p className={styles.calendarHint}>
                  Choose a date above to see its nutrition details.
                </p>
              )}
            </section>
          ) : selectedDay ? (
            // Display details directly when only one date is selected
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