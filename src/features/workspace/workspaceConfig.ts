/**
 * Configuration for one workspace. Industries do not get separate applications.
 * Navigation follows authorized modules. Recommendations never add a route.
 */

export type WorkspaceModule = {
  code: string;
  name?: string;
  status: string;
  entitled: boolean;
  callable?: boolean;
  reporting_eligible?: boolean;
};

export type WorkspaceSectionId =
  | "inventory"
  | "portfolio"
  | "sites"
  | "suggestions"
  | "completeness"
  | "reporting"
  | "unsupported"
  | "operations";

const OPERATIONS = new Set([
  "corporate_stationary",
  "corporate_mobile",
  "corporate_refrigerants",
  "corporate_electricity",
  "corporate_heat_steam",
  "corporate_scope3",
]);

export const MODULE_PATHS: Record<string, string> = {
  corporate_stationary: "/emission-calculator-epa",
  corporate_mobile: "/emission-calculator-epa",
  corporate_refrigerants: "/emission-calculator-epa",
  corporate_electricity: "/emission-calculator-epa",
  corporate_heat_steam: "/emission-calculator-epa",
  corporate_scope3: "/emission-calculator",
  pcaf_financed: "/finance-emission",
  pcaf_facilitated: "/finance-emission",
  pcaf_uop: "/finance-emission",
  pcaf_securitization: "/finance-emission",
};

export const PATH_MODULES: Record<string, string[]> = {
  "/emission-calculator": ["corporate_scope3", "corporate_stationary", "corporate_mobile"],
  "/emission-calculator-uk": [
    "corporate_stationary",
    "corporate_mobile",
    "corporate_refrigerants",
    "corporate_electricity",
    "corporate_heat_steam",
    "corporate_scope3",
  ],
  "/emission-calculator-epa": [
    "corporate_stationary",
    "corporate_mobile",
    "corporate_refrigerants",
    "corporate_electricity",
    "corporate_heat_steam",
  ],
  "/finance-emission": ["pcaf_financed", "pcaf_facilitated", "pcaf_uop", "pcaf_securitization"],
  "/workspace/operations": ["industrial_operations"],
  "/bank-portfolio": ["pcaf_financed"],
  "/emission-results": [
    "corporate_stationary",
    "corporate_mobile",
    "corporate_refrigerants",
    "corporate_electricity",
    "corporate_heat_steam",
    "corporate_scope3",
  ],
  "/emission-results-calculator": [
    "corporate_stationary",
    "corporate_mobile",
    "corporate_refrigerants",
    "corporate_electricity",
    "corporate_heat_steam",
  ],
  "/emission-history": [
    "corporate_stationary",
    "corporate_mobile",
    "corporate_refrigerants",
    "corporate_electricity",
    "corporate_heat_steam",
    "corporate_scope3",
  ],
};

export function modulePath(code: string, status: string, entitled: boolean): string | null {
  if (!entitled || status !== "active") return null;
  return MODULE_PATHS[code] ?? null;
}

export function pathAllowed(pathname: string, modules: WorkspaceModule[]): boolean {
  const required = PATH_MODULES[pathname];
  if (!required) return true;
  return required.some((code) =>
    modules.some((module) => module.code === code && module.entitled && module.status === "active"),
  );
}

export function workspaceSections(
  customerType: string | null | undefined,
  modules: WorkspaceModule[],
  facilityCount: number,
): WorkspaceSectionId[] {
  const portfolio = modules.some((module) => module.code === "pcaf_financed" && module.entitled);
  const operations = modules.some((module) => OPERATIONS.has(module.code) && module.entitled);
  const financeCustomer = customerType === "financial_institution" || customerType === "mixed";
  const sections: WorkspaceSectionId[] = [];
  const corporateInventory =
    operations || (customerType !== "financial_institution" && customerType !== "mixed");
  if (corporateInventory) sections.push("inventory");
  if (financeCustomer && portfolio) sections.push("portfolio");
  if (facilityCount > 0) sections.push("sites");
  if (
    modules.some(
      (module) => module.code === "industrial_operations" && module.entitled && module.status === "active",
    )
  ) {
    sections.push("operations");
  }
  sections.push("suggestions", "completeness", "reporting", "unsupported");
  return sections;
}

export function navigationItems(modules: WorkspaceModule[]): { code: string; title: string; path: string }[] {
  const seen = new Set<string>();
  const items: { code: string; title: string; path: string }[] = [];
  for (const module of modules) {
    const path = modulePath(module.code, module.status, module.entitled);
    if (!path || seen.has(path)) continue;
    seen.add(path);
    items.push({
      code: module.code,
      title: module.name || module.code,
      path,
    });
  }
  return items;
}

const DATA_GAPS: Record<string, { activity: string; sentence: string }> = {
  electricity_bills: {
    activity: "buy_electricity",
    sentence: "Electricity is in your plan. Add a bill when you have one.",
  },
  fuel_bills: {
    activity: "burn_fuel",
    sentence: "Fuel use is in your plan. Add a fuel bill when you have one.",
  },
  vehicle_records: {
    activity: "vehicles",
    sentence: "Vehicles are in your plan. Add fuel or distance records when you have them.",
  },
  steam_invoices: {
    activity: "buy_heat",
    sentence: "Purchased heat is in your plan. Add a steam invoice when you have one.",
  },
  refrigerant_records: {
    activity: "refrigerant",
    sentence: "Refrigerant equipment is in your plan. Add a service record when you have one.",
  },
  production_quantities: {
    activity: "pta",
    sentence: "Production is in your plan. Add quantities when you have them.",
  },
};

export function dataGaps(
  answers: Record<string, unknown>,
  onHand: unknown,
): string[] {
  const have = new Set(Array.isArray(onHand) ? onHand : []);
  if (have.has("unknown") || have.has("not_applicable")) return [];
  return Object.entries(DATA_GAPS)
    .filter(([source, gap]) => answers[gap.activity] === "yes" && !have.has(source))
    .map(([, gap]) => gap.sentence);
}
