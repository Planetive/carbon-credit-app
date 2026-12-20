/**
 * Calculator summary display.
 * Numeric totals stay at full precision. Labels round to two decimal places.
 */

export type ScopePresence = "missing" | "verified_zero" | "recorded" | "unavailable" | "unassigned";

export type InventorySummaryModel = {
  scope1Label: string;
  scope2Label: string;
  scope3Label: string;
  totalLabel: string;
  completenessLabel: string;
  completenessTone: "neutral" | "warning" | "error";
  note: string | null;
  unit: "tCO2e";
};

export function formatTonnesDisplay(tonnes: number): string {
  return tonnes.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function kgToTonnes(kg: number): number {
  return kg / 1000;
}

export function scopeValueLabel(
  tonnes: number | null,
  presence: ScopePresence
): string {
  if (presence === "unavailable") return "Unavailable";
  if (presence === "unassigned") return "Unassigned";
  if (presence === "missing") return "Not recorded";
  if (tonnes == null || !Number.isFinite(tonnes)) return "Unavailable";
  return formatTonnesDisplay(tonnes);
}

export function presenceFromTonnes(
  tonnes: number | null,
  recorded: boolean
): ScopePresence {
  if (!recorded) return "missing";
  if (tonnes == null || !Number.isFinite(tonnes)) return "unavailable";
  if (tonnes === 0) return "verified_zero";
  return "recorded";
}

/** DEFRA calculator totals arrive in kilograms from the existing row sums. */
export function buildUkInventorySummary(input: {
  scope1Kg: number;
  scope2Kg: number;
  scope3Kg: number;
  scope1Recorded: boolean;
  scope2Recorded: boolean;
  scope3Recorded: boolean;
}): InventorySummaryModel {
  const scope1 = input.scope1Recorded ? kgToTonnes(input.scope1Kg) : null;
  const scope2 = input.scope2Recorded ? kgToTonnes(input.scope2Kg) : null;
  const scope3 = input.scope3Recorded ? kgToTonnes(input.scope3Kg) : null;
  const recordedCount = [input.scope1Recorded, input.scope2Recorded, input.scope3Recorded].filter(Boolean).length;
  const recordedTotal =
    recordedCount === 0
      ? null
      : kgToTonnes(
          (input.scope1Recorded ? input.scope1Kg : 0) +
            (input.scope2Recorded ? input.scope2Kg : 0) +
            (input.scope3Recorded ? input.scope3Kg : 0)
        );

  let completenessLabel = "Incomplete inventory";
  let note: string | null = "Missing data is not shown as zero.";
  if (recordedCount === 0) {
    completenessLabel = "No recorded emissions";
  } else if (recordedCount === 3) {
    completenessLabel = "Recorded emissions";
    note = null;
  }

  return {
    scope1Label: scopeValueLabel(scope1, presenceFromTonnes(scope1, input.scope1Recorded)),
    scope2Label: scopeValueLabel(scope2, presenceFromTonnes(scope2, input.scope2Recorded)),
    scope3Label: scopeValueLabel(scope3, presenceFromTonnes(scope3, input.scope3Recorded)),
    totalLabel:
      recordedTotal == null
        ? "Not recorded"
        : recordedCount < 3
          ? `${formatTonnesDisplay(recordedTotal)} partial`
          : formatTonnesDisplay(recordedTotal),
    completenessLabel,
    completenessTone: recordedCount === 3 ? "neutral" : "warning",
    note,
    unit: "tCO2e",
  };
}

export function buildEpaInventorySummary(display: {
  inventory: string;
  scope1: number | null;
  scope2: number | null;
  scope3: number | null;
  grand: number | null;
  scope1Label: string;
  scope2Label: string;
  scope3Label: string;
  grandLabel: string;
  statusLabel: string;
  compactNote: string | null;
  incomplete: boolean;
}): InventorySummaryModel {
  const unavailable = display.incomplete || display.inventory === "unavailable";
  const labelFor = (tonnes: number | null, current: string) => {
    if (unavailable) return "Unavailable";
    if (current === "Unassigned" || tonnes == null) return current === "Unavailable" ? "Unavailable" : "Unassigned";
    return formatTonnesDisplay(tonnes);
  };

  let completenessLabel = "Recorded emissions";
  let completenessTone: InventorySummaryModel["completenessTone"] = "neutral";
  if (unavailable) {
    completenessLabel = "Unavailable";
    completenessTone = "error";
  } else if (display.inventory === "partial" || display.grand == null) {
    completenessLabel = "Incomplete inventory";
    completenessTone = "warning";
  } else if (display.scope1 == null && display.scope2 == null && display.scope3 == null) {
    completenessLabel = "No recorded emissions";
    completenessTone = "warning";
  }

  const totalLabel = unavailable
    ? "Unavailable"
    : display.grand != null
      ? formatTonnesDisplay(display.grand)
      : display.grandLabel === "Partial"
        ? "Partial"
        : display.grandLabel === "Unavailable"
          ? "Unavailable"
          : display.grandLabel;

  return {
    scope1Label: labelFor(display.scope1, display.scope1Label),
    scope2Label: labelFor(display.scope2, display.scope2Label),
    scope3Label: labelFor(display.scope3, display.scope3Label),
    totalLabel,
    completenessLabel,
    completenessTone,
    note: display.compactNote || (unavailable ? display.statusLabel : null),
    unit: "tCO2e",
  };
}
