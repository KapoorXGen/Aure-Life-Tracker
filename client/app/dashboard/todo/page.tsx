import {
    Laptop,
    BookOpen,
    Code2,
    Dumbbell,
    Droplet,
    CalendarCheck,
    Plus,
    Pencil,
    Trash2,
    Check,
    Square,
} from "lucide-react";

import styles from "./page.module.css";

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
                                strokeDashoffset="100"
                            />
                        </svg>

                        <span className={styles.progressCount}>
                            5 / 8
                        </span>
                    </div>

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

                <nav className={styles.filters}>
                    <button
                        type="button"
                        className={styles.activeFilter}
                    >
                        Today
                    </button>

                    <button type="button">
                        Upcoming
                    </button>

                    <button type="button">
                        All Tasks
                    </button>
                </nav>

                <button
                    type="button"
                    className={styles.addTaskButton}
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

                    {tasks.map((task) => {
                        const Icon = task.icon;

                        return (
                            <article
                                className={styles.taskItem}
                                key={task.id}
                            >

                                {/* Completion Status */}
                                <button
                                    type="button"
                                    className={styles.checkbox}
                                    aria-label={
                                        task.completed
                                            ? "Completed task"
                                            : "Incomplete task"
                                    }
                                >
                                    {task.completed ? (
                                        <Check />
                                    ) : (
                                        <Square />
                                    )}
                                </button>

                                {/* Task Icon */}
                                <Icon className={styles.taskIcon} />

                                {/* Task Title */}
                                <div className={styles.taskDetails}>
                                    <p
                                        className={
                                            task.completed
                                                ? styles.completedTask
                                                : styles.taskTitle
                                        }
                                    >
                                        {task.title}
                                    </p>
                                </div>

                                {/* Category */}
                                <span
                                    className={`${styles.category} ${
                                        styles[
                                            `category${task.category.replace(
                                                /\s+/g,
                                                ""
                                            )}` as keyof typeof styles
                                        ]
                                    }`}
                                >
                                    {task.category}
                                </span>

                                {/* Edit and Delete */}
                                <div className={styles.taskActions}>
                                    <button
                                        type="button"
                                        aria-label={`Edit ${task.title}`}
                                    >
                                        <Pencil />
                                    </button>

                                    <button
                                        type="button"
                                        aria-label={`Delete ${task.title}`}
                                    >
                                        <Trash2 />
                                    </button>
                                </div>

                                {/* Task Time */}
                                <span className={styles.taskTime}>
                                    {task.time}
                                </span>

                            </article>
                        );
                    })}

                </div>
            </section>

        </main>
    );
};

export default TodoPage;