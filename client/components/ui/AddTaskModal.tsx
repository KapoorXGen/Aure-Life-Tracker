import { useState, type FormEvent } from "react";
import styles from "./AddTaskModal.module.css";

export interface TaskFormData {
  title: string;
  category: string;
  priority: number;
  repeat: "Once" | "Daily" | "Custom";
  dueDate: string;
}

interface AddTaskModalProps {
  onClose: () => void;
  onSubmit: (task: TaskFormData) => void;
  initialTask?: TaskFormData | null;
  isSaving?: boolean;
  errorMessage?: string;
}

const AddTaskModal = ({
  onClose,
  onSubmit,
  initialTask = null,
  isSaving = false,
  errorMessage = "",
}: AddTaskModalProps) => {
  const [title, setTitle] = useState(initialTask?.title ?? "");
  const [category, setCategory] = useState(initialTask?.category ?? "");
  const [priority, setPriority] = useState(
    String(initialTask?.priority ?? 1),
  );
  const [repeat, setRepeat] = useState<"Once" | "Daily" | "Custom">(
    initialTask?.repeat ?? "Once",
  );
  const [dueDate, setDueDate] = useState(initialTask?.dueDate ?? "");

  // Handle repeat selection
  const handleRepeatChange = (value: "Once" | "Daily" | "Custom") => {
    setRepeat(value);

    if (value === "Daily") {
      setDueDate("");
    }
  };

  // Handle due date selection
  const handleDueDateChange = (value: string) => {
    setDueDate(value);

    if (value) {
      setRepeat("Custom");
    } else if (repeat === "Custom") {
      setRepeat("Once");
    }
  };

  // Handle priority input
  const handlePriorityChange = (value: string) => {
    if (/^\d*$/.test(value)) {
      setPriority(value);
    }
  };

  // Submit Task
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const numericPriority = Number(priority);

    // Validate priority
    if (
      priority.trim() === "" ||
      !/^\d+$/.test(priority) ||
      !Number.isSafeInteger(numericPriority) ||
      numericPriority < 1
    ) {
      return;
    }

    onSubmit({
      title: title.trim(),
      category,
      priority: numericPriority,
      repeat,
      dueDate,
    });
  };

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal}>
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <h2>{initialTask ? "Edit Task" : "Add New Task"}</h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            disabled={isSaving}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Task Title */}
          <div className={styles.formGroup}>
            <label htmlFor="taskTitle">Task Title</label>

            <input
              id="taskTitle"
              type="text"
              placeholder="Enter task title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              disabled={isSaving}
            />
          </div>

          {/* Category and Priority */}
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="taskCategory">Category</label>

              <select
                className="appDropdown"
                id="taskCategory"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
                disabled={isSaving}
              >
                <option value="">Select category</option>
                <option value="Work">Work</option>
                <option value="Study">Study</option>
                <option value="Fitness">Fitness</option>
                <option value="Health">Health</option>
                <option value="DSA">DSA</option>
                <option value="Project">Project</option>
                <option value="Planning">Planning</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="taskPriority">Priority</label>

              <input
                id="taskPriority"
                type="text"
                inputMode="numeric"
                value={priority}
                onChange={(event) => handlePriorityChange(event.target.value)}
                required
                disabled={isSaving}
              />
            </div>
          </div>

          {/* Repeat and Due Date */}
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="taskRepeat">Repeat</label>

              <select
                className="appDropdown"
                id="taskRepeat"
                value={repeat}
                onChange={(event) =>
                  handleRepeatChange(
                    event.target.value as "Once" | "Daily" | "Custom",
                  )
                }
                disabled={isSaving}
              >
                <option value="Once">Once</option>
                <option value="Daily">Daily</option>
                <option value="Custom">Custom</option>
              </select>
            </div>

            {repeat !== "Daily" && (
              <div className={styles.formGroup}>
                <label htmlFor="taskDueDate">Due Date</label>

                <input
                  id="taskDueDate"
                  type="date"
                  value={dueDate}
                  onChange={(event) => handleDueDateChange(event.target.value)}
                  required={repeat === "Custom"}
                  disabled={isSaving}
                />
              </div>
            )}
          </div>

          {errorMessage && (
            <p role="alert" className={styles.errorMessage}>
              {errorMessage}
            </p>
          )}

          {/* Modal Actions */}
          <div className={styles.modalActions}>
            <button type="button" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>

            <button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : initialTask
                  ? "Save Changes"
                  : "Add Task"}
            </button>
          </div>

          {/* Priority Note */}
          <p className={styles.fieldNote}>
            Higher priority numbers appear closer to the top of your task list.
          </p>
        </form>
      </div>
    </div>
  );
};

export default AddTaskModal;