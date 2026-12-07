import React, { useEffect, useMemo, useState, useRef } from "react";
import { Plus, Save, Trash2, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { tenantStorageKey } from "@/utils/browserTenant";
import { useToast } from "@/hooks/use-toast";
import {
  assignCreatedIdsToNewRows,
  companyScopedListFilters,
  deleteLegacyTableEntry,
  insertLegacyTableEntries,
  listLegacyTableEntries,
  updateLegacyTableEntry,
} from "@/integrations/supabase/ghgEntryClient";
import { loadIpccFactorTableRows } from "@/integrations/supabase/ipccFactorLoader";
import { USE_JWT_AUTH } from "@/api/config";
import { resolveEpaOnRoadGasolineEmissionsKg } from "@/api/calcConnection";
import { normalizeEpaModelYear, sortEpaModelYears } from "@/components/emissions/shared/epaModelYear";
import { formatDynamicEmission } from "./emissionFormatting";

const TABLE_NAME = "scope1_epa_on_road_gasoline_entries";

/**
 * Scope 1 - On-Road Gasoline
 * Reference data source: Supabase table "On-Road Gasoline" (or on_road_gasoline)
 *
 * Expected columns (match your Supabase schema; parsing is flexible):
 * - "Vehicle Type" (text)
 * - "Model Year" (text)
 * - "CH4 Factor (g CH4 / vehicle-mile)" (float8)
 * - "N2O Factor (g N2O / vehicle-mile)" (float8)
 * - "CO2 Factor (g CO2 / vehicle-mile)" (float8, optional – if present, total CO2e includes CO2 + CH4 + N2O)
 */

interface OnRoadFactorRow {
  id: string | number;
  vehicleType: string;
  modelYear: string;
  co2e_g_per_mile?: number;
  co2_g_per_mile?: number;
  ch4_g_per_mile?: number;
  n2o_g_per_mile?: number;
}

// Only CH4 or N2O — your "On-Road Gasoline" table has those factor columns
export type EmissionSelection = "ch4_only" | "n2o_only";
type DistanceUnit = "mile" | "km";
type OutputUnit = "kg" | "tonnes" | "g" | "short_ton";
const outputUnitLabel = (unit: OutputUnit): string => (unit === "short_ton" ? "short ton" : unit);

// Keep conversion constants reciprocal to avoid floating drift in controlled inputs.
const KM_TO_MILES = 0.621371;
const MILES_TO_KM = 1 / KM_TO_MILES;

interface OnRoadRow {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  vehicleType?: string;
  modelYear?: string;
  emissionSelection?: EmissionSelection;
   distanceUnit?: DistanceUnit;
  miles?: number;
  emissions?: number; // kg CH4 or kg N2O
}

interface Props {
  onDataChange: (rows: OnRoadRow[]) => void;
  onSaveAndNext?: () => void;
  companyContext?: boolean;
  counterpartyId?: string;
}

const newRow = (): OnRoadRow => ({
  id: crypto.randomUUID(),
  emissionSelection: "ch4_only",
  distanceUnit: "mile",
});

const parseNum = (v: any): number | undefined => {
  if (typeof v === "number") return isFinite(v) ? v : undefined;
  if (v == null) return undefined;
  const cleaned = String(v).replace(/,/g, "");
  const n = parseFloat(cleaned);
  return isFinite(n) ? n : undefined;
};

const pickFirstKey = (row: any, patterns: RegExp[]): any => {
  const keys = Object.keys(row || {});
  for (const p of patterns) {
    const k = keys.find((kk) => p.test(kk));
    if (k) return row[k];
  }
  return undefined;
};

const pickNumber = (row: any, patterns: RegExp[]): number | undefined => {
  const v = pickFirstKey(row, patterns);
  return parseNum(v);
};

const roundTo = (value: number, decimals = 6): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

function toEmissionSelection(value: unknown): EmissionSelection {
  if (value === "ch4_only" || value === "n2o_only") return value;
  return "ch4_only";
}

const EMISSION_SELECTION_OPTIONS: { value: EmissionSelection; label: string }[] = [
  { value: "ch4_only", label: "CH4" },
  { value: "n2o_only", label: "N2O" },
];

// Result is always in the selected gas only (kg CH4 or kg N2O); no CO2e conversion.
const computeEmissions = (
  factorRow: OnRoadFactorRow | undefined,
  miles: number | undefined,
  selection: EmissionSelection
): number | undefined => {
  if (typeof miles !== "number" || !factorRow) return undefined;
  // CH4 → kg CH4; N2O → kg N2O.
  if (selection === "ch4_only") {
    return ((factorRow.ch4_g_per_mile || 0) * miles) / 1000;
  }
  return ((factorRow.n2o_g_per_mile || 0) * miles) / 1000;
};

const OnRoadGasolineEmissions: React.FC<Props> = ({ onDataChange, onSaveAndNext, companyContext = false, counterpartyId }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const userId = user?.id || null;
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [factors, setFactors] = useState<OnRoadFactorRow[]>([]);
  const [rows, setRows] = useState<OnRoadRow[]>([]);
  const [existingEntries, setExistingEntries] = useState<OnRoadRow[]>([]);
  const [outputUnit, setOutputUnit] = useState<OutputUnit>("kg");
  const [initialOutputUnit, setInitialOutputUnit] = useState<OutputUnit>("kg");
  const hasRestoredDraftRef = useRef(false);

  const getDraftKey = () => {
    if (companyContext && counterpartyId && userId) {
      return tenantStorageKey(`epaOnRoadGasolineDraft:company:${counterpartyId}:${userId}`);
    }
    if (userId) {
      return tenantStorageKey(`epaOnRoadGasolineDraft:user:${userId}`);
    }
    return tenantStorageKey("epaOnRoadGasolineDraft:anon");
  };

  const formatEmission = (raw: number): string => {
    if (!isFinite(raw)) return "";
    return formatDynamicEmission(raw);
  };

  const convertEmission = (value?: number): string => {
    if (value == null) return "";
    switch (outputUnit) {
      case "kg":
        return formatEmission(value);
      case "tonnes":
        return formatEmission(value / 1000);
      case "g":
        return formatEmission(value * 1000);
      case "short_ton":
        return formatEmission(value / 907.18474);
      default:
        return formatEmission(value);
    }
  };

  const convertEmissionNumeric = (value: number | undefined, unit: OutputUnit): number | undefined => {
    if (value == null || !isFinite(value)) return undefined;
    let converted = value;
    switch (unit) {
      case "kg":
        converted = value;
        break;
      case "tonnes":
        converted = value / 1000;
        break;
      case "g":
        converted = value * 1000;
        break;
      case "short_ton":
        converted = value / 907.18474;
        break;
      default:
        converted = value;
    }
    return Number(converted.toFixed(6));
  };

  // Load saved entries from Supabase
  useEffect(() => {
    const loadEntries = async () => {
      if (!userId) return;
      if (companyContext && !counterpartyId) {
        setRows([]);
        setExistingEntries([]);
        onDataChange([]);
        setIsInitialLoad(false);
        return;
      }
      try {
        const data = await listLegacyTableEntries(
          TABLE_NAME,
          companyScopedListFilters(userId, !!companyContext, counterpartyId),
        );
        const mapped: OnRoadRow[] = (data || []).map((entry) => ({
          id: crypto.randomUUID(),
          dbId: String(entry.id),
          isExisting: true,
          vehicleType: entry.vehicle_type as string | undefined,
          modelYear: normalizeEpaModelYear(entry.model_year),
          emissionSelection: toEmissionSelection(entry.emission_selection),
          distanceUnit: "mile",
          miles: entry.miles as number | undefined,
          emissions: entry.emissions as number | undefined,
        }));
        setExistingEntries(mapped);
        setRows(mapped.length > 0 ? mapped : []);
        if (mapped.length > 0 && data?.[0]?.emissions_output_unit) {
          const u = String(data[0].emissions_output_unit) as OutputUnit;
          if (u === "kg" || u === "tonnes" || u === "g" || u === "short_ton") {
            setOutputUnit(u);
            setInitialOutputUnit(u);
          }
        }
        if (mapped.length > 0) onDataChange(mapped);
      } catch (err: any) {
        console.error("Error loading scope1_epa_on_road_gasoline_entries:", err);
        toast({ title: "Error", description: err?.message || "Failed to load saved entries", variant: "destructive" });
      } finally {
        setIsInitialLoad(false);
      }
    };
    loadEntries();
  }, [userId, companyContext, counterpartyId]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { rows: data } = await loadIpccFactorTableRows([
          "On-Road Gasoline",
          "on_road_gasoline",
        ]);

        const raw: Array<OnRoadFactorRow | null> = data.map((r: any): OnRoadFactorRow | null => {
            const vehicleType =
              pickFirstKey(r, [/^Vehicle\s*Type$/i, /vehicle[_\s]*type/i]) ??
              r["VehicleType"] ??
              r.vehicle_type ??
              r.vehicleType;
            const modelYear = normalizeEpaModelYear(
              pickFirstKey(r, [/^Model\s*Year$/i, /model[_\s]*year/i, /^year$/i]) ??
                r["ModelYear"] ??
                r.model_year ??
                r.modelYear
            );

            // Prefer a direct CO2e factor if the table has one
            const co2e = pickNumber(r, [/co2e\s*factor/i, /co2[_\s]*equivalent/i, /ghg\s*factor/i]);
            const co2 = pickNumber(r, [/^CO2\s*Factor/i, /co2[_\s]*factor/i]);
            const ch4 = pickNumber(r, [/^CH4\s*Factor/i, /ch4[_\s]*factor/i]);
            const n2o = pickNumber(r, [/^N2O\s*Factor/i, /n2o[_\s]*factor/i]);

            if (!vehicleType || !modelYear) return null;

            return {
              id: r.id || r.ID || r.Id,
              vehicleType: String(vehicleType),
              modelYear,
              co2e_g_per_mile: co2e,
              co2_g_per_mile: co2,
              ch4_g_per_mile: ch4,
              n2o_g_per_mile: n2o,
            };
          });

        const mapped: OnRoadFactorRow[] = raw.filter(
          (x): x is OnRoadFactorRow => x !== null
        );

        setFactors(mapped);
        if (mapped.length === 0) {
          toast({
            title: "No data",
            description: 'No usable rows found in "On-Road Gasoline". Please verify the table has data and readable columns.',
          });
        }
      } catch (e: any) {
        console.error("Unexpected error loading On-Road Gasoline:", e);
        toast({
          title: "Error",
          description: e?.message || 'Unexpected error loading "On-Road Gasoline".',
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- omit toast (unstable); reload only on identity/scope inputs
  }, []);

  useEffect(() => {
    if (!isInitialLoad) onDataChange(rows);
  }, [rows, isInitialLoad, onDataChange]);

  // Restore draft after initial load
  useEffect(() => {
    if (isInitialLoad || hasRestoredDraftRef.current) return;

    try {
      const key = getDraftKey();
      const raw = sessionStorage.getItem(key);
      if (!raw) {
        hasRestoredDraftRef.current = true;
        return;
      }

      const parsed = JSON.parse(raw);
      const recentEnough =
        typeof parsed?.ts === "number" ? Date.now() - parsed.ts < 1000 * 60 * 60 * 24 : true;

      if (!recentEnough) {
        sessionStorage.removeItem(key);
        hasRestoredDraftRef.current = true;
        return;
      }

      const draftRows = Array.isArray(parsed.rows) ? parsed.rows : [];
      if (draftRows.length > 0) {
        setRows((prev) => {
          const existingIds = new Set(prev.map((r) => r.id));
          const mergedDraft = draftRows
            .filter((r: any) => r && r.id && !existingIds.has(r.id))
            .map((r: any) => ({
              ...r,
              isExisting: false,
            }));
          return mergedDraft.length > 0 ? [...prev, ...mergedDraft] : prev;
        });
      }
    } catch (e) {
      console.warn("Failed to restore OnRoadGasolineEmissions draft from sessionStorage:", e);
    } finally {
      hasRestoredDraftRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialLoad, companyContext, counterpartyId, userId]);

  // Persist draft rows
  useEffect(() => {
    if (isInitialLoad || !hasRestoredDraftRef.current) return;

    try {
      const key = getDraftKey();
      const draftRows = rows.filter((r) => !r.isExisting);
      if (draftRows.length === 0) {
        sessionStorage.removeItem(key);
        return;
      }

      const payload = {
        rows: draftRows,
        outputUnit,
        ts: Date.now(),
      };
      sessionStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
      console.warn("Failed to persist OnRoadGasolineEmissions draft to sessionStorage:", e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, outputUnit, isInitialLoad, companyContext, counterpartyId, userId]);

  const vehicleTypes = useMemo(
    () => Array.from(new Set(factors.map((f) => f.vehicleType))).sort((a, b) => a.localeCompare(b)),
    [factors],
  );

  const modelYearsFor = (vehicleType?: string) =>
    sortEpaModelYears(
      Array.from(
        new Set(factors.filter((f) => f.vehicleType === vehicleType).map((f) => f.modelYear))
      )
    );

  const addRow = () => setRows((prev) => [...prev, newRow()]);
  const removeRow = async (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (row?.dbId && user) {
      try {
        await deleteLegacyTableEntry(TABLE_NAME, row.dbId);
      } catch (e: any) {
        toast({ title: "Error", description: e?.message || "Failed to delete entry", variant: "destructive" });
        return;
      }
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const updateRow = (id: string, patch: Partial<OnRoadRow>) => {
    let snapshot: OnRoadRow | null = null;
    let factorSnap: OnRoadFactorRow | undefined;
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next: OnRoadRow = { ...r, ...patch };
        const factorRow =
          next.vehicleType && next.modelYear
            ? factors.find((f) => f.vehicleType === next.vehicleType && f.modelYear === next.modelYear)
            : undefined;
        next.emissions = computeEmissions(factorRow, next.miles, next.emissionSelection ?? "ch4_only");
        snapshot = next;
        factorSnap = factorRow;
        return next;
      }),
    );

    if (
      USE_JWT_AUTH &&
      snapshot &&
      typeof snapshot.miles === "number" &&
      factorSnap
    ) {
      const snap = snapshot;
      const f = factorSnap;
      void (async () => {
        const kg = await resolveEpaOnRoadGasolineEmissionsKg({
          distance: snap.miles!,
          distance_unit: "mile",
          ch4_g_per_mile: f.ch4_g_per_mile,
          n2o_g_per_mile: f.n2o_g_per_mile,
          emission_selection: snap.emissionSelection ?? "ch4_only",
          vehicle_type: snap.vehicleType,
          model_year: snap.modelYear,
        });
        setRows((prev) =>
          prev.map((r) => {
            if (r.id !== id) return r;
            if (r.miles !== snap.miles || r.emissionSelection !== snap.emissionSelection) return r;
            if (r.emissions === kg) return r;
            return { ...r, emissions: kg };
          })
        );
      })();
    }
  };


  const totalEmissions = rows.reduce((sum, r) => sum + (r.emissions || 0), 0);

  const rowChanged = (r: OnRoadRow, existing: OnRoadRow[]): boolean => {
    const ex = existing.find((e) => e.dbId === r.dbId);
    if (!ex) return false;
    return (
      r.vehicleType !== ex.vehicleType ||
      r.modelYear !== ex.modelYear ||
      r.emissionSelection !== ex.emissionSelection ||
      Number(r.miles) !== Number(ex.miles) ||
      Number(r.emissions) !== Number(ex.emissions)
    );
  };

  const handleSave = async () => {
    if (!user) {
      toast({ title: "Sign in required", description: "Please log in to save.", variant: "destructive" });
      return;
    }
    const newEntries = rows.filter(
      (r) =>
        r.vehicleType &&
        r.modelYear &&
        typeof r.miles === "number" &&
        typeof r.emissions === "number" &&
        !r.isExisting
    );
    const changedExisting = rows.filter((r) => r.isExisting && r.dbId && rowChanged(r, existingEntries));
    const unitChanged = outputUnit !== initialOutputUnit;
    if (!unitChanged && newEntries.length === 0 && changedExisting.length === 0) {
      toast({ title: "Nothing to save", description: "No new or changed on-road gasoline entries." });
      return;
    }
    setSaving(true);
    try {
      if (newEntries.length > 0) {
        const payload = newEntries.map((v) => ({
          user_id: user.id,
          counterparty_id: companyContext ? counterpartyId ?? null : null,
          vehicle_type: v.vehicleType!,
          model_year: v.modelYear!,
          emission_selection: v.emissionSelection ?? "ch4_only",
          miles: v.miles!,
          emissions: v.emissions!,
          emissions_output: convertEmissionNumeric(v.emissions, outputUnit),
          emissions_output_unit: outputUnit,
        }));
        const created = await insertLegacyTableEntries(TABLE_NAME, payload);
        const kept = assignCreatedIdsToNewRows(rows, created, newEntries);
        setExistingEntries(kept.filter((r) => r.isExisting && r.dbId));
        setRows(kept);
      }
      const rowsToUpdate = unitChanged
        ? rows.filter((r) => r.isExisting && r.dbId && typeof r.emissions === "number")
        : changedExisting;
      if (rowsToUpdate.length > 0) {
        await Promise.all(
          rowsToUpdate.map((v) =>
            updateLegacyTableEntry(TABLE_NAME, v.dbId!, {
              vehicle_type: v.vehicleType!,
              model_year: v.modelYear!,
              emission_selection: v.emissionSelection ?? "ch4_only",
              miles: v.miles!,
              emissions: v.emissions!,
              emissions_output: convertEmissionNumeric(v.emissions, outputUnit),
              emissions_output_unit: outputUnit,
            })
          )
        );
      }
      toast({
        title: "Saved",
        description:
          unitChanged && newEntries.length === 0 && changedExisting.length === 0
            ? "Updated output unit for existing on-road gasoline entries."
            : `Saved ${newEntries.length} new and updated ${changedExisting.length} on-road gasoline entries.`,
      });
      if (unitChanged) setInitialOutputUnit(outputUnit);
      try {
        const key = getDraftKey();
        sessionStorage.removeItem(key);
      } catch {}
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-lg font-semibold text-gray-900">On-Road Gasoline</h4>
        </div>
        <Button onClick={addRow} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white" disabled={loading}>
          <Plus className="h-4 w-4 mr-2" /> Add Row
        </Button>
      </div>

      {loading && <div className="text-sm text-gray-600">Loading on-road gasoline reference data...</div>}

      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <Label className="md:col-span-1 text-gray-500">Vehicle type</Label>
        <Label className="md:col-span-1 text-gray-500">Model year</Label>
        <Label className="md:col-span-1 text-gray-500">Emission type</Label>
        <Label className="md:col-span-1 text-gray-500">Distance unit</Label>
        <Label className="md:col-span-1 text-gray-500">Distance</Label>
        <Label className="md:col-span-1 text-gray-500">Emissions ({outputUnitLabel(outputUnit)})</Label>
      </div>

      <div className="space-y-3">
        {rows.map((r) => {
          const unit: DistanceUnit = r.distanceUnit ?? "mile";
          const distanceDisplay =
            r.miles != null
              ? unit === "mile"
                ? roundTo(r.miles, 6)
                : roundTo(r.miles * MILES_TO_KM, 6)
              : "";

          return (
          <div key={r.id} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-center p-3 rounded-lg bg-gray-50">
            <Select
              value={r.vehicleType}
              onValueChange={(v) => updateRow(r.id, { vehicleType: v, modelYear: undefined })}
              disabled={vehicleTypes.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select vehicle type" />
              </SelectTrigger>
              <SelectContent>
                {vehicleTypes.map((vt) => (
                  <SelectItem key={vt} value={vt}>
                    {vt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={r.modelYear}
              onValueChange={(v) => updateRow(r.id, { modelYear: v })}
              disabled={!r.vehicleType}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select model year" />
              </SelectTrigger>
              <SelectContent>
                {modelYearsFor(r.vehicleType).map((my) => (
                  <SelectItem key={my} value={my}>
                    {my}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={r.emissionSelection ?? "ch4_only"}
              onValueChange={(v) => updateRow(r.id, { emissionSelection: v as EmissionSelection })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select emission" />
              </SelectTrigger>
              <SelectContent>
                {EMISSION_SELECTION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={unit}
              onValueChange={(v) => updateRow(r.id, { distanceUnit: v as DistanceUnit })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mile">mile</SelectItem>
                <SelectItem value="km">km</SelectItem>
              </SelectContent>
            </Select>

            <Input
              type="number"
              step="any"
              min="0"
              max="999999999999.999999"
              value={distanceDisplay}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "") {
                  updateRow(r.id, { miles: undefined });
                } else {
                  const num = Number(v);
                  if (num >= 0 && num <= 999999999999.999999) {
                    const miles = unit === "mile" ? num : num * KM_TO_MILES;
                    updateRow(r.id, { miles: roundTo(miles, 6) });
                  }
                }
              }}
              placeholder="Enter distance"
            />

            <div className="flex items-center gap-2 md:col-span-1">
              <Input readOnly value={convertEmission(r.emissions)} placeholder="Auto" />
              <Button variant="ghost" className="text-red-600" onClick={() => removeRow(r.id)} aria-label="Remove row">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )})}
      </div>

      <div className="flex items-center justify-between pt-4 border-t">
        <div className="text-gray-700 font-medium">
          Total On-Road Gasoline Emissions:{" "}
          <span className="font-semibold">
            {convertEmission(totalEmissions)} {outputUnitLabel(outputUnit)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>Output unit</span>
            <Select value={outputUnit} onValueChange={(v) => setOutputUnit(v as OutputUnit)}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="kg">kg</SelectItem>
                <SelectItem value="tonnes">tonnes</SelectItem>
                <SelectItem value="g">g</SelectItem>
                <SelectItem value="short_ton">short ton</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={handleSave} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white" disabled={saving}>
              <Save className="h-4 w-4 mr-2" /> {saving ? "Saving..." : "Save"}
            </Button>
            {onSaveAndNext && (
              <Button variant="outline" onClick={onSaveAndNext} className="border-[#1D9E75] text-[#1D9E75] hover:bg-[#EAF7F1]">
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnRoadGasolineEmissions;

