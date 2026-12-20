export const PCAF_ASSET_CLASS_LABELS: Record<string, string> = {
  "corporate-bond": "Corporate bond",
  "business-loan": "Business loan",
  "project-finance": "Project finance",
  mortgage: "Mortgage",
  "sovereign-debt": "Sovereign debt",
  "motor-vehicle-loan": "Motor vehicle loan",
  "commercial-real-estate": "Commercial real estate",
};

const INSTRUMENT_ASSET_CLASSES: Record<string, string[]> = {
  term_loan: ["business-loan", "commercial-real-estate", "sovereign-debt"],
  revolving_credit: ["business-loan"],
  working_capital: ["business-loan"],
  project_finance: ["project-finance"],
  mortgage: ["mortgage"],
  vehicle_finance: ["motor-vehicle-loan"],
  bond: ["corporate-bond", "sovereign-debt"],
  equity_investment: ["corporate-bond"],
  other_debt: ["business-loan", "commercial-real-estate", "sovereign-debt", "corporate-bond"],
  other: [],
};

export function pcafAssetClassesForInstrument(
  instrumentType: string | null | undefined,
  counterpartyType?: string | null,
): string[] {
  const instrument = String(instrumentType || "");
  const classes = INSTRUMENT_ASSET_CLASSES[instrument] || [];
  if (String(counterpartyType || "").toLowerCase() === "sovereign") {
    return classes.filter((item) => item === "sovereign-debt" || item === "business-loan");
  }
  if (instrument === "bond") return ["corporate-bond"];
  return classes.filter((item) => item !== "sovereign-debt" || String(counterpartyType || "").toLowerCase() === "sovereign");
}

export function instrumentSupportsPcafAssetClass(
  instrumentType: string | null | undefined,
  loanType: string | null | undefined,
  counterpartyType?: string | null,
): boolean {
  return pcafAssetClassesForInstrument(instrumentType, counterpartyType).includes(String(loanType || ""));
}

export function defaultInstrumentForPcafAssetClass(loanType: string | null | undefined): string {
  switch (loanType) {
    case "project-finance":
      return "project_finance";
    case "mortgage":
      return "mortgage";
    case "motor-vehicle-loan":
      return "vehicle_finance";
    case "corporate-bond":
    case "sovereign-debt":
      return "bond";
    case "commercial-real-estate":
    case "business-loan":
    default:
      return "term_loan";
  }
}

export function equityAmountBasisNote(instrumentType: string | null | undefined): string | null {
  if (instrumentType !== "equity_investment") return null;
  return "Equity investments use the listed or unlisted equity formulae. The outstanding position is the outstanding equity holding used by those formulae, not a loan outstanding.";
}

export function formulaUsesEquityHolding(formulaId: string | null | undefined): boolean {
  const key = String(formulaId || "").toLowerCase();
  return key.includes("listed-equity") || key.includes("unlisted-equity");
}

export function instrumentSupportsPcafFormula(
  instrumentType: string | null | undefined,
  formulaId: string | null | undefined,
  counterpartyType?: string | null,
): boolean {
  const instrument = String(instrumentType || "");
  const formula = String(formulaId || "");
  if (!instrument || !formula) return false;
  if (instrument === "equity_investment") {
    return formulaUsesEquityHolding(formula);
  }
  if (formulaUsesEquityHolding(formula)) {
    return pcafAssetClassesForInstrument(instrument, counterpartyType).some(
      (assetClass) => assetClass === "business-loan" || assetClass === "corporate-bond",
    );
  }
  const matched = [
    "business-loan",
    "project-finance",
    "mortgage",
    "sovereign-debt",
    "motor-vehicle-loan",
    "commercial-real-estate",
    "corporate-bond",
  ].filter((assetClass) => formula.toLowerCase().includes(assetClass));
  if (matched.length === 0) return false;
  return matched.some((assetClass) => instrumentSupportsPcafAssetClass(instrument, assetClass, counterpartyType));
}
