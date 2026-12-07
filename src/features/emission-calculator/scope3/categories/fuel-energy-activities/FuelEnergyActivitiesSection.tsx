import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Save, Trash2, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  deleteScope3CategoryEntry,
  fetchScope3CategoryEntries,
  insertScope3CategoryEntries,
  updateScope3CategoryEntry,
} from "@/features/scope3/adapters/scope3SupabaseAdapter";
import { USE_JWT_AUTH } from "@/api/config";
import { ApiError } from "@/api/client";
import {
  deleteEmissionActivity,
  getOrCreateDraftAssessment,
  listEmissionActivities,
} from "@/api/ghg";
import {
  calcScope3FuelEnergy,
  saveScope3FuelEnergy,
  verifiedActivityId,
  type Category3Activity,
  type Category3EnergyType,
} from "@/api/scope3Verified";
import type { EmissionData } from "@/components/emissions/shared/types";
import type {
  FuelEnergyActivityType,
  FuelEnergyPurchasedType,
  FuelEnergyRow,
} from "@/components/emissions/scope3/types/scope3Types";
import { useEmissionSync } from "@/components/emissions/scope3/hooks/useEmissionSync";
import {
  Scope3PeriodFields,
  scope3Period,
} from "@/features/emission-calculator/scope3/verified/Scope3PeriodFields";
import {
  readSelectedReportingYear,
  reportingYearFromPeriod,
} from "@/features/emission-calculator/results/reportingYear";
import { SCOPE3_ACCOUNTING_VERSION } from "@/features/emission-calculator/results/scope3Results";

interface FuelEnergyActivitiesSectionProps {
  user: { id: string } | null;
  companyContext?: boolean;
  counterpartyId?: string;
  framework?: "uk" | "epa";
  emissionData: EmissionData;
  setEmissionData: React.Dispatch<React.SetStateAction<EmissionData>>;
  onSaveAndNext?: () => void;
  onInventoryChanged?: () => void;
}

const DESNZ_ACTIVITY_A_FUELS = [
  "Natural gas",
  "Natural gas (100% mineral blend)",
  "LPG",
  "CNG",
  "LNG",
  "Propane",
  "Butane",
  "Gas oil",
  "Fuel oil",
  "Burning oil",
  "Diesel (average biofuel blend)",
  "Diesel (100% mineral diesel)",
  "Petrol (average biofuel blend)",
  "Petrol (100% mineral petrol)",
  "Coal (industrial)",
  "Coal (domestic)",
  "Coking coal",
] as const;

const ACTIVITY_A_UNITS = [
  "litres",
  "tonnes",
  "cubic metres",
  "kWh (Gross CV)",
  "kWh (Net CV)",
] as const;

type BoundaryOption = { value: string; label: string };

function boundaryOptions(
  activity: FuelEnergyActivityType | "" | undefined,
  energy: FuelEnergyPurchasedType | "" | undefined,
): BoundaryOption[] {
  if (activity === "A") {
    return [{ value: "wtt_fuels", label: "WTT fuels (upstream)" }];
  }
  if (activity === "B" && energy === "electricity") {
    return [
      { value: "wtt_electricity_generation", label: "WTT electricity (generation)" },
      { value: "wtt_electricity_td", label: "WTT of T&D losses (upstream)" },
    ];
  }
  if (activity === "C" && energy === "electricity") {
    return [{ value: "transmission_and_distribution", label: "T&D losses (direct)" }];
  }
  if (activity === "B" && energy === "district_heat_steam") {
    return [
      { value: "wtt_heat_steam", label: "WTT district heat/steam" },
      { value: "wtt_heat_distribution", label: "WTT of heat distribution (upstream)" },
    ];
  }
  if (activity === "C" && energy === "district_heat_steam") {
    return [{ value: "transmission_and_distribution", label: "District heat distribution losses" }];
  }
  if (activity === "B" && energy === "onsite_heat_steam") {
    return [{ value: "wtt_heat_steam", label: "WTT onsite heat/steam" }];
  }
  return [];
}

function defaultBoundary(
  activity: FuelEnergyActivityType | "" | undefined,
  energy: FuelEnergyPurchasedType | "" | undefined,
): string {
  return boundaryOptions(activity, energy)[0]?.value || "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

export const FuelEnergyActivitiesSection: React.FC<FuelEnergyActivitiesSectionProps> = ({
  user,
  companyContext,
  counterpartyId,
  framework = "uk",
  emissionData: _emissionData,
  setEmissionData,
  onSaveAndNext,
  onInventoryChanged,
}) => {
  const { toast } = useToast();

  const [calcRows, setCalcRows] = useState<FuelEnergyRow[]>([]);
  const [existingCalc, setExistingCalc] = useState<FuelEnergyRow[]>([]);
  const [noteRows, setNoteRows] = useState<FuelEnergyRow[]>([]);
  const [existingNotes, setExistingNotes] = useState<FuelEnergyRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [deleting, setDeleting] = useState<Set<string>>(new Set());
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [year, setYear] = useState(readSelectedReportingYear);
  const [month, setMonth] = useState("01");
  const [factorError, setFactorError] = useState<string | null>(null);
  const [scope2Options, setScope2Options] = useState<
    {
      id: string;
      label: string;
      quantity: number;
      unit: "kWh" | "MWh";
      category: string;
      period?: string;
      country?: string;
      assessmentId?: string;
    }[]
  >([]);
  const [scope1Options, setScope1Options] = useState<
    {
      id: string;
      label: string;
      fuel: string;
      quantity: number;
      unit: string;
      period?: string;
      assessmentId?: string;
    }[]
  >([]);
  const period = scope3Period(year, month);

  const newCalcRow = (): FuelEnergyRow => ({
    id: `fera-calc-${Date.now()}-${Math.random()}`,
    activityType: "B",
    purchasedEnergyType: "electricity",
    fuelType: "",
    quantity: undefined,
    unit: "kWh",
    country: "United Kingdom",
    gridRegion: "national",
    factorBoundary: "wtt_electricity_generation",
    linkedScope2ActivityId: "",
    linkedScope1ActivityId: "",
    factorSource: undefined,
    emissions: undefined,
    extraction: "",
    distance: undefined,
    refining: "",
    isNoteOnly: false,
  });

  const newNoteRow = (): FuelEnergyRow => ({
    id: `fera-note-${Date.now()}-${Math.random()}`,
    extraction: "",
    distance: undefined,
    refining: "",
    emissions: undefined,
    isNoteOnly: true,
  });

  const updateCalcRow = (id: string, patch: Partial<FuelEnergyRow>) => {
    let snapshot: FuelEnergyRow | null = null;
    setCalcRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const updated: FuelEnergyRow = { ...r, ...patch };
        if (
          patch.activityType !== undefined ||
          patch.purchasedEnergyType !== undefined
        ) {
          const opts = boundaryOptions(updated.activityType, updated.purchasedEnergyType);
          if (!opts.some((o) => o.value === updated.factorBoundary)) {
            updated.factorBoundary = opts[0]?.value || "";
          }
        }
        updated.emissions = undefined;
        updated.factorSource = undefined;
        snapshot = updated;
        return updated;
      }),
    );

    const activityAReady =
      snapshot?.activityType === "A" &&
      (snapshot.linkedScope1ActivityId ||
        (snapshot.fuelType &&
          typeof snapshot.quantity === "number" &&
          snapshot.quantity > 0 &&
          snapshot.unit));
    const activityBCReady =
      snapshot &&
      (snapshot.activityType === "B" || snapshot.activityType === "C") &&
      snapshot.factorBoundary &&
      (snapshot.linkedScope2ActivityId ||
        (snapshot.purchasedEnergyType &&
          typeof snapshot.quantity === "number" &&
          snapshot.quantity > 0 &&
          snapshot.unit));

    if (USE_JWT_AUTH && snapshot && snapshot.activityType && (activityAReady || activityBCReady)) {
      const snap = snapshot;
      void (async () => {
        setFactorError(null);
        try {
          const linkedS2 = Boolean(snap.linkedScope2ActivityId);
          const linkedS1 = Boolean(snap.linkedScope1ActivityId);
          const calculated = await calcScope3FuelEnergy({
            activity: snap.activityType as Category3Activity,
            purchased_energy_type:
              snap.activityType === "A" || linkedS2
                ? undefined
                : (snap.purchasedEnergyType as Category3EnergyType),
            fuel_type:
              snap.activityType === "A" && !linkedS1 ? snap.fuelType || undefined : undefined,
            quantity: linkedS1 || linkedS2 ? undefined : snap.quantity,
            unit: linkedS1 || linkedS2 ? undefined : snap.unit || "kWh",
            period: linkedS1 || linkedS2 ? undefined : period,
            country: linkedS1 || linkedS2 ? undefined : snap.country || "United Kingdom",
            grid_region: snap.gridRegion || "national",
            factor_boundary:
              snap.activityType === "A" ? "wtt_fuels" : snap.factorBoundary || null,
            linked_scope2_activity_id: snap.linkedScope2ActivityId || null,
            linked_scope1_activity_id: snap.linkedScope1ActivityId || null,
          });
          const kg = Number(calculated.emissions_kg);
          const factor = calculated.factor || {};
          const source = [
            text(factor.publisher),
            text(factor.flat_file_id),
            text(factor.boundary),
            text(factor.factor_value) ? `${text(factor.factor_value)} kg CO2e/kWh` : "",
          ]
            .filter(Boolean)
            .join(" · ");
          setCalcRows((prev) =>
            prev.map((r) => {
              if (r.id !== id) return r;
              if (r.quantity !== snap.quantity || r.factorBoundary !== snap.factorBoundary) {
                return r;
              }
              return {
                ...r,
                emissions: Number.isFinite(kg) ? kg : undefined,
                factorSource: source || undefined,
              };
            }),
          );
        } catch (err) {
          const message =
            err instanceof ApiError
              ? err.message
              : err instanceof Error
                ? err.message
                : "Category 3 factor unavailable";
          setFactorError(message);
          setCalcRows((prev) =>
            prev.map((r) =>
              r.id === id ? { ...r, emissions: undefined, factorSource: undefined } : r,
            ),
          );
        }
      })();
    }
  };

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      if (companyContext && !counterpartyId) {
        setCalcRows([]);
        setExistingCalc([]);
        setNoteRows([]);
        setExistingNotes([]);
        setIsInitialLoad(false);
        return;
      }
      try {
        if (USE_JWT_AUTH) {
          const [activities, scope2, scope1] = await Promise.all([
            listEmissionActivities({
              scope: 3,
              category: "fuel_energy_activities",
              legacy_source: SCOPE3_ACCOUNTING_VERSION,
            }),
            listEmissionActivities({ scope: 2 }),
            listEmissionActivities({ scope: 1 }),
          ]);

          const verifiedRows: FuelEnergyRow[] = (activities || [])
            .filter((activity) => {
              const raw = asRecord(activity.raw);
              const meta = asRecord(raw.activity_meta);
              const activityYear = reportingYearFromPeriod(String(meta.period || ""));
              if (activityYear !== year) return false;
              if (companyContext && counterpartyId) {
                return String(activity.counterparty_id || "") === counterpartyId;
              }
              return !companyContext ? !activity.counterparty_id : true;
            })
            .map((activity) => {
              const raw = asRecord(activity.raw);
              const inputs = asRecord(raw.inputs);
              const factor = asRecord(raw.factor || raw.factor_source);
              const kg = Number(activity.emissions_tco2e) * 1000;
              const act = (text(inputs.ghg_protocol_activity) || "B") as FuelEnergyActivityType;
              return {
                id: activity.id,
                dbId: activity.id,
                isExisting: true,
                activityType: act,
                purchasedEnergyType: (text(inputs.purchased_energy_type) ||
                  "electricity") as FuelEnergyPurchasedType,
                fuelType: text(inputs.desnz_fuel || inputs.fuel_type),
                quantity: Number(activity.quantity),
                unit: text(activity.unit) || "kWh",
                country: text(inputs.country) || "United Kingdom",
                gridRegion: text(inputs.grid_region) || "national",
                factorBoundary: text(inputs.factor_boundary),
                linkedScope2ActivityId: text(inputs.linked_scope2_activity_id),
                linkedScope1ActivityId: text(inputs.linked_scope1_activity_id),
                factorSource: [
                  text(factor.publisher),
                  text(factor.flat_file_id),
                  text(factor.boundary),
                ]
                  .filter(Boolean)
                  .join(" · "),
                emissions: Number.isFinite(kg) ? kg : undefined,
                extraction: "",
                distance: undefined,
                refining: "",
                isNoteOnly: false,
              };
            });
          setExistingCalc(verifiedRows);
          setCalcRows(verifiedRows.length > 0 ? verifiedRows : []);

          const s1Options = (scope1 || [])
            .filter((a) => {
              const cat = text(a.category).toLowerCase();
              return cat.includes("stationary") || cat.includes("mobile");
            })
            .map((a) => {
              const raw = asRecord(a.raw);
              const meta = asRecord(raw.activity_meta);
              const inputs = asRecord(raw.inputs);
              const fuel = text(inputs.fuel || inputs.fuel_type);
              const qty = Number(inputs.quantity ?? inputs.fuel_quantity ?? a.quantity);
              const unit = text(inputs.unit || inputs.fuel_unit || a.unit);
              const linkedPeriod = text(meta.period || inputs.period);
              return {
                id: a.id,
                label: `${a.category} · ${fuel} · ${qty} ${unit}${linkedPeriod ? ` · ${linkedPeriod}` : ""}`,
                fuel,
                quantity: qty,
                unit,
                period: linkedPeriod || undefined,
                assessmentId: text(a.assessment_id) || undefined,
              };
            });
          setScope1Options(s1Options);

          const linkedOptions = (scope2 || [])
            .filter((a) => {
              const cat = text(a.category).toLowerCase();
              return (
                cat.includes("electricity") ||
                cat.includes("heat") ||
                cat.includes("steam")
              );
            })
            .map((a) => {
              const raw = asRecord(a.raw);
              const meta = asRecord(raw.activity_meta);
              const inputs = asRecord(raw.inputs);
              const linkedPeriod = text(meta.period || inputs.period);
              return {
                id: a.id,
                label: `${a.category} · ${a.quantity} ${a.unit}${linkedPeriod ? ` · ${linkedPeriod}` : ""}`.trim(),
                quantity: Number(a.quantity),
                unit: (text(a.unit) === "MWh" ? "MWh" : "kWh") as "kWh" | "MWh",
                category: text(a.category),
                period: linkedPeriod || undefined,
                country: text(meta.country || inputs.country) || "United Kingdom",
                assessmentId: text(a.assessment_id) || undefined,
              };
            });
          setScope2Options(linkedOptions);
        }

        const noteData = await fetchScope3CategoryEntries(
          "scope3_fuel_energy_activities",
          user.id,
          !!companyContext,
          counterpartyId,
        );
        const loadedNotes: FuelEnergyRow[] = (noteData || []).map((entry) => ({
          id: crypto.randomUUID(),
          dbId: String(entry.id),
          isExisting: true,
          extraction: entry.extraction || "",
          distance: entry.distance || undefined,
          refining: entry.refining || "",
          emissions: undefined,
          isNoteOnly: true,
        }));
        setExistingNotes(loadedNotes);
        setNoteRows(loadedNotes);
      } catch (error: unknown) {
        const err = error as { message?: string };
        toast({
          title: "Error",
          description: err.message || "Failed to load Category 3 activities",
          variant: "destructive",
        });
      } finally {
        setIsInitialLoad(false);
      }
    };
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on identity/year only
  }, [user, companyContext, counterpartyId, year]);

  // Notes never sync as verified Category 3 emissions.
  useEmissionSync({
    category: "fuel_energy_activities",
    rows: calcRows,
    isInitialLoad,
    mapRowToEntry: (r) =>
      USE_JWT_AUTH &&
      r.activityType &&
      r.purchasedEnergyType &&
      typeof r.quantity === "number" &&
      r.quantity > 0 &&
      typeof r.emissions === "number"
        ? {
            id: r.id,
            category: "fuel_energy_activities",
            activity: `Cat3-${r.activityType} ${r.purchasedEnergyType}`,
            unit: r.unit || "kWh",
            quantity: r.quantity,
            emissions: r.emissions,
          }
        : null,
    setEmissionData,
  });

  const totalVerifiedKg = useMemo(
    () => calcRows.reduce((sum, r) => sum + (typeof r.emissions === "number" ? r.emissions : 0), 0),
    [calcRows],
  );

  const saveCalc = async () => {
    if (!user) {
      toast({ title: "Sign in required", description: "Please log in to save.", variant: "destructive" });
      return;
    }
    if (!USE_JWT_AUTH) {
      toast({
        title: "Verified save required",
        description: "Category 3 B/C saves require authenticated API access.",
        variant: "destructive",
      });
      return;
    }

    const candidates = calcRows.filter((r) => {
      if (!r.activityType) return false;
      if (r.activityType === "A") {
        return Boolean(
          r.linkedScope1ActivityId ||
            (r.fuelType && typeof r.quantity === "number" && r.quantity > 0 && r.unit),
        );
      }
      return Boolean(
        r.factorBoundary &&
          (r.linkedScope2ActivityId ||
            (r.purchasedEnergyType &&
              typeof r.quantity === "number" &&
              r.quantity > 0 &&
              r.unit)),
      );
    });
    if (candidates.length === 0) {
      toast({ title: "Nothing to save", description: "Add a complete Activity B or C row first." });
      return;
    }

    setSaving(true);
    setFactorError(null);
    try {
      for (const r of candidates) {
        const linkedS2 = Boolean(r.linkedScope2ActivityId);
        const linkedS1 = Boolean(r.linkedScope1ActivityId);
        const linkedOpt = linkedS1
          ? scope1Options.find((o) => o.id === r.linkedScope1ActivityId)
          : linkedS2
            ? scope2Options.find((o) => o.id === r.linkedScope2ActivityId)
            : undefined;
        const assessment = linkedOpt?.assessmentId
          ? { id: linkedOpt.assessmentId }
          : await getOrCreateDraftAssessment(framework, period);
        const saved = await saveScope3FuelEnergy({
          activity: r.activityType as Category3Activity,
          purchased_energy_type:
            r.activityType === "A" || linkedS2
              ? undefined
              : (r.purchasedEnergyType as Category3EnergyType),
          fuel_type: r.activityType === "A" && !linkedS1 ? r.fuelType || undefined : undefined,
          quantity: linkedS1 || linkedS2 ? undefined : r.quantity,
          unit: linkedS1 || linkedS2 ? undefined : r.unit || "kWh",
          period: linkedS1 || linkedS2 ? undefined : period,
          assessment_id: assessment.id,
          counterparty_id: companyContext && counterpartyId ? counterpartyId : null,
          activity_id: verifiedActivityId(r.dbId),
          client_entry_id: linkedS1 || linkedS2 ? undefined : r.id,
          country: linkedS1 || linkedS2 ? undefined : r.country || "United Kingdom",
          grid_region: r.gridRegion || "national",
          factor_boundary: r.activityType === "A" ? "wtt_fuels" : r.factorBoundary || null,
          linked_scope2_activity_id: r.linkedScope2ActivityId || null,
          linked_scope1_activity_id: r.linkedScope1ActivityId || null,
        });
        const kg = Number(saved.calculation.emissions_kg);
        const factor = saved.calculation.factor || {};
        setCalcRows((prev) =>
          prev.map((row) =>
            row.id === r.id
              ? {
                  ...row,
                  dbId: saved.activity_id,
                  isExisting: true,
                  emissions: Number.isFinite(kg) ? kg : undefined,
                  factorSource: [
                    text(factor.publisher),
                    text(factor.flat_file_id),
                    text(factor.boundary),
                  ]
                    .filter(Boolean)
                    .join(" · "),
                }
              : row,
          ),
        );
      }
      setExistingCalc([...calcRows]);
      toast({
        title: "Verified Category 3 saved",
        description: `Saved ${candidates.length} activit${candidates.length === 1 ? "y" : "ies"} for ${period}.`,
      });
      onInventoryChanged?.();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Failed to save Category 3 activity";
      setFactorError(message);
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const deleteCalcRow = async (id: string) => {
    const row = calcRows.find((r) => r.id === id);
    if (!row) return;
    if (!row.dbId || !verifiedActivityId(row.dbId)) {
      setCalcRows((prev) => prev.filter((r) => r.id !== id));
      return;
    }
    if (!confirm("Delete this verified Category 3 activity?")) return;
    setDeleting((prev) => new Set(prev).add(id));
    try {
      await deleteEmissionActivity(row.dbId);
      setCalcRows((prev) => prev.filter((r) => r.id !== id));
      setExistingCalc((prev) => prev.filter((r) => r.id !== id));
      toast({ title: "Deleted", description: "Verified activity deleted." });
      onInventoryChanged?.();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({
        title: "Error",
        description: err.message || "Failed to delete",
        variant: "destructive",
      });
    } finally {
      setDeleting((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const saveNotes = async () => {
    if (!user) return;
    const newEntries = noteRows.filter(
      (r) => (r.extraction || r.refining || typeof r.distance === "number") && !r.isExisting,
    );
    const changedExisting = noteRows.filter((r) => {
      if (!r.isExisting || !r.dbId) return false;
      const existing = existingNotes.find((e) => e.dbId === r.dbId);
      if (!existing) return false;
      return (
        existing.extraction !== r.extraction ||
        existing.distance !== r.distance ||
        existing.refining !== r.refining
      );
    });
    if (newEntries.length === 0 && changedExisting.length === 0) {
      toast({ title: "Nothing to save", description: "No note changes." });
      return;
    }
    setSavingNotes(true);
    try {
      if (newEntries.length > 0) {
        await insertScope3CategoryEntries(
          "scope3_fuel_energy_activities",
          newEntries.map((r) => ({
            user_id: user.id,
            counterparty_id: companyContext && counterpartyId ? counterpartyId : null,
            extraction: r.extraction,
            distance: r.distance ?? 0,
            refining: r.refining,
            emissions: 0,
          })),
        );
      }
      if (changedExisting.length > 0) {
        await Promise.all(
          changedExisting.map((r) =>
            updateScope3CategoryEntry("scope3_fuel_energy_activities", r.dbId!, {
              extraction: r.extraction,
              distance: r.distance ?? 0,
              refining: r.refining,
              emissions: 0,
            }),
          ),
        );
      }
      const data = await fetchScope3CategoryEntries(
        "scope3_fuel_energy_activities",
        user.id,
        !!companyContext,
        counterpartyId,
      );
      const loaded: FuelEnergyRow[] = (data || []).map((entry) => ({
        id: crypto.randomUUID(),
        dbId: String(entry.id),
        isExisting: true,
        extraction: entry.extraction || "",
        distance: entry.distance || undefined,
        refining: entry.refining || "",
        isNoteOnly: true,
      }));
      setExistingNotes(loaded);
      setNoteRows(loaded);
      toast({ title: "Notes saved", description: "Notes are not verified emissions." });
    } catch (e: unknown) {
      const err = e as { message?: string };
      toast({ title: "Error", description: err.message || "Failed to save notes", variant: "destructive" });
    } finally {
      setSavingNotes(false);
    }
  };

  const deleteNoteRow = async (id: string) => {
    const row = noteRows.find((r) => r.id === id);
    if (!row?.dbId) {
      setNoteRows((prev) => prev.filter((r) => r.id !== id));
      return;
    }
    if (!confirm("Delete this note?")) return;
    try {
      await deleteScope3CategoryEntry("scope3_fuel_energy_activities", row.dbId);
      setNoteRows((prev) => prev.filter((r) => r.id !== id));
      setExistingNotes((prev) => prev.filter((r) => r.id !== id));
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: "Error", description: err.message || "Failed to delete note", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h4 className="text-lg font-semibold text-gray-900">
            Fuel &amp; Energy Related Activities (Category 3)
          </h4>
          <p className="text-sm text-gray-600">
            UK Activities A (WTT fuels), B (upstream electricity/heat) and C (T&amp;D).
            Scope 1 combustion and Scope 2 generation emissions are never counted again.
            Activity D is not available yet.
          </p>
        </div>
        <Button
          onClick={() => setCalcRows((prev) => [...prev, newCalcRow()])}
          className="bg-[#1D9E75] hover:bg-[#22B87E] text-white"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add B/C activity
        </Button>
      </div>

      {USE_JWT_AUTH && (
        <Scope3PeriodFields
          year={year}
          month={month}
          onYearChange={setYear}
          onMonthChange={setMonth}
        />
      )}
      {factorError ? (
        <p className="text-sm text-red-600" role="alert">
          {factorError}
        </p>
      ) : null}

      <div className="space-y-4">
        {calcRows.map((r) => {
          const opts = boundaryOptions(r.activityType, r.purchasedEnergyType);
          return (
            <div
              key={r.id}
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 p-4 rounded-lg bg-gray-50 border border-gray-200"
            >
              <div>
                <Label className="text-xs text-gray-500">Activity</Label>
                <Select
                  value={r.activityType || ""}
                  onValueChange={(v) =>
                    updateCalcRow(r.id, {
                      activityType: v as FuelEnergyActivityType,
                      factorBoundary: defaultBoundary(
                        v as FuelEnergyActivityType,
                        r.purchasedEnergyType,
                      ),
                      unit: v === "A" ? "litres" : r.unit || "kWh",
                      fuelType: v === "A" ? r.fuelType || "Natural gas" : "",
                      linkedScope1ActivityId: v === "A" ? r.linkedScope1ActivityId : "",
                      linkedScope2ActivityId: v === "A" ? "" : r.linkedScope2ActivityId,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="A, B or C" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">A — Upstream fuels (WTT)</SelectItem>
                    <SelectItem value="B">B — Upstream purchased energy (WTT)</SelectItem>
                    <SelectItem value="C">C — Transmission &amp; distribution</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {r.activityType === "A" ? (
                <div>
                  <Label className="text-xs text-gray-500">Fuel type (DESNZ)</Label>
                  <Select
                    value={r.fuelType || ""}
                    onValueChange={(v) => updateCalcRow(r.id, { fuelType: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="DESNZ fuel" />
                    </SelectTrigger>
                    <SelectContent>
                      {DESNZ_ACTIVITY_A_FUELS.map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div>
                  <Label className="text-xs text-gray-500">Purchased energy</Label>
                  <Select
                    value={r.purchasedEnergyType || ""}
                    onValueChange={(v) =>
                      updateCalcRow(r.id, {
                        purchasedEnergyType: v as FuelEnergyPurchasedType,
                        factorBoundary: defaultBoundary(
                          r.activityType,
                          v as FuelEnergyPurchasedType,
                        ),
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Energy type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="electricity">Electricity</SelectItem>
                      <SelectItem value="district_heat_steam">District heat / steam</SelectItem>
                      <SelectItem value="onsite_heat_steam">Onsite heat / steam</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label className="text-xs text-gray-500">
                  {r.activityType === "A" ? "Unit (DESNZ)" : "Factor boundary"}
                </Label>
                {r.activityType === "A" ? (
                  <Select
                    value={r.unit || "litres"}
                    onValueChange={(v) => updateCalcRow(r.id, { unit: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTIVITY_A_UNITS.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select
                    value={r.factorBoundary || ""}
                    onValueChange={(v) => updateCalcRow(r.id, { factorBoundary: v })}
                    disabled={opts.length === 0}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Boundary" />
                    </SelectTrigger>
                    <SelectContent>
                      {opts.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div>
                <Label className="text-xs text-gray-500">Country / grid</Label>
                <Input value={r.country || "United Kingdom"} disabled className="bg-white" />
                <p className="text-[11px] text-gray-500 mt-1">
                  UK national only — Pakistan/UAE/US refused
                </p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Quantity</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={r.quantity ?? ""}
                  onChange={(e) => {
                    const value = e.target.value;
                    updateCalcRow(r.id, {
                      quantity: value === "" ? undefined : Number(value),
                    });
                  }}
                  placeholder="Quantity"
                />
              </div>
              {r.activityType !== "A" ? (
                <div>
                  <Label className="text-xs text-gray-500">Unit</Label>
                  <Select
                    value={r.unit === "MWh" ? "MWh" : "kWh"}
                    onValueChange={(v) => updateCalcRow(r.id, { unit: v })}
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
              ) : (
                <div>
                  <Label className="text-xs text-gray-500">Linked Scope 1 (optional)</Label>
                  <Select
                    value={r.linkedScope1ActivityId || "__none__"}
                    onValueChange={(v) => {
                      if (v === "__none__") {
                        updateCalcRow(r.id, { linkedScope1ActivityId: "" });
                        return;
                      }
                      const opt = scope1Options.find((o) => o.id === v);
                      if (opt?.period) {
                        const [y, m] = opt.period.split("-");
                        if (y) setYear(Number(y));
                        if (m) setMonth(m);
                      }
                      updateCalcRow(r.id, {
                        linkedScope1ActivityId: v,
                        fuelType: opt?.fuel,
                        quantity: opt?.quantity,
                        unit: opt?.unit,
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {scope1Options.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {r.activityType !== "A" ? (
                <div>
                  <Label className="text-xs text-gray-500">Linked Scope 2 (optional)</Label>
                  <Select
                    value={r.linkedScope2ActivityId || "__none__"}
                    onValueChange={(v) => {
                      if (v === "__none__") {
                        updateCalcRow(r.id, { linkedScope2ActivityId: "" });
                        return;
                      }
                      const opt = scope2Options.find((o) => o.id === v);
                      const energy: FuelEnergyPurchasedType =
                        text(opt?.category).toLowerCase().includes("electricity")
                          ? "electricity"
                          : "district_heat_steam";
                      if (opt?.period) {
                        const [y, m] = opt.period.split("-");
                        if (y) setYear(Number(y));
                        if (m) setMonth(m);
                      }
                      updateCalcRow(r.id, {
                        linkedScope2ActivityId: v,
                        quantity: opt?.quantity,
                        unit: opt?.unit || "kWh",
                        country: opt?.country || "United Kingdom",
                        purchasedEnergyType: energy,
                        factorBoundary: defaultBoundary(r.activityType, energy),
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {scope2Options.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <div className="flex items-end justify-between gap-2">
                <div>
                  <Label className="text-xs text-gray-500">Emissions / factor</Label>
                  <div className="text-sm font-medium text-gray-800">
                    {typeof r.emissions === "number"
                      ? `${r.emissions.toFixed(3)} kg CO₂e`
                      : "Not calculated"}
                  </div>
                  <div className="text-[11px] text-gray-500 break-all">
                    {r.factorSource || "Factor source appears after calc"}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-600"
                  onClick={() => void deleteCalcRow(r.id)}
                  disabled={deleting.has(r.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-2 border-t">
        <div className="text-gray-700 font-medium">
          Verified B/C total:{" "}
          <span className="font-semibold">{(totalVerifiedKg / 1000).toFixed(6)} tCO₂e</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => void saveCalc()}
            disabled={saving || calcRows.length === 0}
            className="bg-[#1D9E75] hover:bg-[#22B87E] text-white"
          >
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save verified B/C"}
          </Button>
          {onSaveAndNext && (
            <Button
              variant="outline"
              onClick={onSaveAndNext}
              className="border-[#1D9E75] text-[#1D9E75] hover:bg-[#EAF7F1]"
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </div>

      <div className="pt-4 border-t space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h5 className="font-semibold text-gray-900">Notes (not verified)</h5>
            <p className="text-sm text-gray-600">
              Kept separately from Activities B and C. Notes never enter verified Scope 3 totals.
            </p>
          </div>
          <Button variant="outline" onClick={() => setNoteRows((prev) => [...prev, newNoteRow()])}>
            <Plus className="h-4 w-4 mr-2" />
            Add note
          </Button>
        </div>
        {noteRows.map((r) => (
          <div
            key={r.id}
            className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 rounded-lg border border-dashed border-gray-300"
          >
            <Input
              value={r.extraction}
              onChange={(e) =>
                setNoteRows((prev) =>
                  prev.map((row) =>
                    row.id === r.id ? { ...row, extraction: e.target.value } : row,
                  ),
                )
              }
              placeholder="Extraction note"
            />
            <Input
              type="number"
              value={r.distance ?? ""}
              onChange={(e) =>
                setNoteRows((prev) =>
                  prev.map((row) =>
                    row.id === r.id
                      ? {
                          ...row,
                          distance: e.target.value === "" ? undefined : Number(e.target.value),
                        }
                      : row,
                  ),
                )
              }
              placeholder="Distance note (km)"
            />
            <Input
              value={r.refining}
              onChange={(e) =>
                setNoteRows((prev) =>
                  prev.map((row) =>
                    row.id === r.id ? { ...row, refining: e.target.value } : row,
                  ),
                )
              }
              placeholder="Refining note"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-gray-500">Not calculated</span>
              <Button variant="ghost" size="sm" className="text-red-600" onClick={() => void deleteNoteRow(r.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
        <Button variant="outline" onClick={() => void saveNotes()} disabled={savingNotes}>
          <Save className="h-4 w-4 mr-2" />
          {savingNotes ? "Saving notes..." : "Save notes"}
        </Button>
      </div>
    </div>
  );
};
