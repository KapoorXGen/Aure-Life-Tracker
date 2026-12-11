import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";

import Task from "./Task.js";

const createTask = () =>
  new Task({
    userId: new mongoose.Types.ObjectId(),
    title: "Read a chapter",
    category: "Study",
    priority: 1,
  });

test("tasks default to an empty completion history", () => {
  assert.deepEqual(createTask().completedDates, []);
});

test("tasks validate and retain dated completion history", async () => {
  const task = createTask();
  task.completedDates = ["2026-12-01", "2026-12-02"];

  await task.validate();
  assert.deepEqual(task.completedDates, ["2026-12-01", "2026-12-02"]);

  task.completedDates.push("not-a-date");
  await assert.rejects(task.validate(), (error: unknown) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.completedDates);
    return true;
  });
});
