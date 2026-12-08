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
} from "lucide-react";

import styles from "./Profile.module.css";

const ProfilePage = () => {
  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <button type="button" className={styles.logoutButton}>
          <LogOut aria-hidden="true" />
          <span>Logout</span>
        </button>
      </header>

      <section className={styles.heading}>
        <h1>Profile</h1>
        <p>Your overview, progress, and success insights based on your lifestyle data.</p>
      </section>

      <div className={styles.overviewGrid}>
        <section className={`${styles.card} ${styles.identityCard}`}>
          <div className={styles.avatarWrap}>
            <div className={styles.profileAvatar}>OK</div>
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
            <h2>Om Kapoor</h2>
            <p className={styles.role}>Software Developer</p>
            <p className={styles.identityAge}>Age: 24 years</p>
            <div className={styles.bio}>
              <h3>Bio</h3>
              <p>
                Full Stack Developer passionate about building human-centered
                products, AI, and productivity tools.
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
            <button type="button" className={styles.editButton}>
              <Pencil aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          </header>
          <dl className={styles.infoList}>
            <div className={styles.infoRow}>
              <CalendarDays aria-hidden="true" />
              <dt>Date of Birth</dt>
              <dd>14 Apr 2002</dd>
            </div>
            <div className={styles.infoRow}>
              <CalendarDays aria-hidden="true" />
              <dt>Age</dt>
              <dd>24 years</dd>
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
          <div className={styles.streakCount}>12 Days</div>
          <p>Keep going! You’re building a great habit.</p>
          <Flame className={styles.streakWatermark} aria-hidden="true" />
        </section>
      </div>
    </main>
  );
};

export default ProfilePage;
