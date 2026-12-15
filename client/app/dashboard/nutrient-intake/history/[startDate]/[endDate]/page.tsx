// Nutrition history view component
import NutritionHistoryView from "../../../NutritionHistoryView";

// Route parameters received from the URL
interface NutritionHistoryPageProps {
  params: Promise<{
    startDate: string;
    endDate: string;
  }>;
}

// Render nutrition history for the requested date range
export default async function NutritionHistoryPage({
  params,
}: NutritionHistoryPageProps) {
  // Resolve the dynamic route parameters
  const { startDate, endDate } = await params;

  return (
    <NutritionHistoryView
      // Remount the view when the selected date range changes
      key={`${startDate}-${endDate}`}
      startDate={startDate}
      endDate={endDate}
    />
  );
}