import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";

import NutritionProfile from "./NutritionProfile.js";

test("suggested nutrition profiles validate without custom goal values", async () => {
  const profile = new NutritionProfile({
    userId: new mongoose.Types.ObjectId(),
    currentWeightKg: 70,
    goalsMode: "suggested",
  });

  await assert.doesNotReject(profile.validate());
  assert.equal(profile.caloriesGoal, undefined);
  assert.equal(profile.proteinGoalG, undefined);
  assert.equal(profile.carbsGoalG, undefined);
  assert.equal(profile.fatGoalG, undefined);
});

test("custom nutrition profiles accept valid goals and reject zero calories", async () => {
  const validProfile = new NutritionProfile({
    userId: new mongoose.Types.ObjectId(),
    currentWeightKg: null,
    goalsMode: "custom",
    caloriesGoal: 2100,
    proteinGoalG: 112,
    carbsGoalG: 287,
    fatGoalG: 56,
  });

  await assert.doesNotReject(validProfile.validate());

  const invalidProfile = new NutritionProfile({
    userId: new mongoose.Types.ObjectId(),
    currentWeightKg: null,
    goalsMode: "custom",
    caloriesGoal: 0,
    proteinGoalG: 0,
    carbsGoalG: 0,
    fatGoalG: 0,
  });

  await assert.rejects(invalidProfile.validate(), (error: unknown) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.caloriesGoal);
    return true;
  });
});

test("nutrition profiles retain date-effective goal snapshots", async () => {
  const profile = new NutritionProfile({
    userId: new mongoose.Types.ObjectId(),
    currentWeightKg: null,
    goalsMode: "custom",
    caloriesGoal: 6000,
    proteinGoalG: 120,
    carbsGoalG: 300,
    fatGoalG: 70,
    goalHistory: [
      {
        effectiveFrom: "2026-01-01",
        goals: {
          calories: 5000,
          proteinG: 100,
          carbsG: 250,
          fatG: 60,
        },
      },
    ],
  });

  await assert.doesNotReject(profile.validate());
  assert.equal(profile.goalHistory[0].effectiveFrom, "2026-01-01");
  assert.equal(profile.goalHistory[0].goals.calories, 5000);
});
