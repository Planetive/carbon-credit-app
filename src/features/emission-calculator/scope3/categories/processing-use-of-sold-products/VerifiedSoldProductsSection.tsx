import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { USE_JWT_AUTH } from "@/api/config";
import { ApiError } from "@/api/client";
import { getOrCreateDraftAssessment, listEmissionActivities } from "@/api/ghg";
import {
  calcScope3SoldProducts,
  saveScope3SoldProducts,
  screenScope3SoldProducts,
  verifiedActivityId,
  type SoldProductsCategory,
} from "@/api/scope3Verified";
import {
  Scope3PeriodFields,
  scope3Period,
} from "@/features/emission-calculator/scope3/verified/Scope3PeriodFields";
import { readSelectedReportingYear } from "@/features/emission-calculator/results/reportingYear";
import { formatEmissions } from "@/components/emissions/shared/utils";
import type { EmissionData } from "@/components/emissions/shared/types";
import type { ProductType } from "./types";

type Props = {
  productType: ProductType;
  framework?: "uk" | "epa";
  companyContext?: boolean;
  counterpartyId?: string;
  setEmissionData?: React.Dispatch<React.SetStateAction<EmissionData>>;
  onSaveAndNext?: () => void;
  onBack?: () => void;
};

type Row = {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  productName: string;
  productId: string;
  /** Cat 11 may be final or qualifying intermediate (fuels/feedstocks, direct use). */
  productClassification: "intermediate" | "final";
  quantitySold?: number;
  quantityUnit: string;
  country: string;
  gridRegion: string;
  processingActivity: string;
  usePhaseType: "direct" | "indirect";
  alreadyInScope12: string;
  alreadyInOtherScope3: string;
  method: string;
  fuel: string;
  fuelCategory: string;
  energyQuantity?: number;
  energyUnit: string;
  energyForm: string;
  lifetimeYears?: number;
  annualEnergyQuantity?: number;
  refrigerantGas: string;
  leakageKgPerUnitLifetime?: number;
  documentedEmissionsKg?: number;
  sourceDocument: string;
  screeningMessage?: string;
  screeningEligible?: boolean;
  factorSource?: string;
  emissions?: number;
};

const CAT10_METHODS = [
  { value: "processing_fuel", label: "Processing fuel combustion" },
  { value: "processing_electricity", label: "Processing purchased electricity" },
  { value: "processing_heat_steam", label: "Processing purchased heat/steam" },
  { value: "average_data", label: "Average-data intensity (blocked)" },
];

const CAT11_METHODS = [
  { value: "fuel_combustion_use", label: "Direct: fuel combustion in use" },
  { value: "electricity_use_lifetime", label: "Indirect: lifetime electricity use" },
  { value: "refrigerant_leakage_use", label: "Direct: lifetime refrigerant leakage" },
  { value: "documented_use_phase", label: "Documented use-phase emissions" },
  { value: "average_data", label: "Average-data intensity (blocked)" },
];

const PROCESSING_ACTIVITIES = [
  "Heating, melting, smelting",
  "Forging / Foundry operations",
  "Drying / Curing / Kilns",
  "Machining / cutting / shaping",
  "Mixing / blending (mechanical)",
  "Material forming (molding, extrusion)",
  "Textile processing (dyeing, washing)",
  "Other specified processing",
];

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export const VerifiedSoldProductsSection: React.FC<Props> = ({
  productType,
  framework = "uk",
  companyContext,
  counterpartyId,
  setEmissionData,
  onSaveAndNext,
  onBack,
}) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const category: SoldProductsCategory =
    productType === "intermediate" ? "processing_sold_products" : "use_of_sold_products";
  const isCat11 = productType === "final";
  const title =
    productType === "intermediate"
      ? "Category 10 — Processing of sold products"
      : "Category 11 — Use of sold products";
  const methods = productType === "intermediate" ? CAT10_METHODS : CAT11_METHODS;

  const [year, setYear] = useState(readSelectedReportingYear);
  const [month, setMonth] = useState("01");
  const period = scope3Period(year, month);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [factorError, setFactorError] = useState<string | null>(null);

  const newRow = (): Row => ({
    id: `sold-${productType}-${Date.now()}-${Math.random()}`,
    productName: "",
    productId: "",
    productClassification: productType === "intermediate" ? "intermediate" : "final",
    quantitySold: undefined,
    quantityUnit: "units",
    country: "United Kingdom",
    gridRegion: "national",
    processingActivity: productType === "intermediate" ? PROCESSING_ACTIVITIES[0] : "",
    usePhaseType: isCat11 ? "indirect" : "direct",
    alreadyInScope12: "no",
    alreadyInOtherScope3: "no",
    method:
      productType === "intermediate" ? "processing_electricity" : "electricity_use_lifetime",
    fuel: "",
    fuelCategory: "",
    energyQuantity: undefined,
    energyUnit: "kWh",
    energyForm: "purchased_heat",
    refrigerantGas: "",
    sourceDocument: "",
  });

  const totalKg = useMemo(
    () => rows.reduce((sum, row) => sum + (Number.isFinite(row.emissions) ? Number(row.emissions) : 0), 0),
    [rows],
  );

  const payloadFor = (row: Row) => ({
    category,
    method: row.method,
    period,
    product_classification:
      productType === "intermediate" ? "intermediate" : row.productClassification,
    product_name: row.productName || row.productId,
    product_id: row.productId,
    country: row.country,
    quantity_sold: row.quantitySold ?? 0,
    quantity_unit: row.quantityUnit,
    processing_activity: productType === "intermediate" ? row.processingActivity : null,
    use_phase_type: isCat11 ? row.usePhaseType : null,
    already_in_scope_1_or_2: row.alreadyInScope12,
    already_in_other_scope3: row.alreadyInOtherScope3,
    grid_region: row.gridRegion,
    energy_form: row.energyForm,
    fuel: row.fuel || null,
    fuel_category: row.fuelCategory || null,
    energy_quantity: row.energyQuantity ?? null,
    energy_unit: row.energyUnit || null,
    lifetime_years: row.lifetimeYears ?? null,
    annual_energy_quantity: row.annualEnergyQuantity ?? null,
    refrigerant_gas: row.refrigerantGas || null,
    leakage_kg_per_unit_lifetime: row.leakageKgPerUnitLifetime ?? null,
    documented_emissions_kg: row.documentedEmissionsKg ?? null,
    source_document: row.sourceDocument || null,
  });

  const updateRow = (id: string, patch: Partial<Row>) => {
    let snapshot: Row | null = null;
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
        const screening = await screenScope3SoldProducts({
          category,
          product_classification:
            productType === "intermediate" ? "intermediate" : snap.productClassification,
          already_in_scope_1_or_2: snap.alreadyInScope12,
          already_in_other_scope3: snap.alreadyInOtherScope3,
          processing_activity: productType === "intermediate" ? snap.processingActivity : null,
          use_phase_type: isCat11 ? snap.usePhaseType : null,
        });
        const eligible = Boolean(screening.eligible);
        const screeningMessage = text(screening.explanation || screening.error);
        if (!eligible || !snap.productId || typeof snap.quantitySold !== "number") {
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
        const calculated = await calcScope3SoldProducts(payloadFor(snap));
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
                  screeningMessage: screeningMessage || "Eligible.",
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
              : "Sold-product calculation unavailable";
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
        const activities = await listEmissionActivities({ scope: 3, category });
        const verified = (activities || []).filter((activity) => {
          if (text(activity.legacy_source) !== "scope3_verified_activity_v1") return false;
          if (companyContext && counterpartyId) {
            return String(activity.counterparty_id || "") === counterpartyId;
          }
          return !companyContext ? !activity.counterparty_id : true;
        });
        setRows(
          verified.map((activity) => {
            const raw = asRecord(activity.raw);
            const inputs = asRecord(raw.inputs);
            const factor = asRecord(raw.factor || raw.factor_source);
            const kg = Number(activity.emissions_tco2e) * 1000;
            return {
              id: activity.id,
              dbId: activity.id,
              isExisting: true,
              productName: text(inputs.product_name),
              productId: text(inputs.product_id),
              productClassification:
                text(inputs.product_classification) === "intermediate"
                  ? "intermediate"
                  : "final",
              quantitySold: Number(inputs.quantity_sold) || undefined,
              quantityUnit: text(inputs.quantity_unit) || "units",
              country: text(inputs.country) || "United Kingdom",
              gridRegion: text(inputs.grid_region) || "national",
              processingActivity: text(inputs.processing_activity) || PROCESSING_ACTIVITIES[0],
              usePhaseType:
                text(inputs.use_phase_type) === "direct" ? "direct" : "indirect",
              alreadyInScope12: text(inputs.already_in_scope_1_or_2) || "no",
              alreadyInOtherScope3: text(inputs.already_in_other_scope3) || "no",
              method: text(inputs.method) || methods[0].value,
              fuel: text(inputs.fuel),
              fuelCategory: "",
              energyQuantity: Number(inputs.energy_quantity) || undefined,
              energyUnit: text(inputs.energy_unit) || "kWh",
              energyForm: "purchased_heat",
              lifetimeYears: Number(inputs.lifetime_years) || undefined,
              annualEnergyQuantity: Number(inputs.annual_energy_quantity) || undefined,
              refrigerantGas: "",
              leakageKgPerUnitLifetime: undefined,
              documentedEmissionsKg: undefined,
              sourceDocument: text(factor.source_document),
              screeningEligible: true,
              factorSource: [text(factor.publisher), text(factor.dataset_code), text(factor.boundary)]
                .filter(Boolean)
                .join(" · "),
              emissions: Number.isFinite(kg) ? kg : undefined,
            } as Row;
          }),
        );
      } catch {
        setRows([]);
      }
    };
    void load();
  }, [user, companyContext, counterpartyId, category, year, methods]);

  useEffect(() => {
    if (!setEmissionData) return;
    setEmissionData((prev) => ({
      ...prev,
      scope3: {
        ...prev.scope3,
        [category]: totalKg,
      },
    }));
  }, [totalKg, setEmissionData, category]);

  const saveRows = async () => {
    if (!USE_JWT_AUTH) {
      toast({
        title: "Authentication required",
        description: "Verified Category 10/11 saving requires signed-in JWT auth.",
        variant: "destructive",
      });
      return;
    }
    const candidates = rows.filter(
      (row) =>
        row.screeningEligible &&
        row.productId &&
        typeof row.emissions === "number" &&
        Number.isFinite(row.emissions),
    );
    if (candidates.length === 0) {
      toast({
        title: "Nothing to save",
        description: "Complete eligibility and a supported calculation first.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    setFactorError(null);
    try {
      for (const row of candidates) {
        const assessment = await getOrCreateDraftAssessment(framework, period);
        const saved = await saveScope3SoldProducts({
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
      toast({ title: "Saved", description: `${candidates.length} verified row(s) saved.` });
      onSaveAndNext?.();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Verified sold-product save failed";
      setFactorError(message);
      toast({ title: "Save blocked", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {productType === "intermediate"
              ? "Category 10 only: intermediate products with an explicit downstream processing activity. Do not assume all sold products are processed the same way."
              : "Category 11 use-phase: final products, or qualifying intermediate fuels/feedstocks with direct use-phase emissions. Lifetime emissions of products sold in the reporting period are attributed to that period."}
          </p>
        </div>
        {onBack ? (
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        ) : null}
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
                <Label>Product name</Label>
                <Input
                  value={row.productName}
                  onChange={(e) => updateRow(row.id, { productName: e.target.value })}
                />
              </div>
              <div>
                <Label>Product ID</Label>
                <Input
                  value={row.productId}
                  onChange={(e) => updateRow(row.id, { productId: e.target.value })}
                />
              </div>
              <div>
                <Label>Quantity sold</Label>
                <Input
                  type="number"
                  value={row.quantitySold ?? ""}
                  onChange={(e) =>
                    updateRow(row.id, {
                      quantitySold: e.target.value === "" ? undefined : Number(e.target.value),
                    })
                  }
                />
              </div>
              <div>
                <Label>Quantity unit</Label>
                <Input
                  value={row.quantityUnit}
                  onChange={(e) => updateRow(row.id, { quantityUnit: e.target.value })}
                />
              </div>
              <div>
                <Label>Country / processing or use location</Label>
                <Input
                  value={row.country}
                  onChange={(e) => updateRow(row.id, { country: e.target.value })}
                />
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
              <div>
                <Label>Already in other Scope 3?</Label>
                <Select
                  value={row.alreadyInOtherScope3}
                  onValueChange={(v) => updateRow(row.id, { alreadyInOtherScope3: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="no">No</SelectItem>
                    <SelectItem value="yes">Yes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Method</Label>
                <Select value={row.method} onValueChange={(v) => updateRow(row.id, { method: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {methods.map((method) => (
                      <SelectItem key={method.value} value={method.value}>
                        {method.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {productType === "intermediate" ? (
              <div>
                <Label>Downstream processing activity</Label>
                <Select
                  value={row.processingActivity}
                  onValueChange={(v) => updateRow(row.id, { processingActivity: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROCESSING_ACTIVITIES.map((activity) => (
                      <SelectItem key={activity} value={activity}>
                        {activity}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Product classification</Label>
                  <Select
                    value={row.productClassification}
                    onValueChange={(v) => {
                      const next = v as "intermediate" | "final";
                      updateRow(row.id, {
                        productClassification: next,
                        usePhaseType: next === "intermediate" ? "direct" : row.usePhaseType,
                        method:
                          next === "intermediate"
                            ? "fuel_combustion_use"
                            : row.usePhaseType === "indirect"
                              ? "electricity_use_lifetime"
                              : row.method,
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="final">Final product</SelectItem>
                      <SelectItem value="intermediate">
                        Intermediate (fuels / feedstocks, direct use only)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Use-phase type</Label>
                  <Select
                    value={row.usePhaseType}
                    onValueChange={(v) =>
                      updateRow(row.id, {
                        usePhaseType: v as "direct" | "indirect",
                        productClassification:
                          v === "indirect" ? "final" : row.productClassification,
                        method:
                          v === "indirect"
                            ? "electricity_use_lifetime"
                            : "fuel_combustion_use",
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="direct">Direct use-phase</SelectItem>
                      <SelectItem
                        value="indirect"
                        disabled={row.productClassification === "intermediate"}
                      >
                        Indirect use-phase
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {(row.method === "processing_fuel" || row.method === "fuel_combustion_use") && (
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label>Fuel</Label>
                  <Input value={row.fuel} onChange={(e) => updateRow(row.id, { fuel: e.target.value })} />
                </div>
                <div>
                  <Label>Fuel category</Label>
                  <Input
                    value={row.fuelCategory}
                    onChange={(e) => updateRow(row.id, { fuelCategory: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Fuel quantity</Label>
                  <Input
                    type="number"
                    value={row.energyQuantity ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        energyQuantity: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Select
                    value={row.energyUnit}
                    onValueChange={(v) => updateRow(row.id, { energyUnit: v })}
                  >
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
            )}

            {(row.method === "processing_electricity" ||
              row.method === "processing_heat_steam") && (
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label>Energy quantity</Label>
                  <Input
                    type="number"
                    value={row.energyQuantity ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        energyQuantity: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Select
                    value={row.energyUnit}
                    onValueChange={(v) => updateRow(row.id, { energyUnit: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="kWh">kWh</SelectItem>
                      <SelectItem value="MWh">MWh</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {row.method === "processing_electricity" ? (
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
            )}

            {row.method === "electricity_use_lifetime" ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label>Lifetime years</Label>
                  <Input
                    type="number"
                    value={row.lifetimeYears ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        lifetimeYears: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Annual kWh per unit</Label>
                  <Input
                    type="number"
                    value={row.annualEnergyQuantity ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        annualEnergyQuantity:
                          e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Grid region</Label>
                  <Input
                    value={row.gridRegion}
                    onChange={(e) => updateRow(row.id, { gridRegion: e.target.value })}
                  />
                </div>
              </div>
            ) : null}

            {row.method === "refrigerant_leakage_use" ? (
              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <Label>Refrigerant</Label>
                  <Input
                    value={row.refrigerantGas}
                    onChange={(e) => updateRow(row.id, { refrigerantGas: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Lifetime leakage kg / unit</Label>
                  <Input
                    type="number"
                    value={row.leakageKgPerUnitLifetime ?? ""}
                    onChange={(e) =>
                      updateRow(row.id, {
                        leakageKgPerUnitLifetime:
                          e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
            ) : null}

            {row.method === "documented_use_phase" ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Documented lifetime emissions (kg CO2e)</Label>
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
                  <Label>Source document</Label>
                  <Input
                    value={row.sourceDocument}
                    onChange={(e) => updateRow(row.id, { sourceDocument: e.target.value })}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-start justify-between gap-3 text-sm">
              <div className="space-y-1">
                <div>
                  <span className="font-medium">Eligibility: </span>
                  {row.screeningMessage || "Complete fields."}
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
              <Button type="button" variant="ghost" size="sm" onClick={() => setRows((p) => p.filter((r) => r.id !== row.id))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={() => setRows((prev) => [...prev, newRow()])}>
          <Plus className="h-4 w-4 mr-2" />
          Add product row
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
