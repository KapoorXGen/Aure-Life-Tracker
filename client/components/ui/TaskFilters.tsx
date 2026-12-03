import styles from "./TaskFilters.module.css";

interface TaskFiltersProps {
  activeFilter: "Today" | "Upcoming";
  onFilterChange: (filter: "Today" | "Upcoming") => void;
}

const TaskFilters = ({ activeFilter, onFilterChange }: TaskFiltersProps) => {
  const filters = ["Today", "Upcoming"] as const;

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