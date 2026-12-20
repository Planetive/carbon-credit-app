import { describe, expect, it } from "vitest";
import { PGT_FIELD_HELP } from "./fieldHelp";

describe("PGT field help", () => {
  it("keeps the approved first-time user explanations", () => {
    expect(PGT_FIELD_HELP.financingFacility).toBe("The loan, investment or financing agreement being assessed.");
    expect(PGT_FIELD_HELP.tsc).toBe("Technical Screening Criteria. Requirements used to assess whether an activity meets the applicable technical conditions.");
    expect(PGT_FIELD_HELP.localPilot).toBe("An internal assessment result that must not be presented as an official regulatory taxonomy classification.");
    expect(PGT_FIELD_HELP.undetermined).toBe("A classification outcome where the applicable requirements cannot yet be conclusively evaluated.");
  });
});
