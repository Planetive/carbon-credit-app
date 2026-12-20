import { describe, expect, it } from "vitest";
import {
  CATALOGUE_FIELD_HELP,
  assessmentAvailability,
  assessmentStartPath,
  assessmentWorkspacePath,
  catalogueOverview,
  classificationSupport,
  filterCatalogueActivities,
  matchesCatalogueQuery,
} from "./catalogueLibrary";
import type { CatalogueActivity, CatalogueSummary } from "./types";

const activities: CatalogueActivity[] = [
  { id: "1", code: "M1", title: "Manufacture of basic chemicals", sector: "Manufacturing", pathway: "climate_change_mitigation", pages: [41] },
  { id: "2", code: "A1", title: "Afforestation", sector: "Forestry", pathway: "climate_change_adaptation", pages: [90] },
  { id: "3", code: "L1", title: "Rice cultivation", sector: "Agriculture", pathway: "land_use_multiple_objectives", pages: [120] },
  { id: "4", code: "TO1", title: "Hotel operations", sector: "Tourism", pathway: "tourism", pages: [150] },
];

const catalogue = {
  activities,
  reference: {
    assessment_coverage_codes: ["M1"],
    classifiable_local_pilot: ["M1"],
  },
} as CatalogueSummary;

describe("PGT catalogue library", () => {
  it("searches activity names, codes and sectors", () => {
    expect(matchesCatalogueQuery(activities[0], "m1")).toBe(true);
    expect(matchesCatalogueQuery(activities[0], "chemicals")).toBe(true);
    expect(matchesCatalogueQuery(activities[0], "manufacturing")).toBe(true);
    expect(matchesCatalogueQuery(activities[0], "tourism")).toBe(false);
  });

  it("filters by methodology group, sector and environmental objective", () => {
    expect(filterCatalogueActivities(activities, { query: "", sector: "", methodologyGroup: "tourism", objective: "" }).map((item) => item.code)).toEqual(["TO1"]);
    expect(filterCatalogueActivities(activities, { query: "", sector: "Forestry", methodologyGroup: "", objective: "" }).map((item) => item.code)).toEqual(["A1"]);
    expect(filterCatalogueActivities(activities, { query: "", sector: "", methodologyGroup: "", objective: "Climate change mitigation" }).map((item) => item.code)).toEqual(["M1"]);
  });

  it("counts listed, classification-supported and catalogue-only activities from catalogue data", () => {
    expect(catalogueOverview(catalogue)).toMatchObject({
      listed: 4,
      mitigation: 1,
      adaptation: 1,
      landUse: 1,
      tourism: 1,
      classificationSupported: 1,
      catalogueOnly: 3,
      assessmentAvailable: 1,
    });
    expect(classificationSupport("M1", catalogue.reference)).toBe("supported");
    expect(classificationSupport("TO1", catalogue.reference)).toBe("catalogue_only");
    expect(assessmentAvailability("A1", catalogue.reference)).toBe("unavailable");
  });

  it("starts assessment through the financing step with the activity preserved", () => {
    expect(assessmentStartPath("M1")).toBe("/pgt-taxonomy/new?activity_code=M1");
    expect(assessmentWorkspacePath("draft-1", { stage: 2, activityCode: "M1" })).toBe("/pgt-taxonomy/assessments/draft-1?stage=2&activity_code=M1");
  });

  it("keeps the approved catalogue tooltip text", () => {
    expect(CATALOGUE_FIELD_HELP.methodologyGroup).toBe("The section of the Pakistan Green Taxonomy under which this activity is covered.");
    expect(CATALOGUE_FIELD_HELP.environmentalObjective).toBe("The environmental goal that an activity is intended to contribute towards.");
    expect(CATALOGUE_FIELD_HELP.activityCode).toBe("The unique identifier assigned to the activity within the taxonomy methodology.");
    expect(CATALOGUE_FIELD_HELP.classificationSupported).toBe("The platform supports evaluation of the implemented classification pathways for this activity, subject to evidence and methodology requirements.");
    expect(CATALOGUE_FIELD_HELP.catalogueOnly).toBe("The activity is available for methodology reference, but automated classification is not currently supported.");
    expect(CATALOGUE_FIELD_HELP.technicalScreeningCriteria).toBe("Technical requirements used to assess an activity against the applicable taxonomy conditions.");
  });
});
