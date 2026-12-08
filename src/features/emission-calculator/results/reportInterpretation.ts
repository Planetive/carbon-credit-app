/** Wording for a partial inventory. Missing scopes stay distinct from a verified zero. */

export function inventoryShare(partKg: number | null, grandKg: number | null): string {
  if (partKg == null || grandKg == null || grandKg <= 0) return "—";
  return `${((partKg / grandKg) * 100).toFixed(1)}%`;
}

export function missingScopeNote(scope: "Scope 2" | "Scope 3"): string {
  return `${scope} is not recorded for this reporting period. Missing data is not a verified zero and is not described as insignificant.`;
}

export function partialComplianceSentence(): string {
  return "Verified methods follow the Greenhouse Gas Protocol category they implement. This export is not a complete GHG Protocol inventory and does not establish full compliance.";
}

export function dedupeActions<T extends { action: string }>(actions: T[], limit = 5): T[] {
  const seen = new Set<string>();
  const kept: T[] = [];
  for (const action of actions) {
    if (seen.has(action.action)) continue;
    seen.add(action.action);
    kept.push(action);
    if (kept.length === limit) break;
  }
  return kept;
}

export function boundaryRationale(
  source: string,
  answer: boolean | null | undefined,
  planned = false,
): string {
  if (answer === true && planned) {
    return `${source} applies to this organization. The method is planned and remains unreported. It is not a verified zero.`;
  }
  if (answer === true) {
    return `${source} applies to this organization. It is not recorded in this inventory and is not a verified zero.`;
  }
  if (answer === false) {
    return `This organization answered that ${source} is not present.`;
  }
  return `${source} is not recorded in this inventory. Missing data is not a verified zero.`;
}

export function driverCaption(kg: number | null, grandKg: number | null, tonnes: string): string {
  if (kg == null) return "Not recorded";
  if (grandKg == null) return `${tonnes} tCO2e`;
  return `${((kg / grandKg) * 100).toFixed(1)}%`;
}
