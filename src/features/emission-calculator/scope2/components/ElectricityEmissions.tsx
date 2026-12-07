import React, { useEffect, useMemo, useState, useRef } from "react";
import { Save, Plus, Trash2, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { tenantStorageKey } from "@/utils/browserTenant";
import { useToast } from "@/hooks/use-toast";
import {
  companyScopedListFilters,
  deleteLegacyTableEntry,
  insertLegacyTableEntries,
  listLegacyTableEntries,
  updateLegacyTableEntry,
} from "@/integrations/supabase/ghgEntryClient";
import { USE_JWT_AUTH } from "@/api/config";
import {
  localElectricityEmissionsKg,
  localEpaFuelEmissionsKg,
  localUkFuelEmissionsKg,
  resolveElectricityEmissionsKg,
} from "@/api/calcConnection";
import { FACTORS, SCOPE2_FACTORS } from "@/components/emissions/shared/EmissionFactors";
import { LocationBasedElectricity } from "./LocationBasedElectricity";
import { formatDynamicEmission } from "@/features/emission-calculator/scope1/components/emissionFormatting";
import {
  loadEpaFuelFactors,
  loadUkFuelFactors,
  ukFactorsToNumericMap,
  type NestedFactorMap,
} from "@/features/finance-emissions/utils/pcafFactorLoaders";

type FuelType = "Gaseous fuels" | "Liquid fuels" | "Solid fuels";
type FactorLibrary = "EPA" | "DEFRA";

interface OtherSourceRow {
  id: string;
  type?: string;
  fuel?: string;
  unit?: string;
  quantity?: number;
  factor?: number;
  emissions?: number;
  dbId?: string; // subanswer id
}

const newOtherRow = (): OtherSourceRow => ({ id: crypto.randomUUID() });

const getGridFactor = (country?: 'UAE' | 'Pakistan') => (country ? SCOPE2_FACTORS.GridCountries[country] : undefined);

interface ElectricityEmissionsProps { 
  onTotalChange?: (total: number) => void;
  onSaveAndNext?: () => void;
  companyContext?: boolean;
  counterpartyId?: string;
  /** Finance embed: same UI, no GHG inventory load/save. */
  embedded?: boolean;
  /** EPA uses Fuel EPA 1/2/3; DEFRA uses UK_Fuel_Factors (same tables as the emission calculators). */
  factorLibrary?: FactorLibrary;
  onDetailChange?: (detail: {
    totalKwh?: number;
    gridPct?: number;
    renewablePct?: number;
    otherPct?: number;
    gridCountry?: string;
    gridFactor?: number;
    otherRows: Array<{
      type?: string;
      fuel?: string;
      unit?: string;
      quantity?: number;
      factor?: number;
      emissions?: number;
    }>;
  }) => void;
  /** EPA inventory path. Finance and UK embeds leave this unset. */
  authoritativeInventory?: boolean;
  reportingYear?: number;
  onInventoryChanged?: () => void;
}

const LegacyElectricityEmissions: React.FC<ElectricityEmissionsProps> = ({
  onTotalChange,
  onSaveAndNext,
  companyContext = false,
  counterpartyId,
  embedded = false,
  factorLibrary,
  onDetailChange,
}) => {
  const { user } = useAuth();
  const { toast } = useToast();

  const userId = user?.id || null;
  const [mainId, setMainId] = useState<string | null>(null);
  const [totalKwh, setTotalKwh] = useState<number | undefined>();
  const [gridPct, setGridPct] = useState<number | undefined>();
  const [renewablePct, setRenewablePct] = useState<number | undefined>();
  const [otherPct, setOtherPct] = useState<number | undefined>();

  const [gridCountry, setGridCountry] = useState<"UAE" | "Pakistan" | undefined>();
  const gridFactor = useMemo(() => getGridFactor(gridCountry), [gridCountry]);
  const [gridSubId, setGridSubId] = useState<string | undefined>();

  const [otherRows, setOtherRows] = useState<OtherSourceRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const hasRestoredDraftRef = useRef(false);
  const [libraryMap, setLibraryMap] = useState<NestedFactorMap | null>(null);
  const [libraryReady, setLibraryReady] = useState(!factorLibrary);

  const getDraftKey = () => {
    if (companyContext && counterpartyId && userId) return tenantStorageKey(`electricityDraft:company:${counterpartyId}:${userId}`);
    if (companyContext && counterpartyId) return tenantStorageKey(`electricityDraft:company:${counterpartyId}:anon`);
    if (userId) return tenantStorageKey(`electricityDraft:user:${userId}`);
    return tenantStorageKey("electricityDraft:anon");
  };

  const factorsSafe: NestedFactorMap = libraryMap || (FACTORS as NestedFactorMap) || {};
  const factorsSafeRef = useRef(factorsSafe);
  factorsSafeRef.current = factorsSafe;

  const formatEmission = (raw: number): string => {
    if (!isFinite(raw)) return "";
    return formatDynamicEmission(raw);
  };
  const formatNumberInput = (raw?: number): string => {
    if (raw == null || !isFinite(raw)) return "";
    return raw.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 6,
    });
  };
  const fuelTypes = Object.keys(factorsSafe);
  const fuelsFor = (type?: string) => (type ? Object.keys(factorsSafe[type] || {}) : []);
  const unitsFor = (type?: string, fuel?: string) =>
    type && fuel ? Object.keys((factorsSafe[type] || {})[fuel] || {}) : [];

  const rowEmissionsKg = (quantity: number, factor: number, unit?: string) => {
    if (factorLibrary === "DEFRA") return localUkFuelEmissionsKg(quantity, factor);
    if (factorLibrary === "EPA") return localEpaFuelEmissionsKg(quantity, factor, String(unit || ""));
    return Number((quantity * factor).toFixed(6));
  };

  useEffect(() => {
    if (!factorLibrary) {
      setLibraryMap(null);
      setLibraryReady(true);
      return;
    }
    let cancelled = false;
    setLibraryReady(false);
    void (async () => {
      try {
        if (factorLibrary === "DEFRA") {
          const uk = await loadUkFuelFactors();
          const numeric = ukFactorsToNumericMap(uk);
          if (!cancelled) {
            setLibraryMap(Object.keys(numeric).length > 0 ? numeric : (FACTORS as NestedFactorMap));
          }
        } else {
          const epa = await loadEpaFuelFactors();
          if (!cancelled) {
            setLibraryMap(epa && Object.keys(epa).length > 0 ? epa : (FACTORS as NestedFactorMap));
          }
        }
      } catch (e) {
        console.warn("Electricity other-source factor tables failed to load; using built-in FACTORS.", e);
        if (!cancelled) setLibraryMap(FACTORS as NestedFactorMap);
      } finally {
        if (!cancelled) setLibraryReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [factorLibrary]);

  useEffect(() => {
    if (!factorLibrary || !libraryReady) return;
    setOtherRows((prev) =>
      prev.map((r) => {
        if (!r.type || !r.fuel || !r.unit) return r;
        const factor = factorsSafe[r.type]?.[r.fuel]?.[r.unit];
        const nextFactor = typeof factor === "number" ? factor : undefined;
        const nextEmissions =
          typeof r.quantity === "number" && typeof nextFactor === "number"
            ? rowEmissionsKg(r.quantity, nextFactor, r.unit)
            : undefined;
        if (nextFactor === r.factor && nextEmissions === r.emissions) return r;
        return { ...r, factor: nextFactor, emissions: nextEmissions };
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh rows when the loaded table changes
  }, [factorLibrary, libraryReady, libraryMap]);

  useEffect(() => {
    const load = async () => {
      if (embedded) {
        setIsInitialLoad(false);
        return;
      }
      if (!userId) return;
      if (companyContext && !counterpartyId) {
        setMainId(null);
        setTotalKwh(undefined);
        setGridPct(undefined);
        setRenewablePct(undefined);
        setOtherPct(undefined);
        setGridCountry(undefined);
        setGridSubId(undefined);
        setOtherRows([]);
        setIsInitialLoad(false);
        return;
      }
      try {
        // Load latest main row
        const mains = await listLegacyTableEntries(
          "scope2_electricity_main",
          companyContext
            ? companyScopedListFilters(userId, true, counterpartyId)
            : {
                user_id: userId,
                counterparty_id: null,
                order: { column: "created_at", ascending: false },
              }
        );
        const mainData = mains[0];

        if (mainData) {
          setMainId(String(mainData.id));
          setTotalKwh((mainData.total_kwh as number) ?? undefined);
          setGridPct((mainData.grid_pct as number) ?? undefined);
          setRenewablePct((mainData.renewable_pct as number) ?? undefined);
          setOtherPct((mainData.other_pct as number) ?? undefined);
        } else {
          setMainId(null);
        }

        if (mainData?.id) {
          const allSubs = await listLegacyTableEntries(
            "scope2_electricity_subanswers",
            companyContext
              ? companyScopedListFilters(userId, true, counterpartyId)
              : {
                  user_id: userId,
                  counterparty_id: null,
                  order: { column: "created_at", ascending: true },
                }
          );
          const mainLegacyId = String(mainData.legacy_id || mainData.id);
          const subData = allSubs.filter((r) => {
            const mid = String(r.main_id ?? "");
            return mid === mainLegacyId || mid === String(mainData.id);
          });

          const grid = subData.find((r) => r.type === "grid");
          if (grid) {
            setGridSubId(String(grid.id));
            setGridCountry(grid.provider_country as "UAE" | "Pakistan");
          } else {
            setGridSubId(undefined);
            setGridCountry(undefined);
          }

          const others = subData.filter((r) => r.type === "other");
          setOtherRows(others.map((r) => ({
            id: crypto.randomUUID(),
            dbId: String(r.id),
            type: r.other_sources_type as FuelType | undefined,
            fuel: (r.other_sources_fuel as string) ?? undefined,
            unit: (r.other_sources_unit as string) ?? undefined,
            quantity: (r.other_sources_quantity as number) ?? undefined,
            factor: (r.other_sources_factor as number) ?? undefined,
            emissions: (r.other_sources_emissions as number) ?? undefined,
          })));
        } else {
          setOtherRows([]);
          setGridSubId(undefined);
          setGridCountry(undefined);
        }
      } catch (e: any) {
        console.error(e);
        toast({ title: "Error", description: e.message || "Failed to load Scope 2 data", variant: "destructive" });
      } finally {
        setIsInitialLoad(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- omit toast (unstable); reload only on identity/scope inputs
  }, [userId, companyContext, counterpartyId, embedded]);

  // Restore draft after initial load when there is no saved DB data yet
  useEffect(() => {
    if (embedded) {
      hasRestoredDraftRef.current = true;
      return;
    }
    if (isInitialLoad || hasRestoredDraftRef.current || !userId) return;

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

      // Only restore top-level fields when there is no existing main row
      if (!mainId) {
        if (typeof parsed.totalKwh === "number") setTotalKwh(parsed.totalKwh);
        if (typeof parsed.gridPct === "number") setGridPct(parsed.gridPct);
        if (typeof parsed.renewablePct === "number") setRenewablePct(parsed.renewablePct);
        if (typeof parsed.otherPct === "number") setOtherPct(parsed.otherPct);
        if (parsed.gridCountry === "UAE" || parsed.gridCountry === "Pakistan") {
          setGridCountry(parsed.gridCountry);
        }
      }

      // Merge unsaved "other" rows
      const draftRows = Array.isArray(parsed.otherRows) ? parsed.otherRows : [];
      if (draftRows.length > 0) {
        setOtherRows(prev => {
          const existingIds = new Set(prev.map(r => r.id));
          const mergedDraft = draftRows
            .filter((r: any) => r && r.id && !existingIds.has(r.id))
            .map((r: any) => ({
              ...r,
              dbId: undefined,
            }));
          return mergedDraft.length > 0 ? [...prev, ...mergedDraft] : prev;
        });
      }
    } catch (e) {
      console.warn("Failed to restore ElectricityEmissions draft from sessionStorage:", e);
    } finally {
      hasRestoredDraftRef.current = true;
    }
  }, [isInitialLoad, userId, mainId, embedded]);

  // Persist draft form + unsaved other rows
  useEffect(() => {
    if (embedded || !hasRestoredDraftRef.current || !userId) return;

    try {
      const key = getDraftKey();
      const draftRows = otherRows.filter(r => !r.dbId);
      const hasTopLevel =
        typeof totalKwh === "number" ||
        typeof gridPct === "number" ||
        typeof renewablePct === "number" ||
        typeof otherPct === "number" ||
        !!gridCountry;

      if (!hasTopLevel && draftRows.length === 0) {
        sessionStorage.removeItem(key);
        return;
      }

      const payload = {
        totalKwh,
        gridPct,
        renewablePct,
        otherPct,
        gridCountry,
        otherRows: draftRows,
        ts: Date.now(),
      };
      sessionStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
      console.warn("Failed to persist ElectricityEmissions draft to sessionStorage:", e);
    }
  }, [userId, totalKwh, gridPct, renewablePct, otherPct, gridCountry, otherRows]);

  const updateOtherRow = (id: string, patch: Partial<OtherSourceRow>) => {
    setOtherRows(prev => prev.map(r => {
      if (r.id !== id) return r;
      const next: OtherSourceRow = { ...r, ...patch };
      if (next.type && next.fuel && next.unit) {
        const factor = factorsSafeRef.current[next.type]?.[next.fuel]?.[next.unit];
        next.factor = typeof factor === 'number' ? factor : undefined;
      }
      if (typeof next.quantity === 'number' && typeof next.factor === 'number') {
        next.emissions = rowEmissionsKg(next.quantity, next.factor, next.unit);
      } else {
        next.emissions = undefined;
      }
      return next;
    }));
  };

  const addOtherRow = () => setOtherRows(prev => [...prev, newOtherRow()]);
  const removeOtherRow = (id: string) => setOtherRows(prev => prev.filter(r => r.id !== id));

  const deleteExistingOtherRow = async (id: string) => {
    const row = otherRows.find(r => r.id === id);
    if (!row?.dbId) return;
    if (!confirm('Delete this other-source entry?')) return;
    setDeletingIds(prev => new Set(prev).add(id));
    try {
      await deleteLegacyTableEntry("scope2_electricity_subanswers", row.dbId);
      setOtherRows(prev => prev.filter(r => r.id !== id));
      toast({ title: "Deleted", description: "Entry deleted." });
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Failed to delete", variant: "destructive" });
    } finally {
      setDeletingIds(prev => {
        const s = new Set(prev); s.delete(id); return s;
      });
    }
  };

  const computedElectricityEmissions = useMemo(() => {
    if (!totalKwh) return 0;
    const sumOtherEmissions = otherRows.reduce((s, r) => s + (r.emissions || 0), 0);
    return localElectricityEmissionsKg({
      total_kwh: totalKwh,
      grid_pct: gridPct,
      grid_factor: gridFactor,
      other_pct: otherPct,
      other_row_emissions_sum: sumOtherEmissions,
    });
  }, [totalKwh, gridPct, gridCountry, gridFactor, renewablePct, otherPct, otherRows]);

  const [apiElectricityKg, setApiElectricityKg] = useState<number | null>(null);

  useEffect(() => {
    if (!USE_JWT_AUTH) {
      setApiElectricityKg(null);
      return;
    }
    if (!totalKwh) {
      setApiElectricityKg(null);
      return;
    }
    const sumOther = otherRows.reduce((s, r) => s + (r.emissions || 0), 0);
    let cancelled = false;
    void (async () => {
      const kg = await resolveElectricityEmissionsKg({
        total_kwh: totalKwh,
        grid_pct: gridPct,
        grid_factor: gridFactor,
        other_pct: otherPct,
        other_row_emissions_sum: sumOther,
        renewable_pct: renewablePct,
      });
      if (!cancelled) setApiElectricityKg(kg);
    })();
    return () => {
      cancelled = true;
    };
  }, [totalKwh, gridPct, gridFactor, otherPct, renewablePct, otherRows]);

  const displayElectricityEmissions = apiElectricityKg ?? computedElectricityEmissions;

  const gridEmissions = useMemo(() => {
    if (!totalKwh || !gridPct || !gridFactor) return 0;
    return Number(((gridPct / 100) * totalKwh * gridFactor).toFixed(6));
  }, [totalKwh, gridPct, gridFactor]);

  const saveAll = async () => {
    if (!user) {
      toast({ title: "Sign in required", description: "Please log in to save.", variant: "destructive" });
      return;
    }
    if (typeof totalKwh !== 'number') {
      toast({ title: "Missing total", description: "Enter total electricity consumption (kWh).", variant: "destructive" });
      return;
    }
    if (companyContext && !counterpartyId) {
      toast({
        title: "Missing company",
        description: "Select a company before saving electricity data.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const counterpartyPayload = companyContext ? counterpartyId ?? null : null;
      let currentMainId = mainId;
      if (!currentMainId) {
        const created = await insertLegacyTableEntries("scope2_electricity_main", [{
          user_id: user.id,
          counterparty_id: counterpartyPayload,
          total_kwh: totalKwh,
          grid_pct: gridPct ?? null,
          renewable_pct: renewablePct ?? null,
          other_pct: otherPct ?? null,
        }]);
        currentMainId = created[0]?.id ?? null;
        setMainId(currentMainId);
      } else {
        await updateLegacyTableEntry("scope2_electricity_main", currentMainId, {
          counterparty_id: counterpartyPayload,
          total_kwh: totalKwh,
          grid_pct: gridPct ?? null,
          renewable_pct: renewablePct ?? null,
          other_pct: otherPct ?? null,
        });
      }

      if (gridPct && gridPct > 0 && gridCountry && gridFactor) {
        if (gridSubId) {
          await updateLegacyTableEntry("scope2_electricity_subanswers", gridSubId, {
            type: "grid",
            provider_country: gridCountry,
            grid_emission_factor: gridFactor,
            counterparty_id: counterpartyPayload,
          });
        } else {
          const created = await insertLegacyTableEntries("scope2_electricity_subanswers", [{
            user_id: user.id,
            counterparty_id: counterpartyPayload,
            main_id: currentMainId,
            type: "grid",
            provider_country: gridCountry,
            grid_emission_factor: gridFactor,
          }]);
          setGridSubId(created[0]?.id);
        }
      }

      const newOthers = otherRows.filter(r => !r.dbId && r.type && r.fuel && r.unit && typeof r.quantity === 'number' && typeof r.factor === 'number' && typeof r.emissions === 'number');
      const updateOthers = otherRows.filter(r => r.dbId && (r.type || r.fuel || r.unit || typeof r.quantity === 'number' || typeof r.factor === 'number' || typeof r.emissions === 'number'));

      if (newOthers.length > 0) {
        const payload = newOthers.map(r => ({
          user_id: user.id,
          counterparty_id: counterpartyPayload,
          main_id: currentMainId,
          type: 'other',
          other_sources_type: r.type!,
          other_sources_fuel: r.fuel!,
          other_sources_unit: r.unit!,
          other_sources_quantity: r.quantity!,
          other_sources_factor: r.factor!,
          other_sources_emissions: r.emissions!,
        }));
        const createdSubs = await insertLegacyTableEntries("scope2_electricity_subanswers", payload);
        let i = 0;
        setOtherRows((prev) =>
          prev.map((r) => {
            if (r.dbId) return r;
            if (!r.type || !r.fuel || !r.unit || typeof r.quantity !== "number") return r;
            if (i < createdSubs.length) {
              return { ...r, dbId: createdSubs[i++].id };
            }
            return r;
          })
        );
      }

      if (updateOthers.length > 0) {
        await Promise.all(
          updateOthers.map((r) =>
            updateLegacyTableEntry("scope2_electricity_subanswers", r.dbId!, {
              counterparty_id: counterpartyPayload,
              other_sources_type: r.type ?? null,
              other_sources_fuel: r.fuel ?? null,
              other_sources_unit: r.unit ?? null,
              other_sources_quantity: r.quantity ?? null,
              other_sources_factor: r.factor ?? null,
              other_sources_emissions: r.emissions ?? null,
            })
          )
        );
      }

      toast({ title: "Saved", description: "Scope 2 electricity data saved." });
      // Clear draft once saved
      try {
        const key = getDraftKey();
        sessionStorage.removeItem(key);
      } catch {}
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const totalOtherEmissions = otherRows.reduce((sum, r) => sum + (r.emissions || 0), 0);

  const onTotalChangeRef = useRef(onTotalChange);
  onTotalChangeRef.current = onTotalChange;
  useEffect(() => {
    onTotalChangeRef.current?.(displayElectricityEmissions);
  }, [displayElectricityEmissions]);

  const onDetailChangeRef = useRef(onDetailChange);
  onDetailChangeRef.current = onDetailChange;
  useEffect(() => {
    if (!onDetailChangeRef.current) return;
    onDetailChangeRef.current({
      totalKwh,
      gridPct,
      renewablePct,
      otherPct,
      gridCountry,
      gridFactor,
      otherRows: otherRows.map(({ type, fuel, unit, quantity, factor, emissions }) => ({
        type,
        fuel,
        unit,
        quantity,
        factor,
        emissions,
      })),
    });
  }, [totalKwh, gridPct, renewablePct, otherPct, gridCountry, gridFactor, otherRows]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-lg font-semibold text-gray-900">Electricity Consumption</h4>
          <p className="text-sm text-gray-600">Enter your organization's electricity consumption data</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div className="md:col-span-1">
          <Label>Total electricity consumption (kWh)</Label>
          <Input
            type="text"
            inputMode="decimal"
            value={formatNumberInput(totalKwh)}
            onChange={(e) => {
              const value = e.target.value.trim();
              if (value === '') {
                setTotalKwh(undefined);
              } else {
                const normalized = value.replace(/,/g, "");
                if (!/^\d*\.?\d*$/.test(normalized)) return;
                const numValue = Number(normalized);
                if (isFinite(numValue) && numValue >= 0 && numValue <= 999999999999.999999) {
                  setTotalKwh(numValue);
                }
              }
            }}
            placeholder="e.g., 120000"
          />
        </div>
        <div>
          <Label>Grid Energy (%)</Label>
          <Input
            type="number"
            step="any"
            min="0"
            max="100"
            value={gridPct ?? ''}
            onChange={(e) => {
              const value = e.target.value;
              if (value === '') {
                setGridPct(undefined);
              } else {
                const numValue = Number(value);
                if (numValue >= 0 && numValue <= 100) {
                  setGridPct(numValue);
                }
              }
            }}
            placeholder="e.g., 60"
          />
        </div>
        <div>
          <Label>Renewable Energy (%)</Label>
          <Input
            type="number"
            step="any"
            min="0"
            max="100"
            value={renewablePct ?? ''}
            onChange={(e) => {
              const value = e.target.value;
              if (value === '') {
                setRenewablePct(undefined);
              } else {
                const numValue = Number(value);
                if (numValue >= 0 && numValue <= 100) {
                  setRenewablePct(numValue);
                }
              }
            }}
            placeholder="e.g., 30"
          />
        </div>
        <div>
          <Label>Other sources (%)</Label>
          <Input
            type="number"
            step="any"
            min="0"
            max="100"
            value={otherPct ?? ''}
            onChange={(e) => {
              const value = e.target.value;
              if (value === '') {
                setOtherPct(undefined);
              } else {
                const numValue = Number(value);
                if (numValue >= 0 && numValue <= 100) {
                  setOtherPct(numValue);
                }
              }
            }}
            placeholder="e.g., 10"
          />
        </div>
      </div>

      {(embedded || (gridPct && gridPct > 0)) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <h3 className="text-lg font-medium mb-4">Grid sources</h3>
            <Label>Electricity provider country</Label>
            <Select value={gridCountry} onValueChange={v => setGridCountry(v as any)}>
              <SelectTrigger>
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="UAE">UAE</SelectItem>
                <SelectItem value="Pakistan">Pakistan</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Grid emission factor</Label>
            <Input value={gridFactor ?? ''} readOnly placeholder="Auto" />
          </div>
          <div>
            <Label>Grid emissions</Label>
            <Input
              readOnly
              value={gridEmissions ? formatEmission(gridEmissions) : ''}
            />
          </div>
          <div className="md:col-span-3 text-gray-700 font-medium">
            Grid sources emissions: <span className="font-semibold">{formatEmission(gridEmissions)} kg CO2e</span>
          </div>
        </div>
      )}

      {(embedded || (otherPct && otherPct > 0) || otherRows.length > 0) && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Other sources</h3>
            <Button onClick={addOtherRow} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white" disabled={!!factorLibrary && !libraryReady}>
              <Plus className="h-4 w-4 mr-2" /> Add Row
            </Button>
          </div>
          {factorLibrary && !libraryReady && (
            <p className="text-sm text-muted-foreground">
              Loading {factorLibrary === "DEFRA" ? "UK_Fuel_Factors" : "Fuel EPA 1/2/3"}…
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <Label className="text-gray-500">Type</Label>
            <Label className="text-gray-500">Fuel</Label>
            <Label className="text-gray-500">Unit</Label>
            <Label className="text-gray-500">Quantity</Label>
            <div />
          </div>

          <div className="space-y-3">
            {otherRows.map(r => {
              const isDeleting = deletingIds.has(r.id);
              return (
                <div key={r.id} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center p-3 rounded-lg bg-gray-50">
                  <Select
                    value={r.type}
                    onValueChange={v => updateOtherRow(r.id, { type: v, fuel: undefined, unit: undefined })}
                    disabled={!!factorLibrary && !libraryReady}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {fuelTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <Select
                    value={r.fuel}
                    onValueChange={v => updateOtherRow(r.id, { fuel: v, unit: undefined })}
                    disabled={!r.type}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select fuel" />
                    </SelectTrigger>
                    <SelectContent>
                      {fuelsFor(r.type).map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <Select
                    value={r.unit}
                    onValueChange={v => updateOtherRow(r.id, { unit: v })}
                    disabled={!r.type || !r.fuel}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select unit" />
                    </SelectTrigger>
                    <SelectContent>
                      {unitsFor(r.type, r.fuel).map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <Input
                    type="text"
                    inputMode="decimal"
                    value={formatNumberInput(r.quantity)}
                    onChange={e => {
                      const value = e.target.value.trim();
                      if (value === '') {
                        updateOtherRow(r.id, { quantity: undefined });
                      } else {
                        const normalized = value.replace(/,/g, "");
                        if (!/^\d*\.?\d*$/.test(normalized)) return;
                        const numValue = Number(normalized);
                        if (isFinite(numValue) && numValue >= 0 && numValue <= 999999999999.999999) {
                          updateOtherRow(r.id, { quantity: numValue });
                        }
                      }
                    }}
                    placeholder="Enter quantity"
                  />

                  <div className="flex items-center gap-2 justify-end">
                    {r.dbId ? (
                      <Button size="sm" variant="outline" onClick={() => deleteExistingOtherRow(r.id)} disabled={isDeleting} className="text-red-600 hover:text-red-700" aria-label="Delete">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button variant="ghost" className="text-red-600" onClick={() => removeOtherRow(r.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-gray-700 font-medium">
            Other sources emissions: <span className="font-semibold">{formatEmission(totalOtherEmissions)} kg CO2e</span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-4 border-t">
        <div className="text-gray-900 font-medium">
          Total electricity emissions: <span className="font-semibold">{formatEmission(displayElectricityEmissions)} kg CO2e</span>
        </div>
        <div className="flex items-center gap-2">
          {!embedded && (
          <Button onClick={saveAll} disabled={saving} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white">
            <Save className="h-4 w-4 mr-2" /> {saving ? "Saving..." : "Save"}
          </Button>
          )}
          {onSaveAndNext && (
            <Button variant="outline" onClick={onSaveAndNext} className="border-[#1D9E75] text-[#1D9E75] hover:bg-[#EAF7F1]">
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

const ElectricityEmissions: React.FC<ElectricityEmissionsProps> = (props) => {
  if (props.authoritativeInventory) {
    return (
      <LocationBasedElectricity
        reportingYear={props.reportingYear}
        counterpartyId={props.counterpartyId}
        onTotalChange={props.onTotalChange}
        onSaveAndNext={props.onSaveAndNext}
        onInventoryChanged={props.onInventoryChanged}
      />
    );
  }
  return <LegacyElectricityEmissions {...props} />;
};

export default ElectricityEmissions;
