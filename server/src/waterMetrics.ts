export const MAX_WATER_DAILY_PERCENTAGE = 110;

export const getWaterDailyPercentage = (intakeMl: number, targetMl: number) => {
  if (targetMl <= 0) return 0;

  return Math.min(
    MAX_WATER_DAILY_PERCENTAGE,
    Math.max(0, Math.round((intakeMl / targetMl) * 100)),
  );
};

export const averageWaterDailyPercentages = (
  percentages: readonly number[],
) =>
  percentages.length
    ? Math.round(
        percentages.reduce((total, percentage) => total + percentage, 0) /
          percentages.length,
      )
    : 0;
