import AutoRefresh from "@/components/AutoRefresh";
import GraphClient from "./GraphClient";
import { fetchDeals, fetchPatterns } from "@/lib/dataSource";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function GraphPage() {
  const [{ deals }, { patterns }] = await Promise.all([
    fetchDeals(),
    fetchPatterns(),
  ]);
  return (
    <>
      <AutoRefresh intervalMs={8000} />
      <GraphClient allDeals={deals} patterns={patterns} />
    </>
  );
}
