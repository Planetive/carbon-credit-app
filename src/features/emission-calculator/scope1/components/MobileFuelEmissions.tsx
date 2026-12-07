import React, { useEffect, useState, useRef } from "react";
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
import {
  localMobileFuelEmissionsKg,
  resolveEpaMobileFuelEmissionsKg,
} from "@/api/calcConnection";
import { formatDynamicEmission } from "./emissionFormatting";

interface MobileFuelRow {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  fuelType?: string;
  unit?: string;
  /**
   * Quantity is always stored in the base unit from the reference table (e.g. gallons).
   * inputUnit tracks what the user selected in the UI (gallon or liter) so we can
   * convert liters -> gallons internally when needed.
   */
  inputUnit?: "gallon" | "liter";
  quantity?: number;
  factor?: number;
  emissions?: number;
}

interface MobileFuelEmissionsProps {
  onDataChange: (rows: MobileFuelRow[]) => void;
  onSaveAndNext?: () => void;
  companyContext?: boolean;
  counterpartyId?: string;
}

interface MobileCombustionOption {
  id: string | number;
  fuelType: string;
  unit: string;
  factor: number;
}

type OutputUnit = "kg" | "tonnes" | "g" | "short_ton";

const newRow = (): MobileFuelRow => ({
  id: crypto.randomUUID(),
});

const tableName = "scope1_epa_mobile_fuel_entries";

const MobileFuelEmissions: React.FC<MobileFuelEmissionsProps> = ({
  onDataChange,
  onSaveAndNext,
  companyContext = false,
  counterpartyId,
}) => {
  const { user } = useAuth();
  const { toast } = useToast();

  const userId = user?.id || null;
  const [options, setOptions] = useState<MobileCombustionOption[]>([]);
  const [rows, setRows] = useState<MobileFuelRow[]>([]);
  const [existingEntries, setExistingEntries] = useState<MobileFuelRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [outputUnit, setOutputUnit] = useState<OutputUnit>("kg");
  const [initialOutputUnit, setInitialOutputUnit] = useState<OutputUnit>("kg");
  const hasRestoredDraftRef = useRef(false);

  const getDraftKey = () => {
    if (companyContext && counterpartyId && userId) {
      return tenantStorageKey(`epaMobileFuelDraft:company:${counterpartyId}:${userId}`);
    }
    if (userId) {
      return tenantStorageKey(`epaMobileFuelDraft:user:${userId}`);
    }
    return tenantStorageKey("epaMobileFuelDraft:anon");
  };

  // Load existing entries from Supabase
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
          tableName,
          companyScopedListFilters(userId, !!companyContext, counterpartyId),
        );
        const mapped: MobileFuelRow[] = (data || []).map((entry) => {
          const unit: string | undefined = entry.unit;
          const isGallonBase =
            typeof unit === "string" && unit.toLowerCase().includes("gallon");
          return {
            id: crypto.randomUUID(),
            dbId: String(entry.id),
            isExisting: true,
            fuelType: entry.fuel_type,
            unit,
            inputUnit: isGallonBase ? "gallon" : undefined,
            quantity: entry.quantity,
            factor: entry.factor,
            emissions: entry.emissions,
          };
        });
        setExistingEntries(mapped);
        setRows(mapped.length > 0 ? mapped : []);
        if (mapped.length > 0) onDataChange(mapped);
        if (mapped.length > 0 && (data?.[0] as any)?.emissions_output_unit) {
          const u = String((data![0] as any).emissions_output_unit) as OutputUnit;
          if (u === "kg" || u === "tonnes" || u === "g" || u === "short_ton") {
            setOutputUnit(u);
            setInitialOutputUnit(u);
          }
        }
      } catch (err: any) {
        console.error("Error loading scope1_epa_mobile_fuel_entries:", err);
        toast({ title: "Error", description: err?.message || "Failed to load saved entries", variant: "destructive" });
      } finally {
        setIsInitialLoad(false);
      }
    };
    loadEntries();
  }, [userId, companyContext, counterpartyId]);

  // Load reference data from "Mobile Combustion" (API factor sheet → Supabase fallback)
  useEffect(() => {
    const loadMobileCombustion = async () => {
      setLoading(true);
      try {
        const loaded = await loadIpccFactorTableRows([
          "Mobile Combustion",
          "mobile_combustion",
          "MobileCombustion",
        ]);
        const data = loaded.rows;

        const mapped: MobileCombustionOption[] = data
          .map((row: any) => {
            const fuelType =
              row["Fuel Type"] ||
              row["FuelType"] ||
              row.fuel_type ||
              row["fuel_type"] ||
              row.fuelType ||
              row["fuelType"];
            const kgCo2PerUnit =
              row["kg CO2 per unit"] ||
              row["kg co2 per unit"] ||
              row.kg_co2_per_unit ||
              row["kg_co2_per_unit"] ||
              row.kgCo2PerUnit;
            const unit =
              row["Unit"] || row.unit || row["unit"] || row.Unit || "unit";

            const factor =
              typeof kgCo2PerUnit === "number"
                ? kgCo2PerUnit
                : kgCo2PerUnit != null
                  ? parseFloat(String(kgCo2PerUnit))
                  : NaN;

            if (!fuelType || !isFinite(factor)) {
              return null;
            }

            return {
              id: row.id || row.ID || row.Id,
              fuelType: String(fuelType),
              unit: String(unit),
              factor: factor,
            };
          })
          .filter((opt): opt is MobileCombustionOption => !!opt);

        setOptions(mapped);

        if (mapped.length === 0) {
          toast({
            title: "No mobile combustion data",
            description:
              loaded.attemptErrors[0] ||
              'The "Mobile Combustion" factor sheet has no usable rows.',
          });
        }
      } catch (error: any) {
        console.error("Unexpected error loading Mobile Combustion:", error);
        toast({
          title: "Error",
          description:
            error?.message || "Unexpected error loading Mobile Combustion data.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    loadMobileCombustion();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- omit toast (unstable); reload only on identity/scope inputs
  }, []);

  useEffect(() => {
    if (!isInitialLoad) onDataChange(rows);
  }, [rows, isInitialLoad, onDataChange]);

  // Restore unsaved draft rows after initial DB load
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
      console.warn("Failed to restore MobileFuelEmissions draft from sessionStorage:", e);
    } finally {
      hasRestoredDraftRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialLoad, companyContext, counterpartyId, userId]);

  // Persist draft rows (non-existing rows) to sessionStorage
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
      console.warn("Failed to persist MobileFuelEmissions draft to sessionStorage:", e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, outputUnit, isInitialLoad, companyContext, counterpartyId, userId]);

  const addRow = () => setRows((prev) => [...prev, newRow()]);

  const removeRow = async (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (row?.dbId && user) {
      try {
        await deleteLegacyTableEntry(tableName, row.dbId);
      } catch (e: any) {
        toast({ title: "Error", description: e?.message || "Failed to delete entry", variant: "destructive" });
        return;
      }
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const updateRow = (id: string, patch: Partial<MobileFuelRow>) => {
    let snapshot: MobileFuelRow | null = null;
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next: MobileFuelRow = { ...r, ...patch };

        // If fuel type changed, refresh unit/factor from options
        if (patch.fuelType) {
          const opt = options.find((o) => o.fuelType === patch.fuelType);
          if (opt) {
            next.unit = opt.unit;
            next.factor = opt.factor;
            const isGallonBase =
              typeof opt.unit === "string" &&
              opt.unit.toLowerCase().includes("gallon");
            next.inputUnit = isGallonBase ? "gallon" : undefined;
          }
        }

        if (typeof next.quantity === "number" && typeof next.factor === "number") {
          const baseUnit = next.unit;
          const isGallonBase =
            typeof baseUnit === "string" &&
            baseUnit.toLowerCase().includes("gallon");
          const inputUnit =
            next.inputUnit ?? (isGallonBase ? "gallon" : undefined);

          next.emissions = localMobileFuelEmissionsKg(
            next.quantity,
            next.factor,
            inputUnit ?? "gallon"
          );
        } else {
          next.emissions = undefined;
        }

        snapshot = next;
        return next;
      }),
    );

    if (
      USE_JWT_AUTH &&
      snapshot &&
      typeof snapshot.quantity === "number" &&
      typeof snapshot.factor === "number"
    ) {
      const snap = snapshot;
      const baseUnit = snap.unit;
      const isGallonBase =
        typeof baseUnit === "string" && baseUnit.toLowerCase().includes("gallon");
      const inputUnit = snap.inputUnit ?? (isGallonBase ? "gallon" : "gallon");
      void (async () => {
        const kg = await resolveEpaMobileFuelEmissionsKg({
          quantity: snap.quantity!,
          factor: snap.factor!,
          input_unit: inputUnit,
          fuel_type: snap.fuelType,
          unit: snap.unit,
        });
        setRows((prev) =>
          prev.map((r) => {
            if (r.id !== id) return r;
            if (r.quantity !== snap.quantity || r.factor !== snap.factor) return r;
            if (r.emissions === kg) return r;
            return { ...r, emissions: kg };
          })
        );
      })();
    }
  };

  const totalEmissions = rows.reduce((sum, r) => sum + (r.emissions || 0), 0);

  const formatEmission = (raw: number): string => {
    if (!isFinite(raw)) return "";
    return formatDynamicEmission(raw);
  };

  const formatQuantityInput = (raw?: number): string => {
    if (raw == null || !isFinite(raw)) return "";
    return raw.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 6,
    });
  };

  const convertEmission = (value?: number): string => {
    if (value == null) return "";
    let converted = value;
    switch (outputUnit) {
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
    return formatEmission(converted);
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

  const rowChanged = (r: MobileFuelRow, existing: MobileFuelRow[]): boolean => {
    const ex = existing.find((e) => e.dbId === r.dbId);
    if (!ex) return false;
    return (
      r.fuelType !== ex.fuelType ||
      r.unit !== ex.unit ||
      Number(r.quantity) !== Number(ex.quantity) ||
      Number(r.factor) !== Number(ex.factor) ||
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
        r.fuelType &&
        r.unit != null &&
        typeof r.quantity === "number" &&
        typeof r.factor === "number" &&
        typeof r.emissions === "number" &&
        !r.isExisting
    );
    const changedExisting = rows.filter((r) => r.isExisting && r.dbId && rowChanged(r, existingEntries));
    const unitChanged = outputUnit !== initialOutputUnit;
    if (!unitChanged && newEntries.length === 0 && changedExisting.length === 0) {
      toast({ title: "Nothing to save", description: "No new or changed mobile fuel entries." });
      return;
    }
    setSaving(true);
    try {
      if (newEntries.length > 0) {
        const payload = newEntries.map((v) => ({
          user_id: user.id,
          counterparty_id: companyContext ? counterpartyId ?? null : null,
          fuel_type: v.fuelType!,
          unit: v.unit!,
          quantity: v.quantity!,
          factor: v.factor!,
          emissions: v.emissions!,
          emissions_output: convertEmissionNumeric(v.emissions, outputUnit),
          emissions_output_unit: outputUnit,
        }));
        const created = await insertLegacyTableEntries(tableName, payload);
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
            updateLegacyTableEntry(tableName, v.dbId!, {
              fuel_type: v.fuelType!,
              unit: v.unit!,
              quantity: v.quantity!,
              factor: v.factor!,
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
            ? "Updated output unit for existing mobile fuel entries."
            : `Saved ${newEntries.length} new and updated ${changedExisting.length} mobile fuel entries.`,
      });
      if (unitChanged) setInitialOutputUnit(outputUnit);
      // Clear draft after successful save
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

  const uniqueFuelTypes = Array.from(
    new Set(options.map((o) => o.fuelType)),
  ).sort((a, b) => a.localeCompare(b));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-lg font-semibold text-gray-900">
            Mobile Fuel
          </h4>
          <p className="text-sm text-gray-600">
            Use mobile combustion emission factors from the{" "}
            <span className="font-medium">Mobile Combustion</span> reference table.
          </p>
        </div>
        <Button
          onClick={addRow}
          className="bg-[#1D9E75] hover:bg-[#22B87E] text-white"
          disabled={loading}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Mobile Fuel Row
        </Button>
      </div>

      {loading && (
        <p className="text-sm text-gray-500">
          Loading Mobile Combustion reference data...
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Label className="md:col-span-1 text-gray-500">Fuel type</Label>
        <Label className="md:col-span-1 text-gray-500">Unit</Label>
        <Label className="md:col-span-1 text-gray-500">Quantity</Label>
        <Label className="md:col-span-1 text-gray-500">Emissions</Label>
      </div>

      <div className="space-y-3">
        {rows.map((r) => {
          const currentOption =
            r.fuelType && options.find((o) => o.fuelType === r.fuelType);

          const baseUnit = currentOption?.unit || r.unit || "";
          const isGallonBase =
            typeof baseUnit === "string" &&
            baseUnit.toLowerCase().includes("gallon");
          const inputUnit: "gallon" | "liter" | undefined =
            r.inputUnit ?? (isGallonBase ? "gallon" : undefined);

          return (
            <div
              key={r.id}
              className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center p-3 rounded-lg bg-gray-50"
            >
              {/* Fuel type */}
              <Select
                value={r.fuelType}
                onValueChange={(v) => updateRow(r.id, { fuelType: v })}
                disabled={options.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select fuel type" />
                </SelectTrigger>
                <SelectContent>
                  {uniqueFuelTypes.map((ft) => (
                    <SelectItem key={ft} value={ft}>
                      {ft}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Unit / quantity unit (single field) */}
              {isGallonBase ? (
                <Select
                  value={inputUnit}
                  onValueChange={(v) =>
                    updateRow(r.id, { inputUnit: v as "gallon" | "liter" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gallon">gallon</SelectItem>
                    <SelectItem value="liter">liter</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Input value={baseUnit} readOnly placeholder="Unit" />
              )}

              {/* Quantity input (interpreted in chosen inputUnit when base is gallon) */}
              <Input
                type="text"
                inputMode="decimal"
                value={formatQuantityInput(r.quantity)}
                onChange={(e) => {
                  const value = e.target.value.trim();
                  if (value === "") {
                    updateRow(r.id, { quantity: undefined });
                  } else {
                    const normalized = value.replace(/,/g, "");
                    if (!/^\d*\.?\d*$/.test(normalized)) return;
                    const numValue = Number(normalized);
                    if (isFinite(numValue) && numValue >= 0 && numValue <= 999999999999.999999) {
                      updateRow(r.id, { quantity: numValue });
                    }
                  }
                }}
                placeholder={
                  isGallonBase && inputUnit === "liter"
                    ? "Enter liters"
                    : "Enter quantity"
                }
              />

              {/* Emissions + delete */}
              <div className="flex items-center gap-2">
                <Input value={convertEmission(r.emissions)} readOnly placeholder="Auto" />
                <Button
                  variant="ghost"
                  className="text-red-600"
                  onClick={() => removeRow(r.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-4 border-t">
        <div className="text-gray-700 font-medium">
          Total Mobile Fuel Emissions:{" "}
          <span className="font-semibold">
            {convertEmission(totalEmissions)} {outputUnit}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>Output unit</span>
            <Select value={outputUnit} onValueChange={(v) => setOutputUnit(v as OutputUnit)}>
              <SelectTrigger className="w-28">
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
            <Button
              onClick={handleSave}
              className="bg-[#1D9E75] hover:bg-[#22B87E] text-white"
              disabled={saving}
            >
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Saving..." : "Save"}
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

export default MobileFuelEmissions;

