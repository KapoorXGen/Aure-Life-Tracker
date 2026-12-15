"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";

import type {
  MeasurementUnit,
  StudyPlan,
  StudySubTask,
  StudyTask,
} from "./types";
import {
  addDays,
  createId,
  daysBetween,
  localDate,
  measurementOptions,
} from "./utils";
import styles from "./StudiesEditorModal.module.css";

export interface StudyPlanDraft {
  name: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  tasks: StudyTask[];
}

interface StudiesEditorModalProps {
  mode: "create-plan" | "edit-plan" | "edit-task";
  plan?: StudyPlan;
  task?: StudyTask;
  onClose: () => void;
  onSavePlan?: (draft: StudyPlanDraft, activate: boolean) => void;
  onSaveTask?: (task: StudyTask) => void;
}

const blankTask = (): StudyTask => ({
  id: createId(),
  name: "",
  description: "",
  target: 1,
  unit: "questions",
  subItems: [],
});

const blankSubTask = (): StudySubTask => ({
  id: createId(),
  name: "",
  target: 1,
  unit: "questions",
});

const isValidTask = (task: StudyTask) => {
  if (!task.name.trim()) return false;
  if (task.subItems.length) {
    return task.subItems.every(
      (item) =>
        item.name.trim() &&
        Number.isFinite(item.target) &&
        item.target > 0 &&
        (item.unit !== "custom" || Boolean(item.customUnit?.trim())),
    );
  }
  return (
    Number.isFinite(task.target) &&
    task.target > 0 &&
    (task.unit !== "custom" || Boolean(task.customUnit?.trim()))
  );
};

const StudiesEditorModal = ({
  mode,
  plan,
  task,
  onClose,
  onSavePlan,
  onSaveTask,
}: StudiesEditorModalProps) => {
  const isTaskEditor = mode === "edit-task";
  const [name, setName] = useState(plan?.name ?? "");
  const [startDate, setStartDate] = useState(plan?.startDate ?? localDate());
  const [dateMode, setDateMode] = useState<"duration" | "end-date">("duration");
  const [durationDays, setDurationDays] = useState(
    String(plan?.durationDays ?? 30),
  );
  const [endDateInput, setEndDateInput] = useState(
    plan?.endDate ?? addDays(localDate(), 29),
  );
  const [activateOnCreate, setActivateOnCreate] = useState(true);
  const [tasks, setTasks] = useState<StudyTask[]>(
    plan?.tasks ?? (task ? [{ ...task, subItems: [...task.subItems] }] : []),
  );
  const [formError, setFormError] = useState("");

  const resolvedEndDate =
    dateMode === "duration"
      ? Number.isInteger(Number(durationDays)) &&
        Number(durationDays) > 0 &&
        Number(durationDays) <= 3650
        ? addDays(startDate, Number(durationDays) - 1)
        : ""
      : endDateInput;

  const updateTask = (
    taskIndex: number,
    field: keyof StudyTask,
    value: string | number,
  ) => {
    setTasks((current) =>
      current.map((item, index) =>
        index === taskIndex ? { ...item, [field]: value } : item,
      ),
    );
  };

  const updateSubTask = (
    taskIndex: number,
    subTaskIndex: number,
    field: keyof StudySubTask,
    value: string | number,
  ) => {
    setTasks((current) =>
      current.map((item, index) =>
        index === taskIndex
          ? {
              ...item,
              subItems: item.subItems.map((subItem, childIndex) =>
                childIndex === subTaskIndex
                  ? { ...subItem, [field]: value }
                  : subItem,
              ),
            }
          : item,
      ),
    );
  };

  const updateUnit = (
    taskIndex: number,
    unit: MeasurementUnit,
    subTaskIndex?: number,
  ) => {
    if (subTaskIndex === undefined) {
      updateTask(taskIndex, "unit", unit);
      if (unit !== "custom") updateTask(taskIndex, "customUnit", "");
      return;
    }
    updateSubTask(taskIndex, subTaskIndex, "unit", unit);
    if (unit !== "custom") {
      updateSubTask(taskIndex, subTaskIndex, "customUnit", "");
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    if (isTaskEditor) {
      const currentTask = tasks[0];
      if (!currentTask || !isValidTask(currentTask)) {
        setFormError("Add a task name and valid target values before saving.");
        return;
      }
      onSaveTask?.(currentTask);
      return;
    }

    const duration =
      dateMode === "duration"
        ? Number(durationDays)
        : daysBetween(startDate, endDateInput) + 1;
    const endDate =
      dateMode === "duration" ? resolvedEndDate : endDateInput;
    if (
      !name.trim() ||
      !startDate ||
      !endDate ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 3650 ||
      endDate < startDate
    ) {
      setFormError("Enter a plan name and valid start date and duration.");
      return;
    }
    if (!tasks.length || tasks.some((item) => !isValidTask(item))) {
      setFormError("Add at least one task and complete every task target.");
      return;
    }

    onSavePlan?.(
      {
        name: name.trim(),
        startDate,
        endDate,
        durationDays: duration,
        tasks,
      },
      activateOnCreate,
    );
  };

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="studies-editor-title"
      >
        <header className={styles.modalHeader}>
          <div>
            <h2 id="studies-editor-title">
              {isTaskEditor
                ? "Edit daily task"
                : mode === "edit-plan"
                  ? "Edit study plan"
                  : "Create study plan"}
            </h2>
            <p>
              {isTaskEditor
                ? "Changes apply to new daily records; saved history stays unchanged."
                : "Set a period and add daily tasks with individual targets."}
            </p>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Close editor"
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <form className={styles.form} onSubmit={submit}>
          {!isTaskEditor && (
            <section className={styles.section}>
              <h3>Plan details</h3>
              <label className={styles.field}>
                <span>Plan name</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={100}
                  placeholder="e.g. Study Begin"
                  required
                />
              </label>
              <div className={styles.dateFields}>
                <label className={styles.field}>
                  <span>Start date</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    required
                  />
                </label>
                <label className={styles.field}>
                  <span>Set plan length by</span>
                  <select
                    value={dateMode}
                    onChange={(event) =>
                      setDateMode(event.target.value as "duration" | "end-date")
                    }
                  >
                    <option value="duration">Duration in days</option>
                    <option value="end-date">End date</option>
                  </select>
                </label>
                {dateMode === "duration" ? (
                  <label className={styles.field}>
                    <span>Duration (days)</span>
                    <input
                      type="number"
                      min="1"
                      max="3650"
                      step="1"
                      value={durationDays}
                      onChange={(event) => setDurationDays(event.target.value)}
                      required
                    />
                  </label>
                ) : (
                  <label className={styles.field}>
                    <span>End date</span>
                    <input
                      type="date"
                      min={startDate}
                      value={endDateInput}
                      onChange={(event) => setEndDateInput(event.target.value)}
                      required
                    />
                  </label>
                )}
              </div>
              {mode === "create-plan" && (
                <label className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    checked={activateOnCreate}
                    onChange={(event) =>
                      setActivateOnCreate(event.target.checked)
                    }
                  />
                  <span>Activate this plan when it is created</span>
                </label>
              )}
            </section>
          )}

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <h3>{isTaskEditor ? "Task details" : "Daily tasks"}</h3>
                {!isTaskEditor && (
                  <p>
                    Tasks can use one target or independent multi-part targets.
                  </p>
                )}
              </div>
            </div>

            {tasks.length ? (
              <div className={styles.taskEditorList}>
                {tasks.map((item, taskIndex) => (
                  <article className={styles.taskEditor} key={item.id}>
                    <div className={styles.taskEditorTop}>
                      <strong>{isTaskEditor ? "Task" : `Task ${taskIndex + 1}`}</strong>
                      {!isTaskEditor && (
                        <button
                          type="button"
                          className={styles.removeButton}
                          onClick={() =>
                            setTasks((current) =>
                              current.filter((_, index) => index !== taskIndex),
                            )
                          }
                          aria-label={`Remove task ${taskIndex + 1}`}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <div className={styles.taskFields}>
                      <label className={styles.field}>
                        <span>Task name</span>
                        <input
                          value={item.name}
                          onChange={(event) =>
                            updateTask(taskIndex, "name", event.target.value)
                          }
                          maxLength={100}
                          placeholder="e.g. DSA Practice"
                          required
                        />
                      </label>
                      <label className={styles.field}>
                        <span>Description (optional)</span>
                        <input
                          value={item.description}
                          onChange={(event) =>
                            updateTask(taskIndex, "description", event.target.value)
                          }
                          maxLength={180}
                          placeholder="Add a short note"
                        />
                      </label>
                    </div>

                    {item.subItems.length ? (
                      <div className={styles.subTaskEditorList}>
                        <div className={styles.subTaskHeading}>
                          <strong>Multi-part targets</strong>
                          <button
                            type="button"
                            className={styles.textButton}
                            onClick={() =>
                              setTasks((current) =>
                                current.map((entry, index) =>
                                  index === taskIndex
                                    ? {
                                        ...entry,
                                        subItems: [...entry.subItems, blankSubTask()],
                                      }
                                    : entry,
                                ),
                              )
                            }
                          >
                            <Plus aria-hidden="true" />
                            Add part
                          </button>
                        </div>
                        {item.subItems.map((subItem, subTaskIndex) => (
                          <div
                            className={styles.subTaskEditor}
                            key={subItem.id}
                          >
                            <label className={styles.field}>
                              <span>Part name</span>
                              <input
                                value={subItem.name}
                                onChange={(event) =>
                                  updateSubTask(
                                    taskIndex,
                                    subTaskIndex,
                                    "name",
                                    event.target.value,
                                  )
                                }
                                maxLength={100}
                                placeholder="e.g. MongoDB"
                                required
                              />
                            </label>
                            <label className={styles.field}>
                              <span>Target</span>
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={subItem.target}
                                onChange={(event) =>
                                  updateSubTask(
                                    taskIndex,
                                    subTaskIndex,
                                    "target",
                                    Number(event.target.value),
                                  )
                                }
                                required
                              />
                            </label>
                            <label className={styles.field}>
                              <span>Measure</span>
                              <select
                                value={subItem.unit}
                                onChange={(event) =>
                                  updateUnit(
                                    taskIndex,
                                    event.target.value as MeasurementUnit,
                                    subTaskIndex,
                                  )
                                }
                              >
                                {measurementOptions.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {subItem.unit === "custom" && (
                              <label className={styles.field}>
                                <span>Custom measure</span>
                                <input
                                  value={subItem.customUnit ?? ""}
                                  onChange={(event) =>
                                    updateSubTask(
                                      taskIndex,
                                      subTaskIndex,
                                      "customUnit",
                                      event.target.value,
                                    )
                                  }
                                  maxLength={30}
                                  required
                                />
                              </label>
                            )}
                            <button
                              type="button"
                              className={styles.removeButton}
                              onClick={() =>
                                setTasks((current) =>
                                  current.map((entry, index) =>
                                    index === taskIndex
                                      ? {
                                          ...entry,
                                          subItems: entry.subItems.filter(
                                            (_, childIndex) =>
                                              childIndex !== subTaskIndex,
                                          ),
                                        }
                                      : entry,
                                  ),
                                )
                              }
                              aria-label={`Remove ${subItem.name || `part ${subTaskIndex + 1}`}`}
                            >
                              <Trash2 aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={styles.targetFields}>
                        <label className={styles.field}>
                          <span>Target quantity</span>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={item.target}
                            onChange={(event) =>
                              updateTask(
                                taskIndex,
                                "target",
                                Number(event.target.value),
                              )
                            }
                            required
                          />
                        </label>
                        <label className={styles.field}>
                          <span>Measurement type</span>
                          <select
                            value={item.unit}
                            onChange={(event) =>
                              updateUnit(
                                taskIndex,
                                event.target.value as MeasurementUnit,
                              )
                            }
                          >
                            {measurementOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        {item.unit === "custom" && (
                          <label className={styles.field}>
                            <span>Custom measure</span>
                            <input
                              value={item.customUnit ?? ""}
                              onChange={(event) =>
                                updateTask(
                                  taskIndex,
                                  "customUnit",
                                  event.target.value,
                                )
                              }
                              maxLength={30}
                              required
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          className={styles.textButton}
                          onClick={() =>
                            setTasks((current) =>
                              current.map((entry, index) =>
                                index === taskIndex
                                  ? { ...entry, subItems: [blankSubTask()] }
                                  : entry,
                              ),
                            )
                          }
                        >
                          <Plus aria-hidden="true" />
                          Make multi-part
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className={styles.emptyTasks}>
                Add at least one daily task to this plan.
              </div>
            )}

            {!isTaskEditor && (
              <div className={styles.addTaskFooter}>
                <button
                  type="button"
                  className={styles.addButton}
                  onClick={() => setTasks((current) => [...current, blankTask()])}
                >
                  <Plus aria-hidden="true" />
                  Add task
                </button>
              </div>
            )}
          </section>

          {formError && (
            <p role="alert" className={styles.formError}>
              {formError}
            </p>
          )}
          <footer className={styles.footer}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className={styles.primaryButton}>
              {isTaskEditor
                ? "Save task"
                : mode === "edit-plan"
                  ? "Save plan"
                  : "Create plan"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
};

export default StudiesEditorModal;
