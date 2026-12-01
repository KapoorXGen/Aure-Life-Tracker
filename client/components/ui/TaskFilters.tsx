import styles from "./TaskFilters.module.css";

interface TaskFiltersProps {
  activeFilter: "Today" | "Upcoming" | "All Tasks";
  onFilterChange: (filter: "Today" | "Upcoming" | "All Tasks") => void;
}

const TaskFilters = ({ activeFilter, onFilterChange }: TaskFiltersProps) => {
  const filters = ["Today", "Upcoming", "All Tasks"] as const;

  return (
    <nav className={styles.filters}>
      {filters.map((filter) => (
        <button
          key={filter}
          type="button"
          className={activeFilter === filter ? styles.activeFilter : ""}
          onClick={() => onFilterChange(filter)}
        >
          {filter}
        </button>
      ))}
    </nav>
  );
};

export default TaskFilters;