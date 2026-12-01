import { Check, Square, Pencil, Trash2, type LucideIcon } from "lucide-react";

import styles from "./TaskItem.module.css";

interface TaskItemProps {
  id: number;
  title: string;
  category: string;
  time: string;
  completed: boolean;
  icon: LucideIcon;
  onToggle: (id: number) => void;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
}

const TaskItem = ({
  id,
  title,
  category,
  time,
  completed,
  icon: Icon,
  onToggle,
  onEdit,
  onDelete,
}: TaskItemProps) => {
  return (
    <article className={styles.taskItem}>
      {/* Completion Status */}
      <button
        type="button"
        className={styles.checkbox}
        aria-label={completed ? "Mark as incomplete" : "Mark as complete"}
        onClick={() => onToggle(id)}
      >
        {completed ? <Check /> : <Square />}
      </button>

      {/* Task Icon */}
      <Icon className={styles.taskIcon} />

      {/* Task Title */}
      <div className={styles.taskDetails}>
        <p className={completed ? styles.completedTask : styles.taskTitle}>
          {title}
        </p>
      </div>

      {/* Category */}
      <span
        className={`${styles.category} ${
          styles[`category${category.replace(/\s+/g, "") as string}`]
        }`}
      >
        {category}
      </span>

      {/* Edit and Delete */}
      <div className={styles.taskActions}>
        <button
          type="button"
          aria-label={`Edit ${title}`}
          onClick={() => onEdit(id)}
        >
          <Pencil />
        </button>

        <button
          type="button"
          aria-label={`Delete ${title}`}
          onClick={() => onDelete(id)}
        >
          <Trash2 />
        </button>
      </div>

      {/* Task Time */}
      <span className={styles.taskTime}>{time}</span>
    </article>
  );
};

export default TaskItem;
