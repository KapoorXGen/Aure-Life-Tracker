export type NutritionGoalValues = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

export type DatedNutritionGoals = {
  effectiveFrom: string;
  goals: NutritionGoalValues;
};

export const MAX_NUTRITION_DAILY_PERCENTAGE = 110;

export const getNutritionDailyPercentage = (
  calories: number,
  calorieGoal: number,
) => {
  if (calorieGoal <= 0) return 0;

  return Math.min(
    MAX_NUTRITION_DAILY_PERCENTAGE,
    Math.max(0, Math.round((calories / calorieGoal) * 100)),
  );
};

export const averageNutritionDailyPercentages = (
  percentages: readonly number[],
) =>
  percentages.length
    ? Math.round(
        percentages.reduce((total, percentage) => total + percentage, 0) /
          percentages.length,
      )
    : 0;

export const getNutritionGoalsForDate = (
  history: readonly DatedNutritionGoals[],
  date: string,
  fallback: NutritionGoalValues | null,
): NutritionGoalValues | null => {
  let applicableGoal: DatedNutritionGoals | undefined;

  for (const entry of history) {
    if (
      entry.effectiveFrom <= date &&
      (!applicableGoal || entry.effectiveFrom > applicableGoal.effectiveFrom)
    ) {
      applicableGoal = entry;
    }
  }

  return applicableGoal?.goals ?? (history.length ? null : fallback);
};

export const replaceNutritionGoalsForDate = (
  history: readonly DatedNutritionGoals[],
  nextEntry: DatedNutritionGoals,
) =>
  [
    ...history.filter((entry) => entry.effectiveFrom !== nextEntry.effectiveFrom),
    nextEntry,
  ].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
