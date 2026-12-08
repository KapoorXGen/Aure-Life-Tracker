import styles from "./DashboardDate.module.css";

interface DashboardDateProps {
  date: string;
}

const DashboardDate = ({ date }: DashboardDateProps) => (
  <time className={styles.date} dateTime={date}>
    {new Date(`${date}T00:00:00`)
      .toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      .toUpperCase()}
  </time>
);

export default DashboardDate;
