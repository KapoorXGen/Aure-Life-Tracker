"use client";

import { useState } from "react";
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
import styles from "./Profile.module.css";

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
  const [profileError, setProfileError] = useState("");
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

      const data: { message?: string; user?: CurrentUser } =
        await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save profile changes.");
      }

      if (!data.user || !userContext) {
        throw new Error("Unable to load the updated profile.");
      }

      userContext.updateUser(data.user);
      setIsEditing(false);
    } catch (error) {
      setProfileError(
        reportApiFailure(
          "Profile update failed",
          error,
          "Unable to save your profile changes. Please try again.",
        ),
      );
    } finally {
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
            >
              <Info aria-hidden="true" />
            </button>
          </header>
          <div className={styles.successMetric}>
            <strong>78%</strong>
            <span>High Potential</span>
          </div>
          <p>
            Based on your habits, consistency, health, and planning, you have a
            78% chance of achieving your goals.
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
