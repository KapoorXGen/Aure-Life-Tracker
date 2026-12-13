import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";

import WorkoutPlan from "./WorkoutPlan.js";

const createPlan = (exercise: Record<string, unknown>) =>
  new WorkoutPlan({
    userId: new mongoose.Types.ObjectId(),
    name: "Full Body",
    startDate: "2026-12-08",
    endDate: "2026-12-21",
    durationDays: 14,
    trainingDays: [1, 3, 5],
    status: "active",
    versions: [
      {
        version: 1,
        effectiveFrom: "2026-12-08",
        exercises: [{ exerciseKey: "exercise-1", name: "Training", ...exercise }],
      },
    ],
  });

test("workout plans validate rep-based and timed exercises", async () => {
  await assert.doesNotReject(
    createPlan({ type: "reps", sets: 3, reps: 10, weight: 20 }).validate(),
  );
  await assert.doesNotReject(
    createPlan({ type: "timed", sets: 2, durationSeconds: 60 }).validate(),
  );
});

test("workout plans require fields for their selected exercise type", async () => {
  await assert.rejects(
    createPlan({ type: "reps", sets: 3 }).validate(),
    (error: unknown) => {
      assert.ok(error instanceof mongoose.Error.ValidationError);
      assert.ok(error.errors["versions.0.exercises.0.reps"]);
      return true;
    },
  );
  await assert.rejects(
    createPlan({ type: "timed", sets: 3 }).validate(),
    (error: unknown) => {
      assert.ok(error instanceof mongoose.Error.ValidationError);
      assert.ok(error.errors["versions.0.exercises.0.durationSeconds"]);
      return true;
    },
  );
  await assert.rejects(
    createPlan({ type: "timed", durationSeconds: 60 }).validate(),
    (error: unknown) => {
      assert.ok(error instanceof mongoose.Error.ValidationError);
      assert.ok(error.errors["versions.0.exercises.0.sets"]);
      return true;
    },
  );
});

test("workout plan versions retain earlier exercise configurations", async () => {
  const plan = createPlan({ type: "reps", sets: 3, reps: 10 });
  const planId = String(plan._id);
  plan.versions.push({
    version: 2,
    effectiveFrom: "2026-12-10",
    exercises: [
      {
        exerciseKey: "exercise-1",
        name: "Training",
        type: "reps",
        sets: 4,
        reps: 8,
      },
    ],
  });

  await plan.validate();

  assert.equal(String(plan._id), planId);
  assert.equal(plan.versions.length, 2);
  assert.equal(plan.versions[0].exercises[0].reps, 10);
  assert.equal(plan.versions[1].effectiveFrom, "2026-12-10");
  assert.equal(plan.versions[1].exercises[0].reps, 8);
});

test("archived workout plans retain their schedule and exercise history", async () => {
  const plan = createPlan({ type: "reps", sets: 3, reps: 10 });
  plan.status = "archived";
  plan.archivedAt = new Date("2026-12-10T00:00:00.000Z");

  await plan.validate();

  assert.equal(plan.status, "archived");
  assert.equal(plan.versions.length, 1);
  assert.equal(plan.versions[0].exercises[0].reps, 10);
  assert.equal(plan.startDate, "2026-12-08");
  assert.equal(plan.endDate, "2026-12-21");
});
