import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAssessment, listFinancingPositions, updateFinancingPosition } from "./api";
import { FinancingPositionPicker } from "./FinancingPositionPicker";
import { explicitlySelectedPosition, financingPositionQuery, matchesFinancingTerms, positionAmount } from "./financingPositions";
import { SavedFinancingPosition } from "./SavedFinancingPosition";
import type { AssessmentDetail, FinancingPosition, FinancingPositionQuery } from "./types";

vi.mock("./useFinancingPositions", () => ({
  useCanWriteRegister: () => false,
  useFinancingPositions: () => ({ status: "ready", items: [], refresh: () => undefined }),
}));

const query: FinancingPositionQuery = {
  counterparty_id: "borrower",
  financing_instance_id: "facility:one/two",
  reporting_year: 2024,
  period_start: "2024-04-01",
  period_end: "2025-03-31",
  currency: "PKR",
  amount_basis: "outstanding_financing",
};
const position: FinancingPosition = {
  id: "position",
  as_of_date: "2025-01-03",
  reporting_year: query.reporting_year,
  period_start: query.period_start,
  period_end: query.period_end,
  currency: query.currency,
  outstanding_amount: "9007199254740993.00000100",
  committed_amount: "0.0000",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("PGT financing position rules", () => {
  it("uses only exact matches on assessment year, dates, and currency", () => {
    expect(financingPositionQuery(query)).toEqual(query);
    expect(matchesFinancingTerms(position, query)).toBe(true);
    expect(matchesFinancingTerms({ ...position, reporting_year: 2025 }, query)).toBe(false);
    expect(matchesFinancingTerms({ ...position, period_start: "2024-01-01" }, query)).toBe(false);
    expect(matchesFinancingTerms({ ...position, period_end: "2024-12-31" }, query)).toBe(false);
    expect(matchesFinancingTerms({ ...position, currency: "USD" }, query)).toBe(false);
  });

  it("does not map facilitated or other amounts and distinguishes missing from zero", () => {
    expect(financingPositionQuery({ ...query, amount_basis: "facilitated_amount" })).toBeNull();
    expect(financingPositionQuery({ ...query, amount_basis: "other" })).toBeNull();
    expect(positionAmount(position, "outstanding_financing")).toBe("9007199254740993.00000100");
    expect(positionAmount(position, "committed_financing")).toBe("0.0000");
    expect(positionAmount({ ...position, committed_amount: null }, "committed_financing")).toBeNull();
  });

  it("requires a matching ID selected explicitly, even with one available position", () => {
    expect(explicitlySelectedPosition([position], "")).toBeUndefined();
    expect(explicitlySelectedPosition([position], "old-id")).toBeUndefined();
    expect(explicitlySelectedPosition([position], position.id)).toBe(position);
  });
});

describe("PGT financing position display", () => {
  it("renders a single exact match unchecked, with full-precision values and a register deep link", () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <FinancingPositionPicker
          query={{ ...query, amount_basis: "committed_financing" }}
          lookup={{ status: "ready", items: [{ ...position, outstanding_amount: null }] }}
          selectedId=""
          onSelect={vi.fn()}
          onRefresh={vi.fn()}
          addFacilityId="facility"
        />
      </MemoryRouter>,
    );
    expect(markup).not.toContain('checked=""');
    expect(markup).toContain("2025-01-03");
    expect(markup).toContain("PKR");
    expect(markup).toContain("Outstanding:");
    expect(markup).toContain("Not recorded");
    expect(markup.match(/0\.0000/g)).toHaveLength(2); // Committed and the mapped assessment amount.
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain("/financing-register/facility?tab=positions&amp;reporting_year=2024&amp;period_start=2024-04-01&amp;period_end=2025-03-31");
  });

  it("shows a superseded historical amount without edit controls to read-only users", () => {
    vi.stubEnv("VITE_FINANCING_REGISTER_ENABLED", "1");
    const assessment: AssessmentDetail = {
      ...query,
      id: "assessment",
      methodology_version: "v1",
      status: "draft",
      lock_version: 3,
      activities: [],
      financing_context: {
        snapshot_id: position.id,
        facility_id: "facility",
        as_of_date: position.as_of_date,
        amount_basis: query.amount_basis,
        amount: position.outstanding_amount,
        currency: query.currency,
        status: "superseded",
        is_complete: false,
      },
    };
    const markup = renderToStaticMarkup(
      <SavedFinancingPosition assessment={assessment} option={null} canEdit={false} onUpdated={vi.fn()} onRefresh={vi.fn()} />,
    );
    expect(markup).toContain("Linked position was superseded");
    expect(markup).toContain("9007199254740993.00000100");
    expect(markup).toContain("Financing information is incomplete.");
    expect(markup).not.toContain("<button");
  });
});

describe("PGT financing position API requests", () => {
  it("queries using the exact assessment terms and only patches the snapshot and lock version", async () => {
    const fetch = vi.fn(async (_input: string, _init: RequestInit) => Response.json({ items: [position], total: 1 }));
    vi.stubGlobal("fetch", fetch);
    await expect(listFinancingPositions(query)).resolves.toEqual({ items: [position], total: 1 });
    const url = new URL(fetch.mock.calls[0][0], "https://example.test");
    expect(url.pathname).toBe("/api/v1/pgt-taxonomy/financing-positions");
    expect(Object.fromEntries(url.searchParams)).toEqual({ ...query, reporting_year: "2024" });

    await updateFinancingPosition("assessment", { expected_lock_version: 3, financing_snapshot_id: position.id });
    await updateFinancingPosition("assessment", { expected_lock_version: 4, financing_snapshot_id: null });
    const [replace, clear] = fetch.mock.calls.slice(1);
    expect(new URL(replace[0], "https://example.test").pathname).toBe("/api/v1/pgt-taxonomy/assessments/assessment/financing-position");
    expect(replace[1].method).toBe("PATCH");
    expect(JSON.parse(String(replace[1].body))).toEqual({ expected_lock_version: 3, financing_snapshot_id: position.id });
    expect(JSON.parse(String(clear[1].body))).toEqual({ expected_lock_version: 4, financing_snapshot_id: null });
  });

  it("preserves the create payload with no position and adds the ID only when supplied", async () => {
    const fetch = vi.fn(async (_input: string, _init: RequestInit) => Response.json({ id: "assessment" }));
    vi.stubGlobal("fetch", fetch);
    const terms = { ...query, methodology_version: "v1" };
    await createAssessment(terms, "legacy-key");
    await createAssessment({ ...terms, financing_snapshot_id: position.id }, "facility-key");
    expect(JSON.parse(String(fetch.mock.calls[0][1].body))).toEqual(terms);
    expect(JSON.parse(String(fetch.mock.calls[1][1].body))).toEqual({ ...terms, financing_snapshot_id: position.id });
  });
});
