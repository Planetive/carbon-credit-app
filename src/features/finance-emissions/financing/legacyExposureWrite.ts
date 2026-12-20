/** Bound PCAF saves must not write a second financing balance into public.exposures. */

export function boundCalculationSkipsLegacyExposureWrite(
  results: Array<{ pcafInputs?: Record<string, unknown> | null }>,
): boolean {
  return results.some((row) => Boolean(row.pcafInputs?.financing_facility_id || row.pcafInputs?.financing_snapshot_id));
}
