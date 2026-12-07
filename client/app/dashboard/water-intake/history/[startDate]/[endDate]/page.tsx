import WaterHistoryView from "../../../WaterHistoryView";

interface WaterHistoryPageProps {
  params: Promise<{
    startDate: string;
    endDate: string;
  }>;
}

export default async function WaterHistoryPage({
  params,
}: WaterHistoryPageProps) {
  const { startDate, endDate } = await params;

  return (
    <WaterHistoryView
      key={`${startDate}-${endDate}`}
      startDate={startDate}
      endDate={endDate}
    />
  );
}
