import { objectiveLabel } from "./rules";
import type { CatalogueActivity, CatalogueReference, CatalogueSummary } from "./types";

export const METHODOLOGY_GROUPS = [
  { id: "climate_change_mitigation", label: "Climate Change Mitigation" },
  { id: "climate_change_adaptation", label: "Climate Change Adaptation" },
  { id: "land_use_multiple_objectives", label: "Land Use" },
  { id: "tourism", label: "Tourism" },
] as const;

export const CATALOGUE_FIELD_HELP = {
  methodologyGroup: "The section of the Pakistan Green Taxonomy under which this activity is covered.",
  environmentalObjective: "The environmental goal that an activity is intended to contribute towards.",
  activityCode: "The unique identifier assigned to the activity within the taxonomy methodology.",
  classificationSupported: "The platform supports evaluation of the implemented classification pathways for this activity, subject to evidence and methodology requirements.",
  catalogueOnly: "The activity is available for methodology reference, but automated classification is not currently supported.",
  technicalScreeningCriteria: "Technical requirements used to assess an activity against the applicable taxonomy conditions.",
} as const;

export type ClassificationSupport = "supported" | "catalogue_only";
export type AssessmentAvailability = "available" | "unavailable";

export function methodologyGroupLabel(pathway: string): string {
  return METHODOLOGY_GROUPS.find((item) => item.id === pathway)?.label || objectiveLabel(pathway);
}

export function applicableObjectives(activity: CatalogueActivity): string[] {
  if (activity.pathway === "land_use_multiple_objectives") return ["Land use, more than one objective"];
  if (activity.pathway === "tourism") return ["Tourism"];
  return [objectiveLabel(activity.pathway)];
}

export function matchesCatalogueQuery(item: CatalogueActivity, needle: string): boolean {
  if (!needle) return true;
  return item.code.toLowerCase().includes(needle)
    || item.title.toLowerCase().includes(needle)
    || item.sector.toLowerCase().includes(needle)
    || (item.description || "").toLowerCase().includes(needle);
}

export function classificationSupport(code: string, reference: CatalogueReference | undefined): ClassificationSupport {
  return reference?.classifiable_local_pilot.includes(code) ? "supported" : "catalogue_only";
}

export function assessmentAvailability(code: string, reference: CatalogueReference | undefined): AssessmentAvailability {
  return reference?.assessment_coverage_codes.includes(code) ? "available" : "unavailable";
}

export function filterCatalogueActivities(
  activities: CatalogueActivity[],
  filters: { query: string; sector: string; methodologyGroup: string; objective: string },
): CatalogueActivity[] {
  const needle = filters.query.trim().toLowerCase();
  return activities.filter((item) => {
    if (filters.sector && item.sector !== filters.sector) return false;
    if (filters.methodologyGroup && item.pathway !== filters.methodologyGroup) return false;
    if (filters.objective && !applicableObjectives(item).includes(filters.objective) && objectiveLabel(item.pathway) !== filters.objective) {
      return false;
    }
    return matchesCatalogueQuery(item, needle);
  });
}

export function catalogueOverview(catalogue: CatalogueSummary | null) {
  if (!catalogue) return null;
  let mitigation = 0;
  let adaptation = 0;
  let landUse = 0;
  let tourism = 0;
  let classificationSupported = 0;
  let assessmentAvailable = 0;
  for (const activity of catalogue.activities) {
    if (activity.pathway === "climate_change_mitigation") mitigation += 1;
    else if (activity.pathway === "climate_change_adaptation") adaptation += 1;
    else if (activity.pathway === "land_use_multiple_objectives") landUse += 1;
    else if (activity.pathway === "tourism") tourism += 1;
    if (classificationSupport(activity.code, catalogue.reference) === "supported") classificationSupported += 1;
    if (assessmentAvailability(activity.code, catalogue.reference) === "available") assessmentAvailable += 1;
  }
  return {
    listed: catalogue.activities.length,
    mitigation,
    adaptation,
    landUse,
    tourism,
    landAndTourism: landUse + tourism,
    classificationSupported,
    catalogueOnly: catalogue.activities.length - classificationSupported,
    assessmentAvailable,
  };
}

export function assessmentStartPath(activityCode: string): string {
  return `/pgt-taxonomy/new?activity_code=${encodeURIComponent(activityCode)}`;
}

export function assessmentWorkspacePath(
  assessmentId: string,
  options: { stage?: 1 | 2; activityCode?: string | null },
): string {
  const params = new URLSearchParams();
  if (options.stage) params.set("stage", String(options.stage));
  if (options.activityCode) params.set("activity_code", options.activityCode);
  const query = params.toString();
  return `/pgt-taxonomy/assessments/${assessmentId}${query ? `?${query}` : ""}`;
}
