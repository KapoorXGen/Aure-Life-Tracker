"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, CirclePlus, Trash2 } from "lucide-react";

import DashboardDate from "@/components/dashboard/DashboardDate";
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import type {
  ExerciseType,
  WorkoutExercise,
  WorkoutPlan,
} from "./types";
import styles from "./WorkoutPlanEditor.module.css";

type EditorMode = "create" | "edit";

interface WorkoutPlanEditorProps {
  mode: EditorMode;
  planId?: string;
}

interface ExerciseDraft {
  exerciseKey: string;
  name: string;
  type: ExerciseType;
  sets: string;
  reps: string;
  weight: string;
  durationSeconds: string;
}

interface PlanResponse {
  success: boolean;
  message?: string;
  plan: WorkoutPlan;
}

const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const localDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const createExercise = (): ExerciseDraft => ({
  exerciseKey: crypto.randomUUID(),
  name: "",
  type: "reps",
  sets: "3",
  reps: "10",
  weight: "",
  durationSeconds: "60",
});

const toDraft = (exercise: WorkoutExercise): ExerciseDraft => ({
  exerciseKey: exercise.exerciseKey,
  name: exercise.name,
  type: exercise.type,
  sets: exercise.sets ? String(exercise.sets) : "3",
  reps: exercise.reps ? String(exercise.reps) : "10",
  weight: exercise.weight === undefined ? "" : String(exercise.weight),
  durationSeconds: exercise.durationSeconds
    ? String(exercise.durationSeconds)
    : "60",
});

const calculateEndDate = (startDate: string, weeks: number) => {
  const endDate = new Date(`${startDate}T00:00:00`);
  endDate.setDate(endDate.getDate() + weeks * 7 - 1);
  return `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;
};

const WorkoutPlanEditor = ({ mode, planId }: WorkoutPlanEditorProps) => {
  const router = useRouter();
  const today = useMemo(() => localDate(), []);
  const timezoneOffset = new Date().getTimezoneOffset();
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [planName, setPlanName] = useState("");
  const [durationWeeks, setDurationWeeks] = useState("2");
  const [customDurationWeeks, setCustomDurationWeeks] = useState("5");
  const [trainingDays, setTrainingDays] = useState<number[]>([1, 3, 5]);
  const [exerciseDrafts, setExerciseDrafts] = useState<ExerciseDraft[]>([
    createExercise(),
  ]);
  const [isLoading, setIsLoading] = useState(mode === "edit");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (mode !== "edit" || !planId) return;

    let isActive = true;
    const loadPlan = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/workouts/plans/${planId}?date=${today}&timezoneOffset=${timezoneOffset}`,
          { credentials: "include" },
        );
        const data: PlanResponse = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load this workout plan.");
        }
        if (isActive) {
          setPlan(data.plan);
          setPlanName(data.plan.name);
          setTrainingDays(data.plan.trainingDays);
          setExerciseDrafts((data.plan.exercises ?? []).map(toDraft));
        }
      } catch (error) {
        if (isActive) {
          setErrorMessage(
            reportApiFailure(
              "Loading workout plan failed",
              error,
              "Unable to load this workout plan. Please try again.",
            ),
          );
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    void loadPlan();
    return () => {
      isActive = false;
    };
  }, [mode, planId, today, timezoneOffset]);

  const updateExercise = (
    index: number,
    field: keyof ExerciseDraft,
    value: string,
  ) => {
    setExerciseDrafts((previous) =>
      previous.map((exercise, itemIndex) =>
        itemIndex === index ? { ...exercise, [field]: value } : exercise,
      ),
    );
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    setExerciseDrafts((previous) => {
      const target = index + direction;
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const selectedWeeks =
    durationWeeks === "custom"
      ? Number(customDurationWeeks)
      : Number(durationWeeks);
  const endDate =
    Number.isInteger(selectedWeeks) && selectedWeeks >= 1 && selectedWeeks <= 52
      ? calculateEndDate(today, selectedWeeks)
      : "";

  const submitPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!exerciseDrafts.length) return;

    const exercises: WorkoutExercise[] = exerciseDrafts.map((exercise) => {
      if (exercise.type === "timed") {
        return {
          exerciseKey: exercise.exerciseKey,
          name: exercise.name.trim(),
          type: "timed",
          sets: Number(exercise.sets),
          durationSeconds: Number(exercise.durationSeconds),
        };
      }
      return {
        exerciseKey: exercise.exerciseKey,
        name: exercise.name.trim(),
        type: "reps",
        sets: Number(exercise.sets),
        reps: Number(exercise.reps),
        ...(exercise.weight ? { weight: Number(exercise.weight) } : {}),
      };
    });

    try {
      setIsSaving(true);
      setErrorMessage("");
      const isEditing = mode === "edit";
      const response = await fetch(
        isEditing
          ? `${API_BASE_URL}/workouts/plans/${planId}`
          : `${API_BASE_URL}/workouts/plans`,
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(
            isEditing
              ? { exercises, effectiveFrom: today, timezoneOffset }
              : {
                  name: planName.trim(),
                  startDate: today,
                  timezoneOffset,
                  durationWeeks:
                    durationWeeks === "custom"
                      ? "custom"
                      : Number(durationWeeks),
                  customDurationWeeks: Number(customDurationWeeks),
                  trainingDays,
                  exercises,
                },
          ),
        },
      );
      const data: { success: boolean; message?: string } =
        await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save workout plan.");
      }
      router.push("/dashboard/workout/plans");
    } catch (error) {
      setErrorMessage(
        reportApiFailure(
          "Saving workout plan failed",
          error,
          "Unable to save this workout plan. Please try again.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className={styles.editorPage}>
      <DashboardDate date={today} />
      <header className={styles.pageHeader}>
        <Link className={styles.backLink} href="/dashboard/workout/plans">
          <ArrowLeft aria-hidden="true" />
          Workout Plans
        </Link>
        <h1>{mode === "edit" ? "Edit Workout Plan" : "Create a Workout Plan"}</h1>
        <p>
          {mode === "edit"
            ? "Save a new version of your exercises. The plan dates and previous history stay unchanged."
            : "Set your schedule and exercises. Your plan starts today and rest days are generated automatically."}
        </p>
      </header>

      {errorMessage && (
        <p role="alert" className={styles.errorMessage}>
          {errorMessage}
        </p>
      )}

      {isLoading ? (
        <div className={styles.emptyPanel}>Loading workout plan...</div>
      ) : mode === "edit" && !plan ? (
        <div className={styles.emptyPanel}>
          <p>There is no active workout plan available to edit.</p>
          <Link className={styles.secondaryButton} href="/dashboard/workout/plans">
            Back to plans
          </Link>
        </div>
      ) : (
        <form className={styles.editorForm} onSubmit={submitPlan}>
          <section className={styles.formPanel}>
            <div className={styles.panelHeading}>
              <h2>Plan details</h2>
              <span>{mode === "edit" ? "Current plan" : "New plan"}</span>
            </div>
            {mode === "create" ? (
              <>
                <div className={styles.formGroup}>
                  <label htmlFor="planName">Plan name</label>
                  <input
                    id="planName"
                    value={planName}
                    onChange={(event) => setPlanName(event.target.value)}
                    placeholder="e.g. Push Pull Legs"
                    maxLength={100}
                    required
                  />
                </div>
                <div className={styles.planFields}>
                  <div className={styles.formGroup}>
                    <label htmlFor="planDuration">Duration</label>
                    <select
                      className="appDropdown"
                      id="planDuration"
                      value={durationWeeks}
                      onChange={(event) => setDurationWeeks(event.target.value)}
                    >
                      <option value="2">2 weeks</option>
                      <option value="3">3 weeks</option>
                      <option value="4">4 weeks</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                  {durationWeeks === "custom" && (
                    <div className={styles.formGroup}>
                      <label htmlFor="customDuration">Duration in weeks</label>
                      <input
                        id="customDuration"
                        type="number"
                        min="1"
                        max="52"
                        value={customDurationWeeks}
                        onChange={(event) =>
                          setCustomDurationWeeks(event.target.value)
                        }
                        required
                      />
                    </div>
                  )}
                  <div
                    className={`${styles.formGroup} ${styles.trainingDaysGroup}`}
                  >
                    <span className={styles.fieldLabel}>Training days</span>
                    <div className={styles.weekdayPicker}>
                      {weekdays.map((day, index) => (
                        <label key={day}>
                          <input
                            type="checkbox"
                            checked={trainingDays.includes(index)}
                            onChange={(event) =>
                              setTrainingDays((previous) =>
                                event.target.checked
                                  ? [...previous, index].sort()
                                  : previous.filter((item) => item !== index),
                              )
                            }
                          />
                          <span>{day.slice(0, 3)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <p className={styles.dateNote}>
                  Starts <strong>{formatDate(today)}</strong>
                  <span aria-hidden="true">·</span>
                  Ends <strong>{endDate ? formatDate(endDate) : "Choose 1–52 weeks"}</strong>
                </p>
              </>
            ) : (
              <div className={styles.planSummary}>
                <div>
                  <span>Plan name</span>
                  <strong>{plan?.name}</strong>
                </div>
                <div>
                  <span>Original dates</span>
                  <strong>
                    {formatDate(plan?.startDate ?? today)} –{" "}
                    {formatDate(plan?.endDate ?? today)}
                  </strong>
                </div>
                <div>
                  <span>Plan schedule</span>
                  <strong>
                    {plan?.trainingDays.map((day) => weekdays[day].slice(0, 3)).join(", ")}
                  </strong>
                </div>
                <p className={styles.dateNote}>
                  Changes take effect from <strong>{formatDate(today)}</strong>. Plan
                  identity and duration are unchanged.
                </p>
              </div>
            )}
          </section>

          <section className={styles.formPanel}>
            <div className={styles.panelHeading}>
              <div>
                <h2>Exercises</h2>
                <p>Arrange exercises in the order you want to follow.</p>
              </div>
            </div>

            <div className={styles.exerciseEditorList}>
              {exerciseDrafts.map((exercise, index) => (
                <article className={styles.exerciseEditor} key={exercise.exerciseKey}>
                  <div className={styles.exerciseEditorTop}>
                    <strong>Exercise {index + 1}</strong>
                    <div className={styles.editorActions}>
                      <button
                        type="button"
                        onClick={() => moveExercise(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move exercise ${index + 1} up`}
                      >
                        <ArrowUp aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveExercise(index, 1)}
                        disabled={index === exerciseDrafts.length - 1}
                        aria-label={`Move exercise ${index + 1} down`}
                      >
                        <ArrowDown aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.removeExercise}
                        onClick={() =>
                          setExerciseDrafts((previous) =>
                            previous.filter((_, itemIndex) => itemIndex !== index),
                          )
                        }
                        disabled={exerciseDrafts.length === 1}
                        aria-label={`Remove exercise ${index + 1}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div
                    className={`${styles.exerciseFields} ${exercise.type === "timed" ? styles.timedExerciseFields : ""}`}
                  >
                    <div className={styles.formGroup}>
                      <label htmlFor={`exerciseName-${index}`}>Exercise name</label>
                      <input
                        id={`exerciseName-${index}`}
                        value={exercise.name}
                        onChange={(event) =>
                          updateExercise(index, "name", event.target.value)
                        }
                        placeholder="e.g. Bench Press"
                        maxLength={100}
                        required
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <span className={styles.fieldLabel}>Exercise type</span>
                      <div
                        className={styles.typeSwitch}
                        role="group"
                        aria-label={`Exercise ${index + 1} type`}
                      >
                        {(["reps", "timed"] as const).map((type) => (
                          <button
                            key={type}
                            type="button"
                            className={
                              exercise.type === type ? styles.typeActive : ""
                            }
                            aria-pressed={exercise.type === type}
                            onClick={() => updateExercise(index, "type", type)}
                          >
                            {type === "reps" ? "Reps" : "Time"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {exercise.type === "reps" ? (
                      <>
                        <div className={styles.formGroup}>
                          <label htmlFor={`exerciseSets-${index}`}>Sets</label>
                          <input
                            id={`exerciseSets-${index}`}
                            type="number"
                            min="1"
                            max="100"
                            value={exercise.sets}
                            onChange={(event) =>
                              updateExercise(index, "sets", event.target.value)
                            }
                            required
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label htmlFor={`exerciseReps-${index}`}>Reps</label>
                          <input
                            id={`exerciseReps-${index}`}
                            type="number"
                            min="1"
                            max="1000"
                            value={exercise.reps}
                            onChange={(event) =>
                              updateExercise(index, "reps", event.target.value)
                            }
                            required
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label htmlFor={`exerciseWeight-${index}`}>
                            Weight (kg, optional)
                          </label>
                          <input
                            id={`exerciseWeight-${index}`}
                            type="number"
                            min="0"
                            max="2000"
                            step="0.5"
                            value={exercise.weight}
                            onChange={(event) =>
                              updateExercise(index, "weight", event.target.value)
                            }
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className={styles.formGroup}>
                          <label htmlFor={`exerciseSets-${index}`}>Sets</label>
                          <input
                            id={`exerciseSets-${index}`}
                            type="number"
                            min="1"
                            max="100"
                            value={exercise.sets}
                            onChange={(event) =>
                              updateExercise(index, "sets", event.target.value)
                            }
                            required
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label htmlFor={`exerciseDuration-${index}`}>
                            Duration (seconds)
                          </label>
                          <input
                            id={`exerciseDuration-${index}`}
                            type="number"
                            min="1"
                            max="86400"
                            value={exercise.durationSeconds}
                            onChange={(event) =>
                              updateExercise(
                                index,
                                "durationSeconds",
                                event.target.value,
                              )
                            }
                            required
                          />
                        </div>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <button
              type="button"
              className={`${styles.primaryButton} ${styles.addExerciseButton}`}
              onClick={() =>
                setExerciseDrafts((previous) => [...previous, createExercise()])
              }
            >
              <CirclePlus aria-hidden="true" />
              Add exercise
            </button>
          </section>

          <footer className={styles.formFooter}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => router.push("/dashboard/workout/plans")}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={
                isSaving ||
                exerciseDrafts.length === 0 ||
                (mode === "create" && !trainingDays.length)
              }
            >
              {isSaving
                ? "Saving..."
                : mode === "edit"
                  ? "Save changes"
                  : "Create plan"}
            </button>
          </footer>
        </form>
      )}
    </main>
  );
};

export default WorkoutPlanEditor;
