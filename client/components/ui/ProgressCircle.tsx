import styles from "./ProgressCircle.module.css";

interface ProgressCircleProps {
  completed: number;
  total: number;
}

const ProgressCircle = ({ completed, total }: ProgressCircleProps) => {
  const circumference = 264;
  const percentage = total === 0 ? 0 : Math.min(completed / total, 1);

  const strokeOffset = circumference * (1 - percentage);

  return (
    <div className={styles.progressRing}>
      <svg viewBox="0 0 100 100">
        <circle className={styles.progressTrack} cx="50" cy="50" r="42" />

        <circle
          className={styles.progressValue}
          cx="50"
          cy="50"
          r="42"
          strokeDasharray={circumference}
          strokeDashoffset={strokeOffset}
        />
      </svg>

      <span className={styles.progressCount}>
        {completed} / {total}
      </span>
    </div>
  );
};

export default ProgressCircle;