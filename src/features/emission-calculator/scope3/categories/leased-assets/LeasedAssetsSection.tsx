import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Save, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { USE_JWT_AUTH } from "@/api/config";
import { ApiError } from "@/api/client";
import { getOrCreateDraftAssessment, listEmissionActivities } from "@/api/ghg";
import {
  calcScope3LeasedAssets,
  saveScope3LeasedAssets,
  screenScope3LeasedAssets,
  verifiedActivityId,
  type LeasedCategory,
  type LeasedMethod,
} from "@/api/scope3Verified";
import {
  Scope3PeriodFields,
  scope3Period,
} from "@/features/emission-calculator/scope3/verified/Scope3PeriodFields";
import { readSelectedReportingYear } from "@/features/emission-calculator/results/reportingYear";
import { formatEmissions } from "@/components/emissions/shared/utils";
import type { EmissionData } from "@/components/emissions/shared/types";

interface LeasedAssetsSectionProps {
  type: "upstream" | "downstream";
  companyContext?: boolean;
  counterpartyId?: string;
  framework?: "uk" | "epa";
  setEmissionData?: React.Dispatch<React.SetStateAction<EmissionData>>;
  onSaveAndNext?: () => void;
}

type LeasedRow = {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  reportingRole: "lessee" | "lessor";
  consolidationApproach: string;
  assetControlHolder: string;
  alreadyInScope12: string;
  leaseType: string;
  leaseStart: string;
  leaseEnd: string;
  activityDataBasis: "actual_consumption" | "longer_period_total";
  assetType: string;
  assetId: string;
  country: string;
  gridRegion: string;
  method: LeasedMethod | "";
  energyForm: string;
  fuel: string;
  fuelCategory: string;
  quantity?: number;
  unit: string;
  refrigerantGas: string;
  leakageKg?: number;
  chargeKg?: number;
  leakageRatePercent?: number;
  documentedEmissionsKg?: number;
  allocationPercent?: number;
  sourceDocument: string;
  sourcePeriod: string;
  screeningMessage?: string;
  screeningEligible?: boolean;
  factorSource?: string;
  emissions?: number;
};

const METHODS: { value: LeasedMethod; label: string }[] = [
  { value: "fuel_combustion", label: "Asset-specific fuel combustion" },
  { value: "purchased_electricity", label: "Asset-specific purchased electricity" },
  { value: "purchased_heat_steam", label: "Asset-specific purchased heat/steam" },
  { value: "refrigerant_leakage", label: "Asset-specific refrigerant leakage" },
  { value: "documented_allocation", label: "Documented lessor/lessee allocation" },
  { value: "average_data", label: "Average-data intensity (blocked until factors exist)" },
];

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

const LeasedAssetsSection: React.FC<LeasedAssetsSectionProps> = ({
  type,
  companyContext,
  counterpartyId,
  framework = "uk",
  setEmissionData,
  onSaveAndNext,
}) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const category: LeasedCategory =
    type === "upstream" ? "upstream_leased_assets" : "downstream_leased_assets";
  const defaultRole = type === "upstream" ? "lessee" : "lessor";
  const title =
    type === "upstream"
      ? "Category 8 — Upstream leased assets"
      : "Category 13 — Downstream leased assets";

  const [year, setYear] = useState(readSelectedReportingYear);
  const [month, setMonth] = useState("01");
  const period = scope3Period(year, month);
  const [rows, setRows] = useState<LeasedRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [factorError, setFactorError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const newRow = (): LeasedRow => ({
    id: `leased-${type}-${Date.now()}-${Math.random()}`,
    reportingRole: defaultRole,
    consolidationApproach: "operational_control",
    assetControlHolder: "other_party",
    alreadyInScope12: "no",
    leaseType: "",
    leaseStart: "",
    leaseEnd: "",
    activityDataBasis: "actual_consumption",
    assetType: "building",
    assetId: "",
    country: "United Kingdom",
    gridRegion: "national",
    method: "purchased_electricity",
    energyForm: "purchased_heat",
    fuel: "",
    fuelCategory: "",
    quantity: undefined,
    unit: "kWh",
    refrigerantGas: "",
    sourceDocument: "",
    sourcePeriod: "",
  });

  const totalKg = useMemo(
    () => rows.reduce((sum, row) => sum + (Number.isFinite(row.emissions) ? Number(row.emissions) : 0), 0),
    [rows],
  );

  const payloadFor = (row: LeasedRow) => ({
    category,
    method: row.method || "purchased_electricity",
    period,
    reporting_role: row.reportingRole,
    consolidation_approach: row.consolidationApproach,
    asset_control_holder: row.assetControlHolder,
    already_in_scope_1_or_2: row.alreadyInScope12,
    asset_type: row.assetType,
    asset_id: row.assetId,
    country: row.country,
    lease_type: row.leaseType || null,
    lease_start: row.leaseStart || null,
    lease_end: row.leaseEnd || null,
    activity_data_basis: row.activityDataBasis,
    grid_region: row.gridRegion || "national",
    energy_form: row.energyForm || "purchased_heat",
    fuel: row.fuel || null,
    fuel_category: row.fuelCategory || null,
    quantity: row.quantity ?? null,
    unit: row.unit || null,
    refrigerant_gas: row.refrigerantGas || null,
    leakage_kg: row.leakageKg ?? null,
    charge_kg: row.chargeKg ?? null,
    leakage_rate_percent: row.leakageRatePercent ?? null,
    documented_emissions_kg: row.documentedEmissionsKg ?? null,
    allocation_percent: row.allocationPercent ?? null,
    source_document: row.sourceDocument || null,
    source_period: row.sourcePeriod || null,
  });

  const updateRow = (id: string, patch: Partial<LeasedRow>) => {
    let snapshot: LeasedRow | null = null;
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, ...patch, emissions: undefined, factorSource: undefined };
        snapshot = updated;
        return updated;
      }),
    );
    if (!USE_JWT_AUTH || !snapshot) return;
    const snap = snapshot;
    void (async () => {
      setFactorError(null);
      try {
        const screening = await screenScope3LeasedAssets({
          category,
          reporting_role: snap.reportingRole,
          consolidation_approach: snap.consolidationApproach,
          asset_control_holder: snap.assetControlHolder,
          already_in_scope_1_or_2: snap.alreadyInScope12,
          lease_type: snap.leaseType || null,
        });
        const eligible = Boolean(screening.eligible);
        const screeningMessage = text(screening.explanation || screening.error);
        if (!eligible || !snap.method || !snap.assetId) {
          setRows((prev) =>
            prev.map((row) =>
              row.id === id
                ? {
                    ...row,
                    screeningEligible: eligible,
                    screeningMessage: screeningMessage || undefined,
                    emissions: undefined,
                    factorSource: undefined,
                  }
                : row,
            ),
          );
          return;
        }
        const calculated = await calcScope3LeasedAssets(payloadFor(snap));
        const kg = Number(calculated.emissions_kg);
        const factor = calculated.factor || {};
        const source = [
          text(factor.publisher),
          text(factor.dataset_code),
          text(factor.boundary),
          text(factor.factor_value)
            ? `${text(factor.factor_value)} ${text(factor.factor_unit) || ""}`.trim()
            : "",
        ]
          .filter(Boolean)
          .join(" · ");
        setRows((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  screeningEligible: true,
                  screeningMessage: screeningMessage || "Eligible for verified Category 8/13.",
                  emissions: Number.isFinite(kg) ? kg : undefined,
                  factorSource: source || undefined,
                }
              : row,
          ),
        );
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Leased-asset calculation unavailable";
        setFactorError(message);
        setRows((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  screeningEligible: false,
                  screeningMessage: message,
                  emissions: undefined,
                  factorSource: undefined,
                }
              : row,
          ),
        );
      }
    })();
  };

  useEffect(() => {
    const load = async () => {
      if (!user || !USE_JWT_AUTH) {
        setRows([]);
        return;
      }
      if (companyContext && !counterpartyId) {
        setRows([]);
        return;
      }
      try {
        const activities = await listEmissionActivities({
          scope: 3,
          category,
        });
        const verified = (activities || []).filter((activity) => {
          if (text(activity.legacy_source) !== "scope3_verified_activity_v1") return false;
          if (companyContext && counterpartyId) {
            return String(activity.counterparty_id || "") === counterpartyId;
          }
          return !companyContext ? !activity.counterparty_id : true;
        });
        const loaded: LeasedRow[] = verified.map((activity) => {
          const raw = asRecord(activity.raw);
          const inputs = asRecord(raw.inputs);
          const factor = asRecord(raw.factor || raw.factor_source);
          const kg = Number(activity.emissions_tco2e) * 1000;
          return {
            id: activity.id,
            dbId: activity.id,
            isExisting: true,
            reportingRole: (text(inputs.reporting_role) as "lessee" | "lessor") || defaultRole,
            consolidationApproach: text(inputs.consolidation_approach) || "operational_control",
            assetControlHolder: text(inputs.asset_control_holder) || "other_party",
            alreadyInScope12: text(inputs.already_in_scope_1_or_2) || "no",
            leaseType: text(inputs.lease_type),
            leaseStart: text(inputs.lease_start),
            leaseEnd: text(inputs.lease_end),
            activityDataBasis:
              text(inputs.activity_data_basis) === "longer_period_total"
                ? "longer_period_total"
                : "actual_consumption",
            assetType: text(inputs.asset_type) || "building",
            assetId: text(inputs.asset_id),
            country: text(inputs.country) || "United Kingdom",
            gridRegion: text(inputs.grid_region) || "national",
            method: (text(inputs.method) as LeasedMethod) || "purchased_electricity",
            energyForm: text(inputs.energy_form) || "purchased_heat",
            fuel: text(inputs.fuel),
            fuelCategory: text(inputs.fuel_category),
            quantity: Number(inputs.quantity) || Number(activity.quantity) || undefined,
            unit: text(inputs.unit || activity.unit) || "kWh",
            refrigerantGas: text(inputs.refrigerant_gas),
            leakageKg: undefined,
            chargeKg: undefined,
            leakageRatePercent: undefined,
            documentedEmissionsKg: undefined,
            allocationPercent: undefined,
            sourceDocument: text(factor.source_document),
            sourcePeriod: text(inputs.source_period || factor.source_period),
            screeningEligible: true,
            factorSource: [text(factor.publisher), text(factor.dataset_code), text(factor.boundary)]
              .filter(Boolean)
              .join(" · "),
            emissions: Number.isFinite(kg) ? kg : undefined,
          };
        });
        setRows(loaded);
      } catch {
        setRows([]);
      }
    };
    void load();
  }, [user, companyContext, counterpartyId, category, defaultRole, year]);

  useEffect(() => {
    if (!setEmissionData) return;
    setEmissionData((prev) => ({
      ...prev,
      scope3: {
        ...prev.scope3,
        [type === "upstream" ? "upstreamLeasedAssets" : "downstreamLeasedAssets"]: totalKg,
      },
    }));
  }, [totalKg, setEmissionData, type]);

  const saveRows = async () => {
    if (!USE_JWT_AUTH) {
      toast({
        title: "Authentication required",
        description: "Verified Category 8/13 saving requires signed-in JWT auth.",
        variant: "destructive",
      });
      return;
    }
    const candidates = rows.filter(
      (row) =>
        row.screeningEligible &&
        row.method &&
        row.assetId &&
        typeof row.emissions === "number" &&
        Number.isFinite(row.emissions),
    );
    if (candidates.length === 0) {
      toast({
        title: "Nothing to save",
        description: "Complete eligibility screening and a supported calculation first.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    setFactorError(null);
    try {
      for (const row of candidates) {
        const assessment = await getOrCreateDraftAssessment(framework, period);
        const saved = await saveScope3LeasedAssets({
          ...payloadFor(row),
          assessment_id: assessment.id,
          counterparty_id: companyContext && counterpartyId ? counterpartyId : null,
          activity_id: verifiedActivityId(row.dbId),
          client_entry_id: row.isExisting ? undefined : row.id,
        });
        const kg = Number(saved.calculation.emissions_kg);
        const factor = saved.calculation.factor || {};
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  dbId: saved.activity_id,
                  isExisting: true,
                  emissions: Number.isFinite(kg) ? kg : item.emissions,
                  factorSource: [
                    text(factor.publisher),
                    text(factor.dataset_code),
                    text(factor.boundary),
                  ]
                    .filter(Boolean)
                    .join(" · "),
                }
              : item,
          ),
        );
      }
      toast({
        title: "Saved",
        description: `${candidates.length} verified leased-asset ${candidates.length === 1 ? "row" : "rows"} saved.`,
      });
      onSaveAndNext?.();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Verified leased-asset save failed";
      setFactorError(message);
      toast({ title: "Save blocked", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const removeRow = (id: string) => {
    setDeleting((prev) => new Set(prev).add(id));
    setRows((prev) => prev.filter((row) => row.id !== id));
    setDeleting((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Lease type alone does not determine the category. Screening uses reporting role,
          consolidation approach, asset control, and whether emissions are already in Scope 1/2.
          Scope 1/2 totals are never copied into Category 8/13.
        </p>
      </div>

      <Scope3PeriodFields
        year={year}
        month={month}
        onYearChange={setYear}
        onMonthChange={setMonth}
      />

      {factorError ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {factorError}
        </div>
      ) : null}

      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.id} className="rounded-lg border p-4 space-y-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label>Reporting role</Label>
                <Select
                  value={row.reportingRole}
                  onValueChange={(v) => updateRow(row.id, { reportingRole: v as "lessee" | "lessor" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lessee">Lessee (Cat 8)</SelectItem>
                    <SelectItem value="lessor">Lessor (Cat 13)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Consolidation approach</Label>
                <Select
                  value={row.consolidationApproach}
                  onValueChange={(v) => updateRow(row.id, { consolidationApproach: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="operational_control">Operational control</SelectItem>
                    <SelectItem value="financial_control">Financial control</SelectItem>
                    <SelectItem value="equity_share">Equity share</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Asset control holder</Label>
                <Select
                  value={row.assetControlHolder}
                  onValueChange={(v) => updateRow(row.id, { assetControlHolder: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="other_party">Other party</SelectItem>
                    <SelectItem value="reporting_company">Reporting company</SelectItem>
                    <SelectItem value="shared_or_unclear">Shared / unclear</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Already in Scope 1/2?</Label>
                <Select
                  value={row.alreadyInScope12}
                  onValueChange={(v) => updateRow(row.id, { alreadyInScope12: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="no">No</SelectItem>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="unknown">Unknown</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label>Asset type</Label>
                <Select
                  value={row.assetType}
                  onValueChange={(v) => updateRow(row.id, { assetType: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="building">Building / facility</SelectItem>
                    <SelectItem value="vehicle">Vehicle</SelectItem>
                    <SelectItem value="equipment">Equipment</SelectItem>
                    <SelectItem value="infrastructure">Infrastructure</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Asset ID</Label>
                <Input
                  value={row.assetId}
                  onChange={(e) => updateRow(row.id, { assetId: e.target.value })}
                  placeholder="Lease / asset reference"
                />
              </div>
              <div>
                <Label>Country / location</Label>
                <Input
                  value={row.country}
                  onChange={(e) => updateRow(row.id, { country: e.target.value })}
                />
              </div>
              <div>
                <Label>Lease type (informational)</Label>
                <Input
                  value={row.leaseType}
                  onChange={(e) => updateRow(row.id, { leaseType: e.target.value })}
                  placeholder="Operating / finance — not decisive"
                />
              </div>
              <div>
                <Label>Lease start</Label>
                <Input
                  type="date"
                  value={row.leaseStart}
                  onChange={(e) => updateRow(row.id, { leaseStart: e.target.value })}
                />
              </div>
              <div>
                <Label>Lease end</Label>
                <Input
                  type="date"
                  value={row.leaseEnd}
                  onChange={(e) => updateRow(row.id, { leaseEnd: e.target.value })}
                />
              </div>
              <div>
                <Label>Activity data basis</Label>
                <Select
                  value={row.activityDataBasis}
                  onValueChange={(v) =>
                    updateRow(row.id, {
                      activityDataBasis: v as "actual_consumption" | "longer_period_total",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="actual_consumption">
                      Actual consumption for this lease period (no re-proration)
                    </SelectItem>
                    <SelectItem value="longer_period_total">
                      Longer-period total (scale to lease-active days)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Calculation method</Label>
                <Select
                  value={row.method}
                  onValueChange={(v) =>
                    updateRow(row.id, {
                      method: v as LeasedMethod,
                      unit:
                        v === "fuel_combustion"
                          ? "gallon"
                          : v === "refrigerant_leakage"
                            ? "kg"
                            : "kWh",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METHODS.map((method) => (
                      <SelectItem key={method.value} value={method.value}>
                        {method.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {row.method === "fuel_combustion" ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label>Fuel</Label>
                  <Input
                    value={row.fuel}
                    onChange={(e) => updateRow(row.id, { fuel: e.target.value })}
                    placeholder="EPA fuel name"
                  />
                </div>
                <div>
                  <Label>Fuel category</Label>
                  <Input
                    value={row.fuelCategory}
                    onChange={(e) => updateRow(row.id, { fuelCategory: e.target.value })}
                    placeholder="Optional if unambiguous"
                  />
                </div>
                <div>
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    value={row.quantity ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        quantity: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Select value={row.unit} onValueChange={(v) => updateRow(row.id, { unit: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gallon">gallon</SelectItem>
                      <SelectItem value="mmBtu">mmBtu</SelectItem>
                      <SelectItem value="short ton">short ton</SelectItem>
                      <SelectItem value="MMSCF">MMSCF</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : null}

            {row.method === "purchased_electricity" || row.method === "purchased_heat_steam" ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    value={row.quantity ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        quantity: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Select value={row.unit} onValueChange={(v) => updateRow(row.id, { unit: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="kWh">kWh</SelectItem>
                      <SelectItem value="MWh">MWh</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {row.method === "purchased_electricity" ? (
                  <div>
                    <Label>Grid region</Label>
                    <Input
                      value={row.gridRegion}
                      onChange={(e) => updateRow(row.id, { gridRegion: e.target.value })}
                    />
                  </div>
                ) : (
                  <div>
                    <Label>Energy form</Label>
                    <Select
                      value={row.energyForm}
                      onValueChange={(v) => updateRow(row.id, { energyForm: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="purchased_heat">Purchased heat</SelectItem>
                        <SelectItem value="purchased_steam">Purchased steam</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            ) : null}

            {row.method === "refrigerant_leakage" ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label>Refrigerant</Label>
                  <Input
                    value={row.refrigerantGas}
                    onChange={(e) => updateRow(row.id, { refrigerantGas: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Leakage (kg)</Label>
                  <Input
                    type="number"
                    value={row.leakageKg ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        leakageKg: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Charge (kg, estimated)</Label>
                  <Input
                    type="number"
                    value={row.chargeKg ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        chargeKg: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Leakage rate %</Label>
                  <Input
                    type="number"
                    value={row.leakageRatePercent ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        leakageRatePercent:
                          e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
            ) : null}

            {row.method === "documented_allocation" ? (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <Label>Documented emissions (kg CO2e)</Label>
                  <Input
                    type="number"
                    value={row.documentedEmissionsKg ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        documentedEmissionsKg:
                          e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Allocation %</Label>
                  <Input
                    type="number"
                    value={row.allocationPercent ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        allocationPercent:
                          e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Source period</Label>
                  <Input
                    value={row.sourcePeriod}
                    onChange={(e) => updateRow(row.id, { sourcePeriod: e.target.value })}
                    placeholder="YYYY or YYYY-MM"
                  />
                </div>
                <div>
                  <Label>Source document / evidence</Label>
                  <Input
                    value={row.sourceDocument}
                    onChange={(e) => updateRow(row.id, { sourceDocument: e.target.value })}
                    placeholder="Counterparty verification reference"
                  />
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="text-sm space-y-1">
                <div>
                  <span className="font-medium">Eligibility: </span>
                  {row.screeningMessage || "Complete screening fields."}
                </div>
                <div>
                  <span className="font-medium">Factor: </span>
                  {row.factorSource || "—"}
                </div>
                <div>
                  <span className="font-medium">Result: </span>
                  {typeof row.emissions === "number"
                    ? `${formatEmissions(row.emissions)} kg CO₂e`
                    : "—"}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={deleting.has(row.id)}
                onClick={() => removeRow(row.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={() => setRows((prev) => [...prev, newRow()])}>
          <Plus className="h-4 w-4 mr-2" />
          Add leased asset
        </Button>
        <Button type="button" onClick={() => void saveRows()} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? "Saving…" : "Save verified rows"}
        </Button>
        <div className="text-sm text-muted-foreground">
          Period total: {formatEmissions(totalKg)} kg CO₂e
        </div>
      </div>
    </div>
  );
};

export default LeasedAssetsSection;
