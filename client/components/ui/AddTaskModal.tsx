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
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (task: TaskFormData) => void;
}

const AddTaskModal = ({ isOpen, onClose, onSubmit }: AddTaskModalProps) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState(5);
  const [repeat, setRepeat] = useState<"Once" | "Daily" | "Custom">("Once");
  const [dueDate, setDueDate] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    onSubmit({
      title,
      category,
      priority,
      repeat,
      dueDate,
    });

    setTitle("");
    setCategory("");
    setPriority(5);
    setRepeat("Once");
    setDueDate("");
  };

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2>Add New Task</h2>
          <button type="button" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.formGroup}>
            <label htmlFor="taskTitle">Task Title</label>
            <input
              id="taskTitle"
              type="text"
              placeholder="Enter task title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="taskCategory">Category</label>
              <select
                id="taskCategory"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
              >
                <option value="">Select category</option>
                <option value="Work">Work</option>
                <option value="Study">Study</option>
                <option value="Fitness">Fitness</option>
                <option value="Health">Health</option>
                <option value="DSA">DSA</option>
                <option value="Project">Project</option>
                <option value="Planning">Planning</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="taskPriority">Priority</label>
              <input
                id="taskPriority"
                type="number"
                min="1"
                value={priority}
                onChange={(event) => setPriority(Number(event.target.value))}
                required
              />
            </div>
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="taskRepeat">Repeat</label>
              <select
                id="taskRepeat"
                value={repeat}
                onChange={(event) =>
                  setRepeat(event.target.value as "Once" | "Daily" | "Custom")
                }
              >
                <option value="Once">Once</option>
                <option value="Daily">Daily</option>
                <option value="Custom">Custom</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="taskDueDate">Due Date</label>
              <input
                id="taskDueDate"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                required
              />
            </div>
          </div>

          <div className={styles.modalActions}>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit">Add Task</button>
          </div>

          <p className={styles.fieldNote}>
            Higher priority numbers appear closer to the top of your task list.
          </p>
        </form>
      </div>
    </div>
  );
};

export default AddTaskModal;
