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
} from "lucide-react";

import styles from "./page.module.css";

import ProgressCircle from "../../../components/ui/ProgressCircle";
import TaskFilters from "../../../components/ui/TaskFilters";
import TaskItem from "../../../components/ui/TaskItem";
import AddTaskModal from "../../../components/ui/AddTaskModal";

// Sample Todo Data
const tasks = [
  {
    id: 1,
    title: "Finish AURE dashboard module",
    category: "Work",
    time: "10:00 AM",
    priority: 8,
    icon: Laptop,
    completed: true,
  },
  {
    id: 2,
    title: "Revise COA — Module 1",
    category: "Study",
    time: "11:30 AM",
    priority: 7,
    icon: BookOpen,
    completed: true,
  },
  {
    id: 3,
    title: "Push changes to GitHub",
    category: "Work",
    time: "01:00 PM",
    priority: 6,
    icon: Code2,
    completed: true,
  },
  {
    id: 4,
    title: "Workout — Pull",
    category: "Fitness",
    time: "04:00 PM",
    priority: 5,
    icon: Dumbbell,
    completed: true,
  },
  {
    id: 5,
    title: "Hit 3L water intake",
    category: "Health",
    time: "—",
    priority: 4,
    icon: Droplet,
    completed: true,
  },
  {
    id: 6,
    title: "Solve 10 LeetCode questions",
    category: "DSA",
    time: "07:00 PM",
    priority: 9,
    icon: BookOpen,
    completed: false,
  },
  {
    id: 7,
    title: "Prepare Gnani AI demo (v1)",
    category: "Project",
    time: "09:00 PM",
    priority: 3,
    icon: Laptop,
    completed: false,
  },
  {
    id: 8,
    title: "Plan tomorrow's schedule",
    category: "Planning",
    time: "10:00 PM",
    priority: 2,
    icon: CalendarCheck,
    completed: false,
  },
];

const TodoPage = () => {
  const [activeFilter, setActiveFilter] = useState<
    "Today" | "Upcoming" | "All Tasks"
  >("Today");
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <main className={styles.todoPage}>
      {/* Page Heading and Progress */}
      <section className={styles.overview}>
        <div className={styles.pageHeading}>
          <p className={styles.date}>MON, 30 NOV 2026</p>

          <h1>Today's Tasks</h1>

          <p className={styles.subtitle}>
            Stay focused. Get the important things done.
          </p>

          <span className={styles.headingAccent}></span>
        </div>

        {/* Progress Summary */}
        <div className={styles.progressCard}>
          <ProgressCircle completed={5} total={8} />

          <div className={styles.progressInfo}>
            <h2>Today's Progress</h2>
            <p>5 of 8 tasks completed</p>
          </div>

          <div className={styles.progressPercentage}>
            <h2>62%</h2>
            <p>Done</p>
          </div>
        </div>
      </section>

      {/* Filters and Add Task */}
      <section className={styles.toolbar}>
        <TaskFilters
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
        />

        <button
          type="button"
          className={styles.addTaskButton}
          onClick={() => setIsModalOpen(true)}
        >
          <Plus />
          <span>Add Task</span>
        </button>
      </section>

      {/* Task List */}
      <section className={styles.taskSection}>
        <div className={styles.taskHeader}>
          <h2>
            Today's Tasks <span>(8)</span>
          </h2>

          <p>5 completed</p>
        </div>

        <div className={styles.taskList}>
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              id={task.id}
              title={task.title}
              category={task.category}
              time={task.time}
              completed={task.completed}
              icon={task.icon}
              onToggle={(id) => console.log("Toggle task:", id)}
              onEdit={(id) => console.log("Edit task:", id)}
              onDelete={(id) => console.log("Delete task:", id)}
            />
          ))}
        </div>
      </section>
      <AddTaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={(task) => {
          console.log("New Task:", task);
          setIsModalOpen(false);
        }}
      />
    </main>
  );
};

export default TodoPage;
