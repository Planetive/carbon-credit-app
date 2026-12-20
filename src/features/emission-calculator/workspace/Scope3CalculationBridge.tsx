import type { EmissionData, Scope3Row } from "@/components/emissions/shared/types";
import { readyCalculation, usePublishCalculationDetails } from "./calculationDetails";

const CATEGORY_ALIASES: Record<string, string[]> = {
  purchasedGoods: ["purchased_goods", "purchasedGoods"],
  capitalGoods: ["capital_goods", "capitalGoods"],
  fuelEnergyActivities: ["fuel_energy", "fuelEnergyActivities"],
  upstreamTransportation: ["upstream_transportation", "upstreamTransportation"],
  wasteGenerated: ["waste_generated", "wasteGenerated"],
  businessTravel: ["business_travel", "businessTravel"],
  employeeCommuting: ["employee_commuting", "employeeCommuting"],
  upstreamLeasedAssets: ["upstream_leased", "upstreamLeasedAssets"],
  investments: ["investments"],
  downstreamTransportation: ["downstream_transportation", "downstreamTransportation"],
  processingUseOfSoldProducts: ["processing", "sold_products", "processingUseOfSoldProducts"],
  endOfLifeTreatment: ["end_of_life", "endOfLifeTreatment"],
  downstreamLeasedAssets: ["downstream_leased", "downstreamLeasedAssets"],
  franchises: ["franchises"],
  facilitatedEmissions: ["facilitated", "facilitatedEmissions"],
};

function matchesCategory(row: Scope3Row, activeCategory: string): boolean {
  const aliases = CATEGORY_ALIASES[activeCategory] || [activeCategory];
  const category = String(row.category || "");
  if (!category) return false;
  return aliases.some((alias) => category === alias || category.includes(alias));
}

/** Publishes a Scope 3 row only when that row already carries a calculated factor and result. */
export function Scope3CalculationBridge({
  activeCategory,
  emissionData,
}: {
  activeCategory: string;
  emissionData: EmissionData;
}) {
  const row = [...(emissionData.scope3 || [])]
    .reverse()
    .find(
      (item) =>
        matchesCategory(item, activeCategory) &&
        typeof item.emissions === "number" &&
        typeof item.factor === "number" &&
        typeof item.quantity === "number"
    );

  usePublishCalculationDetails(
    row
      ? readyCalculation([
          { label: "Emission factor", value: String(row.factor) },
          { label: "Activity quantity", value: String(row.quantity) },
          row.unit ? { label: "Activity unit", value: row.unit } : null,
          row.activity ? { label: "Emission source", value: row.activity } : null,
          {
            label: "Calculated emissions",
            value: `${(row.emissions! / 1000).toLocaleString(undefined, { maximumFractionDigits: 6 })} tCO₂e`,
          },
        ])
      : null
  );

  return null;
}
