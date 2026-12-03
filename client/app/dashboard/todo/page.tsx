"use client";

import { useState } from "react";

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

import ProgressCircle from "../../../components/ui/ProgressCircle";
import TaskFilters from "../../../components/ui/TaskFilters";
import TaskItem from "../../../components/ui/TaskItem";
import AddTaskModal, {
  type TaskFormData,
} from "../../../components/ui/AddTaskModal";

interface Task {
  id: number;
  title: string;
  category: string;
  time: string;
  priority: number;
  icon: LucideIcon;
  completed: boolean;
  completedDate?: string;
  repeat: "Once" | "Daily" | "Custom";
  dueDate: string;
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

const initialTasks: Task[] = [
  {
    id: 1,
    title: "Finish AURE dashboard module",
    category: "Work",
    time: "10:00 AM",
    priority: 8,
    icon: Laptop,
    completed: true,
    repeat: "Once",
    dueDate: "",
  },
];

const getLocalDate = (): string => {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getFormattedDate = (): string => {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(new Date())
    .toUpperCase();
};

const TodoPage = () => {
  const [activeFilter, setActiveFilter] = useState<TaskFilter>("Today");
  const [taskList, setTaskList] = useState<Task[]>(initialTasks);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const today = getLocalDate();

  const isTaskCompleted = (task: Task): boolean => {
    if (task.repeat === "Daily") {
      return task.completedDate === today;
    }

    return task.completed;
  };

  const todayTasks = taskList
    .filter((task) => {
      return task.repeat === "Daily" || !task.dueDate || task.dueDate <= today;
    })
    .sort((a, b) => b.priority - a.priority);

  const upcomingTasks = taskList
    .filter((task) => {
      return task.repeat === "Daily" || task.dueDate > today;
    })
    .sort((a, b) => b.priority - a.priority);

  const filteredTasks = activeFilter === "Today" ? todayTasks : upcomingTasks;

  const totalTasks = todayTasks.length;

  const completedTasks = todayTasks.filter(isTaskCompleted).length;

  const progressPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const filteredCompletedTasks = filteredTasks.filter(isTaskCompleted).length;

  const handleAddTask = (task: TaskFormData) => {
    const newTask: Task = {
      id: Date.now(),
      title: task.title,
      category: task.category,
      time: "—",
      priority: task.priority,
      icon: categoryIcons[task.category] ?? CalendarCheck,
      completed: false,
      repeat: task.repeat,
      dueDate: task.dueDate,
    };

    setTaskList((previousTasks) =>
      [...previousTasks, newTask].sort((a, b) => b.priority - a.priority),
    );

    setIsModalOpen(false);
  };

  const handleToggleTask = (id: number) => {
    setTaskList((previousTasks) =>
      previousTasks.map((task) => {
        if (task.id !== id) return task;

        if (task.repeat === "Daily") {
          return {
            ...task,
            completedDate: isTaskCompleted(task) ? "" : today,
          };
        }

        return {
          ...task,
          completed: !task.completed,
        };
      }),
    );
  };

  const handleDeleteTask = (id: number) => {
    setTaskList((previousTasks) =>
      previousTasks.filter((task) => task.id !== id),
    );
  };

  const handleEditTask = (id: number) => {
    const selectedTask = taskList.find((task) => task.id === id);

    if (!selectedTask) return;

    setEditingTask(selectedTask);
    setIsModalOpen(true);
  };

  const handleUpdateTask = (updatedTask: TaskFormData) => {
    if (!editingTask) return;

    setTaskList((previousTasks) =>
      previousTasks
        .map((task) =>
          task.id === editingTask.id
            ? {
                ...task,
                ...updatedTask,
                icon: categoryIcons[updatedTask.category] ?? CalendarCheck,
                completedDate:
                  updatedTask.repeat === "Daily"
                    ? task.completedDate
                    : undefined,
              }
            : task,
        )
        .sort((a, b) => b.priority - a.priority),
    );

    setEditingTask(null);
    setIsModalOpen(false);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
  };

  return (
    <main className={styles.todoPage}>
      <section className={styles.overview}>
        <div className={styles.pageHeading}>
          <p className={styles.date}>{getFormattedDate()}</p>

          <h1>Today's Tasks</h1>

          <p className={styles.subtitle}>
            Stay focused. Get the important things done.
          </p>

          <span className={styles.headingAccent} />
        </div>

        <div className={styles.progressCard}>
          <ProgressCircle completed={completedTasks} total={totalTasks} />

          <div className={styles.progressInfo}>
            <h2>Today's Progress</h2>

            <p>
              {completedTasks} of {totalTasks} tasks completed
            </p>
          </div>

          <div className={styles.progressPercentage}>
            <h2>{progressPercentage}%</h2>
            <p>Done</p>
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

        <div className={styles.taskList}>
          {filteredTasks.length > 0 ? (
            filteredTasks.map((task) => (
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
                  activeFilter === "Upcoming" && task.repeat === "Daily"
                }
                onToggle={handleToggleTask}
                onEdit={handleEditTask}
                onDelete={handleDeleteTask}
              />
            ))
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

      <AddTaskModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        initialTask={editingTask}
        onSubmit={editingTask ? handleUpdateTask : handleAddTask}
      />
    </main>
  );
};

export default TodoPage;