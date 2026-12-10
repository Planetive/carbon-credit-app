import { describe, expect, it } from "vitest";

import {
  dataGaps,
  navigationItems,
  pathAllowed,
  workspaceSections,
} from "./workspaceConfig";

const granted = (code: string, name: string) => ({
  code,
  name,
  status: "active",
  entitled: true,
  reporting_eligible: true,
});

describe("workspace configuration", () => {
  it("shows a portfolio to a bank only when financed emissions are authorized", () => {
    const without = workspaceSections("financial_institution", [], 0);
    expect(without).not.toContain("portfolio");
    expect(without).not.toContain("inventory");
    const withGrant = workspaceSections(
      "financial_institution",
      [granted("pcaf_financed", "Financed emissions"), granted("corporate_electricity", "Purchased electricity")],
      1,
    );
    expect(withGrant).toContain("portfolio");
    expect(withGrant).toContain("inventory");
    expect(withGrant).toContain("sites");
  });

  it("keeps a chemical manufacturer on the inventory and away from the portfolio", () => {
    const sections = workspaceSections(
      "corporate_operator",
      [granted("corporate_stationary", "Stationary combustion")],
      2,
    );
    expect(sections).toContain("inventory");
    expect(sections).not.toContain("portfolio");
    expect(sections).not.toContain("operations");
  });

  it("shows operations only when that module is authorized", () => {
    const sections = workspaceSections(
      "corporate_operator",
      [granted("industrial_operations", "Industrial operations")],
      1,
    );
    expect(sections).toContain("operations");
    expect(pathAllowed("/workspace/operations", [granted("industrial_operations", "Industrial operations")])).toBe(true);
    expect(pathAllowed("/workspace/operations", [granted("corporate_stationary", "Stationary")])).toBe(false);
  });

  it("shows both areas for a mixed organization when each grant exists", () => {
    const financeOnly = workspaceSections("mixed", [granted("pcaf_financed", "Financed emissions")], 0);
    expect(financeOnly).not.toContain("inventory");
    expect(financeOnly).toContain("portfolio");
    const sections = workspaceSections("mixed", [
      granted("pcaf_financed", "Financed emissions"),
      granted("corporate_stationary", "Stationary combustion"),
    ], 0);
    expect(sections).toContain("inventory");
    expect(sections).toContain("portfolio");
  });

  it("does not link a planned or ungranted module", () => {
    const items = navigationItems([
      { code: "chem_pta_process", name: "PTA", status: "planned", entitled: false },
      granted("corporate_stationary", "Stationary combustion"),
    ]);
    expect(items.map((item) => item.path)).toEqual(["/emission-calculator-epa"]);
  });

  it("blocks a direct calculator address without an authorized module", () => {
    expect(pathAllowed("/finance-emission", [granted("corporate_stationary", "Stationary")])).toBe(false);
    expect(pathAllowed("/emission-calculator-epa", [granted("corporate_stationary", "Stationary")])).toBe(true);
    expect(pathAllowed("/finance-emission", [{ code: "pcaf_financed", status: "active", entitled: false }])).toBe(false);
    expect(pathAllowed("/emission-results-calculator", [granted("corporate_stationary", "Stationary")])).toBe(true);
    expect(pathAllowed("/emission-history", [])).toBe(false);
    expect(pathAllowed("/finance-emission", [granted("corporate_stationary", "Stationary")])).toBe(false);
  });

  it("asks for a bill only when electricity is in the plan and the bill is missing", () => {
    expect(dataGaps({ buy_electricity: "yes" }, [])).toContain(
      "Electricity is in your plan. Add a bill when you have one.",
    );
    expect(dataGaps({ buy_electricity: "yes" }, ["electricity_bills"])).toEqual([]);
    expect(dataGaps({ buy_electricity: "no" }, [])).toEqual([]);
  });
});
