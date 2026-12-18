import { describe, expect, it } from "vitest";
import {
  canEditFinancing,
  canWriteFinancingRegister,
  financingRegisterNavigationVisible,
} from "./access";

describe("financing register access", () => {
  it("shows navigation for entitled financing or pgt modules when flagged", () => {
    expect(
      financingRegisterNavigationVisible({
        featureEnabled: true,
        grantNavigation: true,
        accessMode: "enforced",
        modules: [{ code: "financing_register", entitled: true, status: "planned" }],
      }),
    ).toBe(true);
    expect(
      financingRegisterNavigationVisible({
        featureEnabled: true,
        grantNavigation: true,
        accessMode: "enforced",
        modules: [{ code: "pgt_taxonomy", entitled: true, status: "planned" }],
      }),
    ).toBe(true);
    expect(
      financingRegisterNavigationVisible({
        featureEnabled: false,
        grantNavigation: true,
        accessMode: "enforced",
        modules: [{ code: "financing_register", entitled: true, status: "planned" }],
      }),
    ).toBe(false);
  });

  it("restricts write capability to financing_register entitlement", () => {
    expect(canWriteFinancingRegister([{ code: "pgt_taxonomy", entitled: true, status: "planned" }])).toBe(false);
    expect(canWriteFinancingRegister([{ code: "financing_register", entitled: true, status: "planned" }])).toBe(true);
    expect(canEditFinancing({ role: "viewer", permissions: {} })).toBe(false);
    expect(canEditFinancing({ role: "editor", permissions: { can_edit_activities: false } })).toBe(false);
    expect(canEditFinancing({ role: "viewer", permissions: { can_edit_activities: true } })).toBe(true);
    expect(canEditFinancing({ role: "admin", permissions: {} })).toBe(true);
  });
});
