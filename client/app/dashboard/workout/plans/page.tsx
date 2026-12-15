"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";

import DashboardDate from "@/components/dashboard/DashboardDate";
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import type { WorkoutExercise, WorkoutPlan } from "@/components/workout/types";
import styles from "./page.module.css";

interface PlansResponse {
  success: boolean;
  message?: string;
  plans: WorkoutPlan[];
}

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

const formatDuration = (days: number) => {
  const weeks = Math.floor(days / 7);
  const remainingDays = days % 7;
  if (!remainingDays) return `${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  if (!weeks) return `${days} days`;
  return `${weeks} weeks, ${remainingDays} days`;
};

const formatExercise = (exercise: WorkoutExercise) =>
  exercise.type === "timed"
    ? `${exercise.durationSeconds} sec × ${exercise.sets ?? 1} sets`
    : `${exercise.sets} sets × ${exercise.reps} reps${exercise.weight === undefined ? "" : ` · ${exercise.weight} kg`}`;

const WorkoutPlansPage = () => {
  const today = useMemo(() => localDate(), []);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [archivingPlanId, setArchivingPlanId] = useState<string | null>(null);
  const archivingPlanRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    const loadPlans = async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");
        const response = await fetch(
          `${API_BASE_URL}/workouts/plans${showArchived ? "?includeArchived=true" : ""}`,
          { credentials: "include", signal: controller.signal },
        );
        const data: PlansResponse = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load workout plans.");
        }
        if (isActive) setPlans(data.plans);
      } catch (error) {
        if (isActive && !controller.signal.aborted) {
          setErrorMessage(
            reportApiFailure(
              "Loading workout plans failed",
              error,
              "Unable to load workout plans. Please try again.",
            ),
          );
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    void loadPlans();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [showArchived]);

  const archivePlan = async (plan: WorkoutPlan) => {
    if (archivingPlanRef.current) return;
    const confirmed = window.confirm(
      `Delete "${plan.name}" from the regular plans list? Its plan versions and workout history will be preserved in archived plans.`,
    );
    if (!confirmed) return;

    archivingPlanRef.current = true;
    const previousPlans = plans;
    setArchivingPlanId(plan._id);
    setErrorMessage("");
    setNotice(`Archiving "${plan.name}"...`);
    setPlans((current) =>
      showArchived
        ? current.map((item) =>
            item._id === plan._id ? { ...item, status: "archived" } : item,
          )
        : current.filter((item) => item._id !== plan._id),
    );

    try {
      const response = await fetch(
        `${API_BASE_URL}/workouts/plans/${plan._id}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            date: today,
            timezoneOffset: new Date().getTimezoneOffset(),
          }),
        },
      );
      const data: {
        success: boolean;
        message?: string;
        plan: WorkoutPlan;
      } = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to archive this workout plan.");
      }
      setPlans((previous) =>
        showArchived
          ? previous.map((item) =>
              item._id === plan._id ? data.plan : item,
            )
          : previous.filter((item) => item._id !== plan._id),
      );
      setNotice(
        `"${plan.name}" was archived. Its versions and completion history are preserved.`,
      );
    } catch (error) {
      setPlans(previousPlans);
      setNotice("");
      setErrorMessage(
        reportApiFailure(
          "Archiving workout plan failed",
          error,
          "Unable to archive this workout plan. Please try again.",
        ),
      );
    } finally {
      archivingPlanRef.current = false;
      setArchivingPlanId(null);
    }
  };

  return (
    <main className={`${styles.plansPage} aurePage`}>
      <DashboardDate date={today} />
      <header className={`${styles.pageHeader} aureHeader`}>
        <Link className={styles.backLink} href="/dashboard/workout">
          <ArrowLeft aria-hidden="true" />
          Today&apos;s workout
        </Link>
        <div className={styles.pageTitleRow}>
          <div>
            <h1>Workout Plans</h1>
            <p>Your current and previous plans, with every saved exercise version.</p>
          </div>
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setShowArchived((current) => !current)}
              disabled={Boolean(archivingPlanId)}
            >
              {showArchived ? "Hide archived" : "Show archived"}
            </button>
          </div>
        </div>
      </header>

      {errorMessage && (
        <p role="alert" className={styles.errorMessage}>
          {errorMessage}
        </p>
      )}
      {notice && (
        <p role="status" className={styles.successMessage}>
          {notice}
        </p>
      )}

      {isLoading ? (
        <div className={styles.emptyPanel}>Loading workout plans...</div>
      ) : plans.length ? (
        <div className={styles.planList}>
          {plans.map((plan) => (
            <article className={styles.planCard} key={plan._id}>
              <header className={styles.planCardHeader}>
                <div>
                  <div className={styles.planTitleRow}>
                    <h2>{plan.name}</h2>
                    <span
                      className={`${styles.statusBadge} ${styles[`status${plan.status}`]}`}
                    >
                      {plan.status}
                    </span>
                  </div>
                  <p>
                    {formatDate(plan.startDate)} – {formatDate(plan.endDate)}
                    <span aria-hidden="true"> · </span>
                    {formatDuration(plan.durationDays)}
                    <span aria-hidden="true"> · </span>
                    {plan.completedWorkouts} workouts completed
                  </p>
                </div>
                {plan.status === "active" && (
                  <div className={styles.planActions}>
                    <Link
                      className={styles.secondaryButton}
                      href={`/dashboard/workout/plans/${plan._id}/edit`}
                    >
                      Edit plan
                      <ArrowRight aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => void archivePlan(plan)}
                      disabled={archivingPlanId === plan._id}
                      aria-label={`Delete ${plan.name}`}
                      title="Delete plan"
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                )}
                {plan.status !== "active" && plan.status !== "archived" && (
                  <div className={styles.planActions}>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => void archivePlan(plan)}
                      disabled={archivingPlanId === plan._id}
                      aria-label={`Delete ${plan.name}`}
                      title="Delete plan"
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                )}
              </header>

              <div className={styles.scheduleRow}>
                <strong>Training days</strong>
                <span>
                  {plan.trainingDays.map((day) => weekdays[day]).join(", ")}
                </span>
              </div>

              <div className={styles.versionList}>
                {plan.versions.map((version) => (
                  <details
                    className={styles.versionCard}
                    key={version.version}
                    open={
                      plan.status === "active" &&
                      version.version === plan.versions.length
                    }
                  >
                    <summary>
                      <span>
                        <strong>Version {version.version}</strong>
                        <small>Effective {formatDate(version.effectiveFrom)}</small>
                      </span>
                      <span>{version.exercises.length} exercises</span>
                    </summary>
                    <ul>
                      {version.exercises.map((exercise) => (
                        <li key={exercise.exerciseKey}>
                          <span>{exercise.name}</span>
                          <span>
                            {exercise.type === "timed" ? "Time-based" : "Rep-based"}
                            {" · "}
                            {formatExercise(exercise)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className={styles.emptyPanel}>
          <h2>{showArchived ? "No archived plans" : "No plans to show"}</h2>
          <p>
            {showArchived
              ? "Archived plans and their completion history will appear here."
              : "Create a plan or show archived plans to review previous workout history."}
          </p>
        </div>
      )}
      {!isLoading && (
        <div className={styles.bottomAction}>
          <Link
            className={styles.primaryButton}
            href="/dashboard/workout/plans/new"
          >
            <Plus aria-hidden="true" />
            Create New Plan
          </Link>
        </div>
      )}
    </main>
  );
};

export default WorkoutPlansPage;
