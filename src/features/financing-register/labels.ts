import type { FinancingOption } from "./types";

export function financingOptionLabel(option: FinancingOption, index?: number): string {
  if (option.source === "facility" && option.facility_reference) {
    const instrument = option.instrument_other_description || option.instrument_label || "Facility";
    return `${option.facility_reference} · ${instrument}`;
  }
  return option.label || `Existing PCAF financing${index === undefined ? "" : ` ${index + 1}`}`;
}
