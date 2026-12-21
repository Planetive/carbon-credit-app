import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canApprovePgt,
  canApproveRevision,
  canEditPgt,
  canIncludePgtDemoData,
  pgtClassificationLocalPilotEnabled,
  pgtNavigationVisible,
} from "./access";

const planned = { code: "pgt_taxonomy", entitled: true, status: "planned" };

describe("Pakistan Green Taxonomy access", () => {
  it("shows the module for an enforced, entitled organisation when the flag is on", () => {
    expect(
      pgtNavigationVisible({
        featureEnabled: true,
        grantNavigation: true,
        accessMode: "enforced",
        modules: [planned],
      }),
    ).toBe(true);
  });

  it("hides the module from a legacy organisation even when a grant exists", () => {
    expect(
      pgtNavigationVisible({
        featureEnabled: true,
        grantNavigation: true,
        accessMode: "legacy",
        modules: [planned],
      }),
    ).toBe(false);
  });

  it("hides the module when the feature flag or grant navigation is off", () => {
    expect(
      pgtNavigationVisible({
        featureEnabled: false,
        grantNavigation: true,
        accessMode: "enforced",
        modules: [planned],
      }),
    ).toBe(false);
    expect(
      pgtNavigationVisible({
        featureEnabled: true,
        grantNavigation: false,
        accessMode: "enforced",
        modules: [planned],
      }),
    ).toBe(false);
  });

  it("hides an unentitled or deferred module", () => {
    expect(
      pgtNavigationVisible({
        featureEnabled: true,
        grantNavigation: true,
        accessMode: "enforced",
        modules: [{ code: "pgt_taxonomy", entitled: false, status: "planned" }],
      }),
    ).toBe(false);
    expect(
      pgtNavigationVisible({
        featureEnabled: true,
        grantNavigation: true,
        accessMode: "enforced",
        modules: [{ code: "pgt_taxonomy", entitled: true, status: "deferred" }],
      }),
    ).toBe(false);
  });

  it("shows demo-inclusive analytics only to an active internal Planetive membership", () => {
    expect(
      canIncludePgtDemoData({
        email: "user@planetive.org",
        organizationStatus: "active",
        membershipActive: true,
      }),
    ).toBe(true);
    expect(
      canIncludePgtDemoData({
        email: "client@example.com",
        organizationStatus: "active",
        membershipActive: true,
      }),
    ).toBe(false);
    expect(
      canIncludePgtDemoData({
        email: "user@planetive.org",
        organizationStatus: "inactive",
        membershipActive: true,
      }),
    ).toBe(false);
    expect(
      canIncludePgtDemoData({
        email: "user@planetive.org",
        organizationStatus: "active",
        membershipActive: false,
      }),
    ).toBe(false);
  });

  it("lets an editor save and keeps approval for an explicit grant or a different admin", () => {
    const editor = { role: "editor", userId: "editor-1", permissions: { can_edit_activities: true, can_approve: false } };
    const approver = { role: "admin", userId: "admin-1", permissions: {} };
    expect(canEditPgt(editor)).toBe(true);
    expect(canApprovePgt(editor)).toBe(false);
    expect(canApproveRevision(approver, "editor-1")).toBe(true);
    expect(canApproveRevision(approver, "admin-1")).toBe(false);
    expect(canApprovePgt({ role: "editor", userId: "editor-2", permissions: { can_approve: true } })).toBe(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keeps local-pilot classification off by default", () => {
    vi.stubEnv("VITE_PGT_CLASSIFICATION_ENABLED", "");
    expect(pgtClassificationLocalPilotEnabled(true)).toBe(false);
  });

  it("enables local-pilot UI only when both frontend flag and catalogue flag allow it", () => {
    vi.stubEnv("VITE_PGT_CLASSIFICATION_ENABLED", "1");
    expect(pgtClassificationLocalPilotEnabled(true)).toBe(true);
    expect(pgtClassificationLocalPilotEnabled(false)).toBe(false);
  });
});
