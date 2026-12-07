import WaterHistoryView from "../../../WaterHistoryView";

interface WaterHistoryPageProps {
  params: Promise<{
    startDate: string;
    endDate: string;
  }>;
  searchParams: Promise<{
    view?: string;
  }>;
}

export default async function WaterHistoryPage({
  params,
  searchParams,
}: WaterHistoryPageProps) {
  const [{ startDate, endDate }, { view }] = await Promise.all([
    params,
    searchParams,
  ]);

  return (
    <WaterHistoryView
      key={`${startDate}-${endDate}-${view}`}
      startDate={startDate}
      endDate={endDate}
      summaryOnly={view === "summary"}
    />
  );
}
