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
