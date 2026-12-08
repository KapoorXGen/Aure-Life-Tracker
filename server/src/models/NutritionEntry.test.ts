import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";

import NutritionEntry from "./NutritionEntry.js";

const createEntry = (quantityUnit: string, quantity = 100) =>
  new NutritionEntry({
    userId: new mongoose.Types.ObjectId(),
    localDate: "2026-03-10",
    mealType: "Breakfast",
    name: "Oats",
    quantity,
    quantityUnit,
    calories: 150,
    proteinG: 5,
    carbsG: 27,
    fatG: 3,
  });

test("nutrition entries accept gram and milliliter quantities", async () => {
  await assert.doesNotReject(createEntry("g").validate());
  await assert.doesNotReject(createEntry("ml").validate());
});

test("nutrition entries reject unsupported units and out-of-range quantities", async () => {
  await assert.rejects(createEntry("oz").validate(), (error: unknown) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.quantityUnit);
    return true;
  });

  await assert.rejects(createEntry("g", 0).validate(), (error: unknown) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.quantity);
    return true;
  });
});
