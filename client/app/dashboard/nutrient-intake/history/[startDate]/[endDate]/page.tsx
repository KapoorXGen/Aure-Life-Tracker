import NutritionHistoryView from "../../../NutritionHistoryView";

interface NutritionHistoryPageProps {
  params: Promise<{
    startDate: string;
    endDate: string;
  }>;
}

export default async function NutritionHistoryPage({
  params,
}: NutritionHistoryPageProps) {
  const { startDate, endDate } = await params;

  return (
    <NutritionHistoryView
      key={`${startDate}-${endDate}`}
      startDate={startDate}
      endDate={endDate}
    />
  );
}
