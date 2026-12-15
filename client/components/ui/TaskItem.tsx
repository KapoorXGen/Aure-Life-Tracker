import { Check, Pencil, Trash2, type LucideIcon } from "lucide-react";

import styles from "./TaskItem.module.css";

interface TaskItemProps {
  id: string;
  title: string;
  category: string;
  time: string;
  completed: boolean;
  icon: LucideIcon;
  showCheckbox?: boolean;
  readOnly?: boolean;
  isPending?: boolean;
  onToggle: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

const TaskItem = ({
  id,
  title,
  category,
  time,
  completed,
  icon: Icon,
  showCheckbox = true,
  readOnly = false,
  isPending = false,
  onToggle,
  onEdit,
  onDelete,
}: TaskItemProps) => {
  const showCompletedStyle = completed && showCheckbox;

  return (
    <article className={styles.taskItem} aria-busy={isPending}>
      {showCheckbox && (
        <button
          type="button"
          className={`${styles.checkbox} ${
            completed ? styles.checkboxCompleted : ""
          }`}
          aria-label={completed ? "Mark as incomplete" : "Mark as complete"}
          aria-pressed={completed}
          onClick={() => onToggle(id)}
          disabled={readOnly || isPending}
        >
          {completed && <Check />}
        </button>
      )}

      <Icon className={styles.taskIcon} />

      <div className={styles.taskDetails}>
        <p
          className={
            showCompletedStyle ? styles.completedTask : styles.taskTitle
          }
        >
          {title}
        </p>
      </div>

      <span
        className={`${styles.category} ${
          styles[`category${category.replace(/\s+/g, "")}`]
        }`}
      >
        {category}
      </span>

      {!readOnly && (
        <div className={styles.taskActions}>
          <button
            type="button"
            aria-label={`Edit ${title}`}
            onClick={() => onEdit(id)}
            disabled={isPending}
          >
            <Pencil />
          </button>

          <button
            type="button"
            className={styles.deleteAction}
            aria-label={`Delete ${title}`}
            onClick={() => onDelete(id)}
            disabled={isPending}
          >
            <Trash2 />
          </button>
        </div>
      )}

      <span className={styles.taskTime}>{time}</span>
    </article>
  );
};

export default TaskItem;