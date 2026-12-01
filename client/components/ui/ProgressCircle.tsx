import styles from "./ProgressCircle.module.css";

interface ProgressCircleProps {
    completed: number;
    total: number;
}

const ProgressCircle = ({ completed, total }: ProgressCircleProps) => {
    return (
        <div className={styles.progressRing}>
            <svg viewBox="0 0 100 100">
                <circle
                    className={styles.progressTrack}
                    cx="50"
                    cy="50"
                    r="42"
                />

                <circle
                    className={styles.progressValue}
                    cx="50"
                    cy="50"
                    r="42"
                    strokeDasharray="264"
                    strokeDashoffset={264 - (completed / total) * 264}
                />
            </svg>

            <span className={styles.progressCount}>
                {completed} / {total}
            </span>
        </div>
    );
};

export default ProgressCircle;