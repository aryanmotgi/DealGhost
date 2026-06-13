import AutoRefresh from "@/components/AutoRefresh";
import DashboardClient from "./DashboardClient";
import { fetchDeals, fetchPatterns } from "@/lib/dataSource";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DashboardPage() {
  const [{ deals }, { patterns }] = await Promise.all([
    fetchDeals(),
    fetchPatterns(),
  ]);
  return (
    <>
      <AutoRefresh intervalMs={5000} />
      <DashboardClient deals={deals} patterns={patterns} />
    </>
  );
}
