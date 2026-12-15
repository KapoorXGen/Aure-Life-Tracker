import assert from "node:assert/strict";
import { test } from "node:test";

import {
  averageWaterDailyPercentages,
  getWaterDailyPercentage,
} from "./waterMetrics.js";

test("daily water progress caps above-target intake at 110%", () => {
  assert.equal(getWaterDailyPercentage(5000, 4000), 110);
  assert.equal(getWaterDailyPercentage(5000, 5000), 100);
});

test("weekly completion averages each day, including days with no intake", () => {
  assert.equal(averageWaterDailyPercentages([100, 100, 100, 100, 100, 100, 100]), 100);
  assert.equal(averageWaterDailyPercentages([110, 0, 0, 0, 0, 0, 0]), 16);
  assert.equal(averageWaterDailyPercentages([]), 0);
});
