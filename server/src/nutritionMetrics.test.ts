import assert from "node:assert/strict";
import { test } from "node:test";

import {
  averageNutritionDailyPercentages,
  getNutritionDailyPercentage,
  getNutritionGoalsForDate,
  replaceNutritionGoalsForDate,
  type DatedNutritionGoals,
} from "./nutritionMetrics.js";

const goals = (calories: number): DatedNutritionGoals["goals"] => ({
  calories,
  proteinG: 100,
  carbsG: 200,
  fatG: 60,
});

test("nutrition goals remain effective only from their selected date", () => {
  const history: DatedNutritionGoals[] = [
    { effectiveFrom: "2026-01-01", goals: goals(5000) },
    { effectiveFrom: "2026-01-02", goals: goals(6000) },
  ];

  assert.equal(getNutritionGoalsForDate(history, "2026-01-01", null)?.calories, 5000);
  assert.equal(getNutritionGoalsForDate(history, "2026-01-02", null)?.calories, 6000);
  assert.equal(getNutritionGoalsForDate(history, "2025-12-31", null), null);
});

test("daily nutrition progress caps above-goal intake at 110%", () => {
  assert.equal(getNutritionDailyPercentage(5000, 4000), 110);
  assert.equal(getNutritionDailyPercentage(4000, 4000), 100);
});

test("weekly nutrition completion averages all seven daily percentages", () => {
  assert.equal(
    averageNutritionDailyPercentages([100, 100, 100, 100, 100, 100, 100]),
    100,
  );
  assert.equal(
    averageNutritionDailyPercentages([110, 0, 0, 0, 0, 0, 0]),
    16,
  );
  assert.equal(averageNutritionDailyPercentages([]), 0);
});

test("updating a date replaces that day's goal without changing earlier dates", () => {
  const history: DatedNutritionGoals[] = [
    { effectiveFrom: "2026-01-01", goals: goals(5000) },
  ];
  const updated = replaceNutritionGoalsForDate(history, {
    effectiveFrom: "2026-01-02",
    goals: goals(6000),
  });

  assert.equal(updated.length, 2);
  assert.equal(getNutritionGoalsForDate(updated, "2026-01-01", null)?.calories, 5000);
  assert.equal(getNutritionGoalsForDate(updated, "2026-01-02", null)?.calories, 6000);
});
