"use client";

import { useEffect, useState } from "react";

import {
  Laptop,
  BookOpen,
  Code2,
  Dumbbell,
  Droplet,
  CalendarCheck,
  Plus,
  Ellipsis,
  type LucideIcon,
} from "lucide-react";

import styles from "./page.module.css";

import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";

import DashboardDate from "@/components/dashboard/DashboardDate";
import ProgressCircle from "../../../components/ui/ProgressCircle";
import TaskFilters from "../../../components/ui/TaskFilters";
import TaskItem from "../../../components/ui/TaskItem";
import AddTaskModal, {
  type TaskFormData,
} from "../../../components/ui/AddTaskModal";

interface Task {
  id: string;
  title: string;
  category: string;
  time: string;
  priority: number;
  icon: LucideIcon;
  completed: boolean;
  completedDate?: string;
  repeat: "Once" | "Daily" | "Custom";
  dueDate: string;
  sourceType: "manual" | "water" | "workout" | "nutrition";
}

interface ApiTask {
  _id: string;
  title: string;
  category: string;
  time?: string;
  priority: number;
  completed: boolean;
  completedDate?: string;
  repeat: "Once" | "Daily" | "Custom";
  dueDate: string;
  sourceType?: "manual" | "water" | "workout" | "nutrition";
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  tasks?: T[];
  task?: T;
}

type TaskFilter = "Today" | "Upcoming";

const categoryIcons: Record<string, LucideIcon> = {
  Work: Laptop,
  Study: BookOpen,
  Fitness: Dumbbell,
  Health: Droplet,
  DSA: BookOpen,
  Project: Code2,
  Planning: CalendarCheck,
  Other: Ellipsis,
};

const getLocalDate = (): string => {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const mapApiTask = (apiTask: ApiTask): Task => ({
  id: apiTask._id,
  title: apiTask.title,
  category: apiTask.category,
  time: apiTask.time || "—",
  priority: apiTask.priority,
  icon: categoryIcons[apiTask.category] ?? CalendarCheck,
  completed: apiTask.completed,
  completedDate: apiTask.completedDate || "",
  repeat: apiTask.repeat,
  dueDate: apiTask.dueDate || "",
  sourceType: apiTask.sourceType || "manual",
});

const TodoPage = () => {
  const [activeFilter, setActiveFilter] = useState<TaskFilter>("Today");
  const [taskList, setTaskList] = useState<Task[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const today = getLocalDate();

  // Fetch tasks from backend
  useEffect(() => {
    const fetchTasks = async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const response = await fetch(`${API_BASE_URL}/todos`, {
          method: "GET",
          credentials: "include",
        });

        const data: ApiResponse<ApiTask> = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message ||
              (response.status === 401
                ? "Please log in to access your tasks."
                : "Unable to fetch tasks."),
          );
        }

        setTaskList(
          (data.tasks ?? [])
            .map(mapApiTask)
            .sort((a, b) => b.priority - a.priority),
        );
      } catch (error) {
        setErrorMessage(
          reportApiFailure(
            "Loading tasks failed",
            error,
            "Unable to load your tasks. Please try again.",
          ),
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchTasks();
  }, []);

  // Check task completion
  const isTaskCompleted = (task: Task): boolean => {
    if (task.repeat === "Daily") {
      return task.completedDate === today;
    }

    return task.completed;
  };

  // Today's tasks
  const todayTasks = taskList
    .filter((task) => {
      if (task.sourceType === "workout") return task.dueDate === today;
      return task.repeat === "Daily" || !task.dueDate || task.dueDate <= today;
    })
    .sort((a, b) => b.priority - a.priority);

  // Upcoming tasks
  const upcomingTasks = taskList
    .filter((task) => {
      if (task.sourceType === "workout") return task.dueDate > today;
      return task.repeat === "Daily" || task.dueDate > today;
    })
    .sort((a, b) => b.priority - a.priority);

  const filteredTasks = activeFilter === "Today" ? todayTasks : upcomingTasks;

  // Progress calculations
  const totalTasks = todayTasks.length;

  const completedTasks = todayTasks.filter(isTaskCompleted).length;

  const progressPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const filteredCompletedTasks = filteredTasks.filter(isTaskCompleted).length;

  // Add task
  const handleAddTask = async (task: TaskFormData) => {
    try {
      setIsSaving(true);
      setErrorMessage("");

      const response = await fetch(`${API_BASE_URL}/todos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(task),
      });

      const data: ApiResponse<ApiTask> = await response.json();

      if (!response.ok || !data.task) {
        throw new Error(data.message || "Unable to create task.");
      }

      const newTask = mapApiTask(data.task);

      setTaskList((previousTasks) =>
        [...previousTasks, newTask].sort((a, b) => b.priority - a.priority),
      );

      setIsModalOpen(false);
    } catch (error) {
      setErrorMessage(
        reportApiFailure(
          "Creating task failed",
          error,
          "Unable to create this task. Please try again.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle task completion
  const handleToggleTask = async (id: string) => {
    const selectedTask = taskList.find((task) => task.id === id);

    if (!selectedTask || selectedTask.sourceType !== "manual") return;

    const nextCompleted = !isTaskCompleted(selectedTask);

    try {
      setErrorMessage("");

      const response = await fetch(`${API_BASE_URL}/todos/${id}/toggle`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          completed: nextCompleted,
          date: today,
        }),
      });

      const data: ApiResponse<ApiTask> = await response.json();

      if (!response.ok || !data.task) {
        throw new Error(data.message || "Unable to update task completion.");
      }

      const updatedTask = mapApiTask(data.task);

      setTaskList((previousTasks) =>
        previousTasks.map((task) => (task.id === id ? updatedTask : task)),
      );
    } catch (error) {
      setErrorMessage(
        reportApiFailure(
          "Updating task completion failed",
          error,
          "Unable to update this task. Please try again.",
        ),
      );
    }
  };

  // Delete task
  const handleDeleteTask = async (id: string) => {
    try {
      setErrorMessage("");

      const response = await fetch(`${API_BASE_URL}/todos/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data: ApiResponse<ApiTask> = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete task.");
      }

      setTaskList((previousTasks) =>
        previousTasks.filter((task) => task.id !== id),
      );
    } catch (error) {
      setErrorMessage(
        reportApiFailure(
          "Deleting task failed",
          error,
          "Unable to delete this task. Please try again.",
        ),
      );
    }
  };

  // Select task for editing
  const handleEditTask = (id: string) => {
    const selectedTask = taskList.find((task) => task.id === id);

    if (!selectedTask || selectedTask.sourceType !== "manual") return;

    setEditingTask(selectedTask);
    setIsModalOpen(true);
  };

  // Update task
  const handleUpdateTask = async (updatedTask: TaskFormData) => {
    if (!editingTask) return;

    try {
      setIsSaving(true);
      setErrorMessage("");

      const response = await fetch(`${API_BASE_URL}/todos/${editingTask.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(updatedTask),
      });

      const data: ApiResponse<ApiTask> = await response.json();

      if (!response.ok || !data.task) {
        throw new Error(data.message || "Unable to update task.");
      }

      const updated = mapApiTask(data.task);

      setTaskList((previousTasks) =>
        previousTasks
          .map((task) => (task.id === updated.id ? updated : task))
          .sort((a, b) => b.priority - a.priority),
      );

      setEditingTask(null);
      setIsModalOpen(false);
    } catch (error) {
      setErrorMessage(
        reportApiFailure(
          "Updating task failed",
          error,
          "Unable to save this task. Please try again.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Close modal
  const handleCloseModal = () => {
    if (isSaving) return;

    setIsModalOpen(false);
    setEditingTask(null);
  };

  return (
    <main className={styles.todoPage}>
      <section className={styles.overview}>
        <div className={styles.pageHeading}>
          <h1>Today&apos;s Tasks</h1>

          <p className={styles.subtitle}>
            Stay focused. Get the important things done.
          </p>

          <span className={styles.headingAccent} />
        </div>

        <div className={styles.overviewRight}>
          <DashboardDate date={today} />
          <div className={styles.progressCard}>
            <ProgressCircle completed={completedTasks} total={totalTasks} />

            <div className={styles.progressInfo}>
              <h2>Today&apos;s Progress</h2>

              <p>
                {completedTasks} of {totalTasks} tasks completed
              </p>
            </div>

            <div className={styles.progressPercentage}>
              <h2>{progressPercentage}%</h2>
              <p>Done</p>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.toolbar}>
        <TaskFilters
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
        />

        <button
          type="button"
          className={styles.addTaskButton}
          onClick={() => {
            setEditingTask(null);
            setIsModalOpen(true);
          }}
        >
          <Plus />
          <span>Add Task</span>
        </button>
      </section>

      <section className={styles.taskSection}>
        <div className={styles.taskHeader}>
          <h2>
            {activeFilter === "Today" ? "Today's Tasks" : "Upcoming Tasks"}

            <span> ({filteredTasks.length})</span>
          </h2>

          {activeFilter === "Today" && (
            <p>{filteredCompletedTasks} completed</p>
          )}
        </div>

        {errorMessage && (
          <p role="alert" className={styles.emptyState}>
            {errorMessage}
          </p>
        )}

        <div className={styles.taskList}>
          {isLoading ? (
            <div className={styles.emptyState}>
              <h3>Loading tasks...</h3>
            </div>
          ) : filteredTasks.length > 0 ? (
            filteredTasks.map((task) => {
              const isModuleTask = task.sourceType !== "manual";

              return (
                <TaskItem
                  key={task.id}
                  id={task.id}
                  title={task.title}
                  category={task.category}
                  time={task.time}
                  completed={isTaskCompleted(task)}
                  icon={task.icon}
                  showCheckbox={activeFilter === "Today"}
                  readOnly={
                    isModuleTask ||
                    (activeFilter === "Upcoming" && task.repeat === "Daily")
                  }
                  onToggle={handleToggleTask}
                  onEdit={handleEditTask}
                  onDelete={handleDeleteTask}
                />
              );
            })
          ) : (
            <div className={styles.emptyState}>
              <h3>No tasks found</h3>

              <p>
                {activeFilter === "Today"
                  ? "You're all caught up for today."
                  : "You don't have any upcoming tasks."}
              </p>
            </div>
          )}
        </div>
      </section>

      {isModalOpen && (
        <AddTaskModal
          key={editingTask?.id ?? "new-task"}
          onClose={handleCloseModal}
          initialTask={editingTask}
          onSubmit={editingTask ? handleUpdateTask : handleAddTask}
        />
      )}
    </main>
  );
};

export default TodoPage;