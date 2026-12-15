"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Camera,
  Clock3,
  Flame,
  Info,
  LogOut,
  Pencil,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react";

import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import {
  type CurrentUser,
  getUserInitials,
  useCurrentUserContext,
} from "@/components/dashboard/CurrentUserContext";
import {
  STUDIES_STORAGE_KEY_PREFIX,
  emptyStudiesState,
  parseStudiesState,
  recordRatio,
} from "@/components/studies/utils";
import type {
  StudiesState,
  StudyDailyRecord,
} from "@/components/studies/types";
import styles from "./Profile.module.css";

interface MonthlySuccessRate {
  completed: number;
  total: number;
  percentage: number | null;
  monthLabel: string;
}

interface ApiResponse {
  success: boolean;
  message?: string;
}

interface TodoTask {
  sourceType?: string;
  repeat: "Once" | "Daily" | "Custom";
  dueDate: string;
  completed: boolean;
  completedDate?: string;
  completedDates?: string[];
  createdAt?: string;
}

interface WorkoutOverview extends ApiResponse {
  bars: Array<{
    date: string;
    isScheduled: boolean;
    completed: boolean;
  }>;
}

interface WaterOverview extends ApiResponse {
  bars: Array<{
    startDate: string;
    totalIntakeMl: number;
    totalTargetMl: number;
  }>;
}

interface NutritionOverview extends ApiResponse {
  goals: { calories: number } | null;
  bars: Array<{
    startDate: string;
    calories: number;
    goalCalories: number | null;
  }>;
}

const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const shiftDate = (value: string, days: number) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return localDate(date);
};

const getDatePart = (value: string) => {
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : localDate(date);
};

const addCompletion = (
  totals: { completed: number; total: number },
  completed: number | boolean,
) => {
  totals.total += 1;
  totals.completed += typeof completed === "boolean" ? Number(completed) : completed;
};

const getTaskCompletion = (
  tasks: TodoTask[],
  monthStart: string,
  today: string,
  totals: { completed: number; total: number },
) => {
  for (const task of tasks) {
    if (task.sourceType && task.sourceType !== "manual") continue;

    const taskCreated = task.createdAt ? getDatePart(task.createdAt) : monthStart;
    const firstScheduledDate =
      taskCreated > monthStart ? taskCreated : monthStart;
    const completionDates = new Set(task.completedDates ?? []);
    if (task.completedDate) completionDates.add(task.completedDate);

    if (task.repeat === "Daily") {
      for (
        let date = firstScheduledDate;
        date <= today;
        date = shiftDate(date, 1)
      ) {
        addCompletion(totals, completionDates.has(date));
      }
      continue;
    }

    const dueDate = task.dueDate || taskCreated;
    if (dueDate < monthStart || dueDate > today) continue;
    addCompletion(totals, completionDates.has(dueDate) || task.completed);
  }
};

const addStudyCompletion = (
  studies: StudiesState,
  monthStart: string,
  today: string,
  totals: { completed: number; total: number },
) => {
  const records = new Map<string, StudyDailyRecord>(
    studies.records.map((record) => [
      `${record.planId}:${record.taskId}:${record.date}`,
      record,
    ]),
  );

  for (const plan of studies.plans) {
    if (plan.status === "draft" || plan.status === "archived") continue;
    const firstDate = plan.startDate > monthStart ? plan.startDate : monthStart;
    const lastDate = plan.endDate < today ? plan.endDate : today;
    if (firstDate > lastDate) continue;

    for (let date = firstDate; date <= lastDate; date = shiftDate(date, 1)) {
      for (const task of plan.tasks) {
        const record = records.get(`${plan.id}:${task.id}:${date}`);
        addCompletion(totals, record ? recordRatio(record) : 0);
      }
    }
  }
};

const getAge = (dateOfBirth: string) => {
  if (!dateOfBirth) return null;

  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const today = new Date();
  let age = today.getFullYear() - year;

  if (
    today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day)
  ) {
    age -= 1;
  }

  return age >= 0 ? age : null;
};

const formatDateOfBirth = (dateOfBirth: string) => {
  if (!dateOfBirth) return "Not provided";

  const [year, month, day] = dateOfBirth.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const ProfilePage = () => {
  const router = useRouter();
  const userContext = useCurrentUserContext();
  const currentUser = userContext?.user ?? null;
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const savingProfileRef = useRef(false);
  const [profileError, setProfileError] = useState("");
  const [monthlySuccessRate, setMonthlySuccessRate] =
    useState<MonthlySuccessRate | null>(null);
  const [isLoadingSuccessRate, setIsLoadingSuccessRate] = useState(true);
  const [successRateError, setSuccessRateError] = useState("");
  const [editTitle, setEditTitle] = useState(currentUser?.title ?? "");
  const [editBio, setEditBio] = useState(currentUser?.bio ?? "");
  const [editDateOfBirth, setEditDateOfBirth] = useState(
    currentUser?.dateOfBirth ?? "",
  );
  const userName = currentUser?.fullName ?? "User";
  const userInitials = getUserInitials(userName);
  const title = currentUser?.title ?? "";
  const bio = currentUser?.bio ?? "";
  const dateOfBirth = currentUser?.dateOfBirth ?? "";
  const age = getAge(dateOfBirth);

  useEffect(() => {
    if (!currentUser?.id) return;
    const controller = new AbortController();
    let isActive = true;

    const loadMonthlySuccessRate = async () => {
      const today = localDate();
      const monthStart = `${today.slice(0, 7)}-01`;
      const timezoneOffset = new Date().getTimezoneOffset();

      try {
        setIsLoadingSuccessRate(true);
        setSuccessRateError("");

        const getData = async <T extends ApiResponse>(path: string) => {
          const response = await fetch(`${API_BASE_URL}${path}`, {
            credentials: "include",
            signal: controller.signal,
          });
          const data: T = await response.json();
          if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load monthly activity.");
          }
          return data;
        };

        const [todoData, workoutData, waterData, nutritionData] =
          await Promise.all([
            getData<ApiResponse & { tasks: TodoTask[] }>("/todos"),
            getData<WorkoutOverview>(
              `/workouts/overview?period=monthly&date=${today}&timezoneOffset=${timezoneOffset}`,
            ),
            getData<WaterOverview>(
              `/water/overview?period=monthly&date=${today}`,
            ),
            getData<NutritionOverview>(
              `/nutrition/overview?period=monthly&date=${today}`,
            ),
          ]);

        const totals = { completed: 0, total: 0 };
        getTaskCompletion(todoData.tasks, monthStart, today, totals);

        for (const day of workoutData.bars) {
          if (day.date <= today && day.isScheduled) {
            addCompletion(totals, day.completed);
          }
        }

        const savedStudies = window.localStorage.getItem(
          `${STUDIES_STORAGE_KEY_PREFIX}:${currentUser.id}`,
        );
        const studies =
          savedStudies === null
            ? emptyStudiesState()
            : parseStudiesState(savedStudies);
        addStudyCompletion(studies, monthStart, today, totals);

        for (const day of waterData.bars) {
          if (day.startDate <= today) {
            addCompletion(totals, day.totalIntakeMl >= day.totalTargetMl);
          }
        }

        if (nutritionData.goals && nutritionData.goals.calories > 0) {
          for (const day of nutritionData.bars) {
            if (day.startDate <= today && day.goalCalories !== null) {
              addCompletion(totals, day.calories >= day.goalCalories);
            }
          }
        }

        const percentage = totals.total
          ? Math.round((totals.completed / totals.total) * 100)
          : null;
        const monthLabel = new Date(`${monthStart}T00:00:00`).toLocaleDateString(
          "en-IN",
          { month: "long", year: "numeric" },
        );

        if (isActive && !controller.signal.aborted) {
          setMonthlySuccessRate({
            ...totals,
            percentage,
            monthLabel,
          });
        }
      } catch (error) {
        if (isActive) {
          setSuccessRateError(
            reportApiFailure(
              "Loading monthly success rate failed",
              error,
              "Unable to load this month's activity. Please refresh the page.",
            ),
          );
        }
      } finally {
        if (isActive) setIsLoadingSuccessRate(false);
      }
    };

    void loadMonthlySuccessRate();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [currentUser?.id]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setLogoutError("");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (response.status === 401) {
        router.replace("/");
        return;
      }

      const data: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to logout. Please try again.");
      }

      router.replace("/");
    } catch (error) {
      setLogoutError(
        reportApiFailure(
          "Logout failed",
          error,
          "Unable to log out right now. Please try again.",
        ),
      );
      setIsLoggingOut(false);
    }
  };

  const openProfileEditor = () => {
    setEditTitle(title);
    setEditBio(bio);
    setEditDateOfBirth(dateOfBirth);
    setProfileError("");
    setIsEditing(true);
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingProfileRef.current || !currentUser || !userContext) return;

    savingProfileRef.current = true;
    const previousUser = currentUser;
    const optimisticUser: CurrentUser = {
      ...currentUser,
      title: editTitle,
      bio: editBio,
      dateOfBirth: editDateOfBirth,
    };
    userContext.updateUser(optimisticUser);
    setIsEditing(false);
    setIsSavingProfile(true);
    setProfileError("");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          title: editTitle,
          bio: editBio,
          dateOfBirth: editDateOfBirth,
        }),
      });

      const data: {
        success?: boolean;
        message?: string;
        user?: CurrentUser;
      } = await response.json();

      if (!response.ok || data.success !== true) {
        throw new Error(data.message || "Unable to save profile changes.");
      }

      if (!data.user || !userContext) {
        throw new Error("Unable to load the updated profile.");
      }

      userContext.updateUser(data.user);
    } catch (error) {
      userContext.updateUser(previousUser);
      setIsEditing(true);
      setProfileError(
        reportApiFailure(
          "Profile update failed",
          error,
          "Unable to save your profile changes. Please try again.",
        ),
      );
    } finally {
      savingProfileRef.current = false;
      setIsSavingProfile(false);
    }
  };

  return (
    <main className={`${styles.page} aurePage`}>
      <header className={styles.topbar}>
        {logoutError && (
          <p className={styles.logoutError} role="alert">
            {logoutError}
          </p>
        )}
        {isSavingProfile && (
          <p role="status" aria-live="polite">
            Saving profile changes...
          </p>
        )}
        <button
          type="button"
          className={styles.logoutButton}
          onClick={handleLogout}
          disabled={isLoggingOut}
        >
          <LogOut aria-hidden="true" />
          <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
        </button>
      </header>

      <section className={`${styles.heading} aureHeading`}>
        <h1>Profile</h1>
        <p>Your overview, progress, and success insights based on your lifestyle data.</p>
      </section>

      <div className={styles.overviewGrid}>
        <section className={`${styles.card} ${styles.identityCard}`}>
          <div className={styles.avatarWrap}>
            <div className={styles.profileAvatar}>{userInitials}</div>
            <button
              type="button"
              className={styles.cameraButton}
              aria-label="Change profile photo"
            >
              <Camera aria-hidden="true" />
            </button>
          </div>
          <div className={styles.identityDivider} />
          <div className={styles.identityDetails}>
            <h2>{userName}</h2>
            <p className={`${styles.role} ${!title ? styles.emptyValue : ""}`}>
              {title || "Add your professional title"}
            </p>
            <p className={styles.identityAge}>
              {age === null ? "Age not provided" : `Age: ${age} years`}
            </p>
            <div className={styles.bio}>
              <h3>Bio</h3>
              <p className={!bio ? styles.emptyValue : undefined}>
                {bio || "Add a short bio about yourself"}
              </p>
            </div>
          </div>
        </section>

        <section className={`${styles.card} ${styles.successCard}`}>
          <header className={styles.cardHeading}>
            <div className={styles.cardTitle}>
              <TrendingUp aria-hidden="true" />
              <h2>Success Rate</h2>
            </div>
            <button
              type="button"
              className={styles.infoButton}
              aria-label="About success rate"
              title="Monthly completion across Todo, Workout, Studies, Water, and Nutrition. Goals are included when goal tracking is available."
            >
              <Info aria-hidden="true" />
            </button>
          </header>
          <div className={styles.successMetric}>
            <strong>
              {isLoadingSuccessRate
                ? "..."
                : monthlySuccessRate?.percentage === null ||
                    !monthlySuccessRate
                  ? "—"
                  : `${monthlySuccessRate.percentage}%`}
            </strong>
            {monthlySuccessRate?.percentage !== null &&
              monthlySuccessRate?.percentage !== undefined && (
                <span>
                  {monthlySuccessRate.percentage >= 80
                    ? "Great consistency"
                    : monthlySuccessRate.percentage >= 60
                      ? "Building consistency"
                      : "Room to grow"}
                </span>
              )}
          </div>
          <p aria-live="polite">
            {successRateError ||
              (isLoadingSuccessRate
                ? "Calculating your monthly activity..."
                : monthlySuccessRate?.percentage === null ||
                    !monthlySuccessRate
                  ? "No tracked activities scheduled yet this month."
                  : `${monthlySuccessRate.completed} of ${monthlySuccessRate.total} tracked completions this month (${monthlySuccessRate.monthLabel}). Updates as your activity changes.`)}
          </p>
        </section>

        <section className={`${styles.card} ${styles.personalCard}`}>
          <header className={styles.personalHeader}>
            <div className={styles.cardTitle}>
              <UserRound aria-hidden="true" />
              <h2>Personal Info</h2>
            </div>
            <button
              type="button"
              className={styles.editButton}
              onClick={openProfileEditor}
              disabled={isSavingProfile}
            >
              <Pencil aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          </header>
          <dl className={styles.infoList}>
            <div className={styles.infoRow}>
              <CalendarDays aria-hidden="true" />
              <dt>Date of Birth</dt>
              <dd className={!dateOfBirth ? styles.emptyValue : undefined}>
                {formatDateOfBirth(dateOfBirth)}
              </dd>
            </div>
            <div className={styles.infoRow}>
              <CalendarDays aria-hidden="true" />
              <dt>Age</dt>
              <dd className={age === null ? styles.emptyValue : undefined}>
                {age === null ? "Not provided" : `${age} years`}
              </dd>
            </div>
            <div className={styles.infoRow}>
              <Clock3 aria-hidden="true" />
              <dt>Time Zone</dt>
              <dd>Asia/Kolkata (GMT+5:30)</dd>
            </div>
          </dl>
        </section>

        <section className={`${styles.card} ${styles.streakCard}`}>
          <div className={styles.streakTitle}>
            <Flame aria-hidden="true" />
            <h2>Streak</h2>
          </div>
          <div className={styles.streakCount}>
            {currentUser?.currentStreak ?? 0} Days
          </div>
          <p>Your streak starts with your first completed habit.</p>
          <Flame className={styles.streakWatermark} aria-hidden="true" />
        </section>
      </div>

      {isEditing && (
        <div className={styles.modalBackdrop}>
          <section
            className={styles.editDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-title"
          >
            <header className={styles.dialogHeader}>
              <h2 id="edit-profile-title">Edit Profile</h2>
              <button
                type="button"
                className={styles.closeDialogButton}
                aria-label="Close profile editor"
                onClick={() => setIsEditing(false)}
                disabled={isSavingProfile}
              >
                <X aria-hidden="true" />
              </button>
            </header>

            <form className={styles.profileForm} onSubmit={handleSaveProfile}>
              <div className={styles.formField}>
                <label htmlFor="profile-title">Professional title</label>
                <input
                  id="profile-title"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. Software Developer"
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                />
              </div>

              <div className={styles.formField}>
                <label htmlFor="profile-bio">Bio</label>
                <textarea
                  id="profile-bio"
                  maxLength={500}
                  rows={4}
                  placeholder="Write a short bio about yourself"
                  value={editBio}
                  onChange={(event) => setEditBio(event.target.value)}
                />
              </div>

              <div className={styles.formField}>
                <label htmlFor="profile-date-of-birth">Date of birth</label>
                <input
                  id="profile-date-of-birth"
                  type="date"
                  value={editDateOfBirth}
                  onChange={(event) => setEditDateOfBirth(event.target.value)}
                />
              </div>

              {profileError && (
                <p className={styles.profileError} role="alert">
                  {profileError}
                </p>
              )}

              <footer className={styles.dialogActions}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setIsEditing(false)}
                  disabled={isSavingProfile}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.saveButton}
                  disabled={isSavingProfile}
                >
                  {isSavingProfile ? "Saving..." : "Save changes"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default ProfilePage;
