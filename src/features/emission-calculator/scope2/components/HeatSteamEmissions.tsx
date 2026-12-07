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
  companyScopedListFilters,
  deleteLegacyTableEntry,
  insertLegacyTableEntries,
  listLegacyTableEntries,
  updateLegacyTableEntry,
} from "@/integrations/supabase/ghgEntryClient";
import { loadIpccFactorTableRows } from "@/integrations/supabase/ipccFactorLoader";
import { USE_JWT_AUTH } from "@/api/config";
import { resolveHeatSteamEmissionsKg } from "@/api/calcConnection";
import { formatDynamicEmission } from "@/features/emission-calculator/scope1/components/emissionFormatting";

interface HeatRow {
  id?: string;
  entryType: string; // Dynamic type based on standard
  unit: string;
  factor: number;
  quantity?: number;
  emissions?: number;
  dbId?: string;
  // Selected gas for this row; defaults to CO2 when not set
  gas?: "co2" | "ch4" | "n2o";
  // What unit the user is entering the quantity in:
  // "base"  -> as stored in Supabase (usually mmBtu)
  // "mmscf" -> MMSCF, internally converted to mmBtu
  quantityUnit?: "base" | "mmscf";
  // Whether this row supports MMSCF input (when the base unit is mmBtu)
  supportsMMSCF?: boolean;
  // Per‑mmBtu factors from Supabase:
  // - CO2 is stored as kg CO2 / mmBtu
  // - CH4 and N2O are typically stored as g gas / mmBtu
  co2Factor?: number;
  ch4Factor?: number;
  n2oFactor?: number;
}

// Fallback factor if we cannot read anything from Supabase
const HEAT_DEFAULT_FACTOR = 0.17355; // kg CO2e per kWh (fallback)

// Approximate energy content of natural gas:
// 1 MMSCF ≈ 1037 mmBtu (1 scf ≈ 1037 Btu)
const MMBTU_PER_MMSCF = 1037;

const parseNumber = (value: any): number | undefined => {
  if (typeof value === "number") return isFinite(value) ? value : undefined;
  if (value == null) return undefined;
  const cleaned = String(value).replace(/,/g, "");
  const n = parseFloat(cleaned);
  return isFinite(n) ? n : undefined;
};

// Find the first column value whose key matches any of the provided patterns.
const pickFirstValue = (row: any, patterns: RegExp[]): any => {
  if (!row || typeof row !== "object") return undefined;
  const keys = Object.keys(row);
  for (const p of patterns) {
    const key = keys.find((k) => p.test(k));
    if (key) return row[key];
  }
  return undefined;
};

// Compute emissions in kg for the selected gas only (no CO2e conversion).
// CO2 factor is in kg/unit; CH4 & N2O factors are in g/unit (converted to kg below).
const computeEmissionsKg = (
  gas: "co2" | "ch4" | "n2o",
  factorPerUnit: number,
  quantityInBaseUnit: number
): number => {
  if (!isFinite(factorPerUnit) || !isFinite(quantityInBaseUnit)) {
    return 0;
  }
  if (gas === "co2") {
    return Number((quantityInBaseUnit * factorPerUnit).toFixed(6));
  }
  return Number(((quantityInBaseUnit * factorPerUnit) / 1000).toFixed(6));
};

const formatNumberInput = (raw?: number): string => {
  if (raw == null || !isFinite(raw)) return "";
  return raw.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  });
};

const getFactorForGas = (row: HeatRow, gas: "co2" | "ch4" | "n2o"): number => {
  if (gas === "co2") {
    if (typeof row.co2Factor === "number") return row.co2Factor;
    return row.factor ?? HEAT_DEFAULT_FACTOR;
  }
  if (gas === "ch4") {
    if (typeof row.ch4Factor === "number") return row.ch4Factor;
    return row.factor ?? HEAT_DEFAULT_FACTOR;
  }
  if (gas === "n2o") {
    if (typeof row.n2oFactor === "number") return row.n2oFactor;
    return row.factor ?? HEAT_DEFAULT_FACTOR;
  }
  return row.factor ?? HEAT_DEFAULT_FACTOR;
};

// Map DB entry_type back to display Activity used in the reference tables.
const mapEntryTypeFromDb = (
  entryType: string
): string => {
  const lower = (entryType || "").toLowerCase();
  if (lower.includes("district")) {
    return "District steam and heat";
  }
  return "Steam and Heat";
};

type OutputUnit = "kg" | "tonnes" | "g" | "short_ton";

const HEATSTEAM_TABLE_UK = "scope2_heatsteam_entries";
const HEATSTEAM_TABLE_EPA = "scope2_heatsteam_entries_epa";

interface HeatSteamEmissionsProps {
  onTotalChange?: (total: number) => void;
  onSaveAndNext?: () => void;
  /**
   * When set, forces the standard (e.g. for EPA calculator).
   * If provided, the selector is locked to this value.
   */
  forcedStandard?: "UK" | "EBT";
  /**
   * When "epa", data is stored in scope2_heatsteam_entries_epa so UK and EPA data are separate.
   */
  storageVariant?: "uk" | "epa";
  companyContext?: boolean;
  counterpartyId?: string;
}

const HeatSteamEmissions: React.FC<HeatSteamEmissionsProps> = ({
  onTotalChange,
  onSaveAndNext,
  forcedStandard,
  storageVariant = "uk",
  companyContext = false,
  counterpartyId,
}) => {
  const heatSteamTable = storageVariant === "epa" ? HEATSTEAM_TABLE_EPA : HEATSTEAM_TABLE_UK;
  const { user } = useAuth();
  const { toast } = useToast();
  const onTotalChangeRef = useRef(onTotalChange);
  onTotalChangeRef.current = onTotalChange;

  const userId = user?.id || null;
  const [heatSteamStandard, setHeatSteamStandard] = useState<"UK" | "EBT">(forcedStandard ?? "UK");
  const [heatSteamDataUK, setHeatSteamDataUK] = useState<
    Array<{
      Type: string;
      Unit: string;
      co2Factor?: number; // kg CO2 / mmBtu
      ch4Factor?: number; // g CH4 / mmBtu
      n2oFactor?: number; // g N2O / mmBtu
    }>
  >([]);
  const [heatSteamDataEBT, setHeatSteamDataEBT] = useState<
    Array<{
      Type: string;
      Unit: string;
      co2Factor?: number;
      ch4Factor?: number;
      n2oFactor?: number;
    }>
  >([]);

  const [heatRows, setHeatRows] = useState<HeatRow[]>([]);
  const [savingHeat, setSavingHeat] = useState(false);
  const [outputUnit, setOutputUnit] = useState<OutputUnit>("kg");
  // When true, we already have user-specific rows from the DB and should
  // not overwrite them with auto-generated rows from the reference tables.
  const [hasUserRows, setHasUserRows] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const hasRestoredDraftRef = useRef(false);

  const getDraftKey = () => {
    const standardKey = heatSteamStandard || "UK";
    const storageKey = storageVariant === "epa" ? "epa" : "uk";
    if (companyContext && counterpartyId && userId) return tenantStorageKey(`heatSteamDraft:${storageKey}:${standardKey}:company:${counterpartyId}:${userId}`);
    if (companyContext && counterpartyId) return tenantStorageKey(`heatSteamDraft:${storageKey}:${standardKey}:company:${counterpartyId}:anon`);
    if (userId) return tenantStorageKey(`heatSteamDraft:${storageKey}:${standardKey}:user:${userId}`);
    return tenantStorageKey(`heatSteamDraft:${storageKey}:${standardKey}:anon`);
  };

  // Load heat and steam reference data for both standards
  useEffect(() => {
    const loadReferenceData = async () => {
      try {
        const formatRows = (rows: Record<string, unknown>[]) =>
          rows.map((row: any) => {
            const type =
              row["Type"] || row.type || row["type"] || row["Activity"] || row.activity;
            const unit = row["Unit"] || row.unit || row["unit"];

            const co2Raw =
              pickFirstValue(row, [/^kg\s*CO2\s*\/\s*mmBtu$/i, /CO2.*mmBtu/i]) ??
              row["kg CO₂e"] ??
              row["kg CO2e"] ??
              row.kg_co2e;
            const ch4Raw =
              pickFirstValue(row, [/CH4.*mmBtu/i, /g\s*CH4.*mmBtu/i]) ??
              row["CH4"] ??
              row["CH₄"] ??
              row.ch4 ??
              row["CH4 Factor"] ??
              row.ch4_factor;
            const n2oRaw =
              pickFirstValue(row, [/N2O.*mmBtu/i, /g\s*N2O.*mmBtu/i]) ??
              row["N2O"] ??
              row["N20"] ??
              row.n2o ??
              row["N2O Factor"] ??
              row.n2o_factor;

            const co2Factor = parseNumber(co2Raw);
            const ch4Factor = parseNumber(ch4Raw);
            const n2oFactor = parseNumber(n2oRaw);

            return {
              Type: type,
              Unit: unit,
              // CO2 is already kg CO2 / mmBtu
              co2Factor: co2Factor ?? HEAT_DEFAULT_FACTOR,
              // CH4 & N2O are stored as g / mmBtu; keep them as‑is, and convert to kg
              // only when computing emissions.
              ch4Factor: ch4Factor ?? undefined,
              n2oFactor: n2oFactor ?? undefined,
            };
          });

        const uk = await loadIpccFactorTableRows([
          "heat and steam",
          "heat_and_steam",
        ]);
        if (uk.rows.length > 0) {
          setHeatSteamDataUK(formatRows(uk.rows));
        }

        const ebt = await loadIpccFactorTableRows([
          "heat and steam EBT",
          "heat_and_steam_ebt",
        ]);
        if (ebt.rows.length > 0) {
          setHeatSteamDataEBT(formatRows(ebt.rows));
        }
      } catch (error: any) {
        console.error('Error loading heat and steam reference data:', error);
      }
    };
    loadReferenceData();
  }, []);

  // Update rows when standard or data changes - dynamically create rows based on
  // available types, but only when we don't already have user-specific rows loaded.
  useEffect(() => {
    const dataSource =
      heatSteamStandard === "UK" ? heatSteamDataUK : heatSteamDataEBT;

    if (dataSource.length === 0) {
      // If no data yet, keep existing rows or set empty
      return;
    }

    if (hasUserRows) {
      // We've already loaded rows from scope2_heatsteam_entries; don't override them.
      return;
    }

    // Create rows from the data source, preserving quantities if types match
    setHeatRows((prev) => {
      const newRows: HeatRow[] = dataSource.map((dataItem, index) => {
        // Try to find existing row with same type to preserve quantity
        const existingRow = prev.find((r) => r.entryType === dataItem.Type);

        const gas: "co2" | "ch4" | "n2o" = existingRow?.gas ?? "co2";
        const supportsMMSCF =
          typeof dataItem.Unit === "string" &&
          dataItem.Unit.toLowerCase().includes("mmbtu");
        const quantityUnit: "base" | "mmscf" =
          existingRow?.quantityUnit ?? "base";

        const baseRow: HeatRow = {
          id: existingRow?.id || `heat-${index}-${Date.now()}`,
          entryType: dataItem.Type,
          unit: dataItem.Unit || "mmBtu",
          factor: 0,
          quantity: existingRow?.quantity,
          emissions: undefined,
          dbId: existingRow?.dbId,
          gas,
          quantityUnit,
          supportsMMSCF,
          co2Factor: dataItem.co2Factor ?? HEAT_DEFAULT_FACTOR,
          ch4Factor: dataItem.ch4Factor,
          n2oFactor: dataItem.n2oFactor,
        };

        const factorForGas = getFactorForGas(baseRow, gas);
        baseRow.factor = factorForGas;

        if (typeof baseRow.quantity === "number") {
          const qtyInBase =
            quantityUnit === "mmscf" && supportsMMSCF
              ? baseRow.quantity * MMBTU_PER_MMSCF
              : baseRow.quantity;
          baseRow.emissions = computeEmissionsKg(gas, factorForGas, qtyInBase);
        }

        return baseRow;
      });

      return newRows;
    });
  }, [heatSteamStandard, heatSteamDataUK, heatSteamDataEBT, hasUserRows]);

  // When we *do* have user-specific rows (loaded from scope2_heatsteam_entries),
  // re‑attach the latest per‑gas factors and MMSCF support flags from the
  // reference tables so that factor/emission calculations stay consistent.
  useEffect(() => {
    if (!hasUserRows) return;
    const dataSource =
      heatSteamStandard === "UK" ? heatSteamDataUK : heatSteamDataEBT;
    if (dataSource.length === 0) return;

    setHeatRows((prev) =>
      prev.map((row) => {
        const ref = dataSource.find((d) => d.Type === row.entryType);
        if (!ref) return row;

        const gas: "co2" | "ch4" | "n2o" = row.gas ?? "co2";
        const quantityUnit: "base" | "mmscf" = row.quantityUnit ?? "base";
        const supportsMMSCF =
          typeof ref.Unit === "string" &&
          ref.Unit.toLowerCase().includes("mmbtu");

        const next: HeatRow = {
          ...row,
          unit: ref.Unit || row.unit,
          co2Factor: ref.co2Factor ?? row.co2Factor,
          ch4Factor: ref.ch4Factor ?? row.ch4Factor,
          n2oFactor: ref.n2oFactor ?? row.n2oFactor,
          gas,
          quantityUnit,
          supportsMMSCF,
        };

        const factorForGas = getFactorForGas(next, gas);
        next.factor = factorForGas;

        if (typeof next.quantity === "number") {
          const qtyInBase =
            quantityUnit === "mmscf" && supportsMMSCF
              ? next.quantity * MMBTU_PER_MMSCF
              : next.quantity;
          next.emissions = computeEmissionsKg(gas, factorForGas, qtyInBase);
        } else {
          next.emissions = undefined;
        }

        return next;
      })
    );
  }, [hasUserRows, heatSteamStandard, heatSteamDataUK, heatSteamDataEBT]);

  // Load saved user data
  useEffect(() => {
    const load = async () => {
      if (!userId) return;
      if (companyContext && !counterpartyId) {
        setHeatRows([]);
        setHasUserRows(false);
        setIsInitialLoad(false);
        return;
      }
      try {
        // Load Heat & Steam entries (UK table or EPA table per storageVariant)
        const heatData = await listLegacyTableEntries(
          heatSteamTable,
          companyContext
            ? companyScopedListFilters(userId, true, counterpartyId)
            : {
                user_id: userId,
                counterparty_id: null,
                order: { column: "created_at", ascending: true },
              }
        );

        // Load saved standard if available, unless forced (EPA)
        if (!forcedStandard && heatData.length > 0 && heatData[0].standard) {
          const std = String(heatData[0].standard);
          if (std === "UK" || std === "EBT") setHeatSteamStandard(std);
        }

        // Convert saved data to rows.
        const savedRows: HeatRow[] = heatData.map((row) => {
          const unit = row.unit as string | undefined;
          const supportsMMSCF =
            typeof unit === "string" && unit.toLowerCase().includes("mmbtu");

          const displayEntryType = mapEntryTypeFromDb(row.entry_type as string);

          return {
            id: crypto.randomUUID(),
            dbId: String(row.id),
            entryType: displayEntryType,
            unit: unit ?? "",
            factor: (row.emission_factor as number | undefined) ?? HEAT_DEFAULT_FACTOR,
            quantity: (row.quantity as number | undefined) ?? undefined,
            emissions: (row.emissions as number | undefined) ?? undefined,
            // Persisted rows historically only stored CO2; default gas & quantity unit.
            gas: "co2" as const,
            quantityUnit: "base" as const,
            supportsMMSCF,
          };
        });

        // If we have saved data, prefer it over auto-generated reference rows.
        if (savedRows.length > 0) {
          setHeatRows(savedRows);
          setHasUserRows(true);
          const u = String(heatData[0].emissions_output_unit || "") as OutputUnit;
          if (u === "kg" || u === "tonnes" || u === "g" || u === "short_ton") {
            setOutputUnit(u);
          }
        }
      } catch (e: any) {
        console.error(e);
        toast({ title: "Error", description: e.message || "Failed to load Heat & Steam data", variant: "destructive" });
      } finally {
        setIsInitialLoad(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- omit toast (unstable); reload only on identity/scope inputs
  }, [userId, forcedStandard, heatSteamTable, companyContext, counterpartyId]);

  // Restore draft only when there are no user rows yet
  useEffect(() => {
    if (isInitialLoad || hasRestoredDraftRef.current || !userId) return;
    if (hasUserRows) {
      hasRestoredDraftRef.current = true;
      return;
    }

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
        setHeatRows(draftRows.map((r: any) => ({ ...r, dbId: undefined })));
      }
    } catch (e) {
      console.warn("Failed to restore HeatSteamEmissions draft from sessionStorage:", e);
    } finally {
      hasRestoredDraftRef.current = true;
    }
  }, [isInitialLoad, hasUserRows, userId, heatSteamStandard]);

  // Persist draft rows (non-DB rows) to sessionStorage
  useEffect(() => {
    if (!hasRestoredDraftRef.current || !userId) return;

    try {
      const key = getDraftKey();
      const draftRows = heatRows.filter(r => !r.dbId);
      if (draftRows.length === 0) {
        sessionStorage.removeItem(key);
        return;
      }

      const payload = {
        rows: draftRows,
        outputUnit,
        heatSteamStandard,
        ts: Date.now(),
      };
      sessionStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
      console.warn("Failed to persist HeatSteamEmissions draft to sessionStorage:", e);
    }
  }, [heatRows, outputUnit, heatSteamStandard, userId]);

  // If forced (EPA), lock the standard.
  useEffect(() => {
    if (forcedStandard) {
      setHeatSteamStandard(forcedStandard);
    }
  }, [forcedStandard]);

  const reconcileHeatViaApi = (snap: HeatRow) => {
    if (!USE_JWT_AUTH || typeof snap.quantity !== "number") return;
    const gas: "co2" | "ch4" | "n2o" = snap.gas ?? "co2";
    const quantityUnit: "base" | "mmscf" = snap.quantityUnit ?? "base";
    void (async () => {
      const kg = await resolveHeatSteamEmissionsKg({
        quantity: snap.quantity!,
        gas,
        quantity_unit: quantityUnit === "mmscf" && snap.supportsMMSCF ? "mmscf" : "base",
        entry_type: snap.entryType,
        unit: snap.unit,
        co2_factor: snap.co2Factor,
        ch4_factor: snap.ch4Factor,
        n2o_factor: snap.n2oFactor,
        standard: heatSteamStandard === "UK" ? "uk" : "ebt",
      });
      setHeatRows((prev) =>
        prev.map((r) => {
          if (r.entryType !== snap.entryType) return r;
          if (r.quantity !== snap.quantity || (r.gas ?? "co2") !== gas) return r;
          if ((r.quantityUnit ?? "base") !== quantityUnit) return r;
          if (r.emissions === kg) return r;
          return { ...r, emissions: kg };
        })
      );
    })();
  };

  const updateHeatRowQty = (entryType: string, qty?: number) => {
    let snapshot: HeatRow | null = null;
    setHeatRows((prev) =>
      prev.map((r) => {
        if (r.entryType !== entryType) return r;
        const gas: "co2" | "ch4" | "n2o" = r.gas ?? "co2";
        const quantityUnit: "base" | "mmscf" = r.quantityUnit ?? "base";
        const supportsMMSCF = !!r.supportsMMSCF;

        const next: HeatRow = {
          ...r,
          quantity: qty,
          gas,
          quantityUnit,
          supportsMMSCF,
        };

        const factorForGas = getFactorForGas(next, gas);
        next.factor = factorForGas;

        if (typeof next.quantity === "number") {
          const qtyInBase =
            quantityUnit === "mmscf" && supportsMMSCF
              ? next.quantity * MMBTU_PER_MMSCF
              : next.quantity;
          next.emissions = computeEmissionsKg(gas, factorForGas, qtyInBase);
        } else {
          next.emissions = undefined;
        }

        snapshot = next;
        return next;
      })
    );
    if (snapshot) reconcileHeatViaApi(snapshot);
  };

  const saveHeat = async () => {
    if (!user) { 
      toast({ title: "Sign in required", description: "Please log in to save.", variant: "destructive" }); 
      return; 
    }
    const validRows = heatRows.filter(r => typeof r.quantity === 'number' && typeof r.factor === 'number' && typeof r.emissions === 'number');
    if (validRows.length === 0) { 
      toast({ title: "Nothing to save", description: "Enter quantities for heat & steam." }); 
      return; 
    }
    if (companyContext && !counterpartyId) {
      toast({
        title: "Missing company",
        description: "Select a company before saving Heat & Steam.",
        variant: "destructive",
      });
      return;
    }
    setSavingHeat(true);
    try {
      const inserts = validRows.filter(r => !r.dbId).map(r => ({
        user_id: user.id,
        counterparty_id: companyContext ? counterpartyId ?? null : null,
        entry_type: mapEntryTypeForDb(r.entryType),
        unit: r.unit,
        emission_factor: r.factor,
        quantity: r.quantity!,
        emissions: r.emissions!,
        standard: heatSteamStandard,
        emissions_output: convertEmissionNumeric(r.emissions, outputUnit),
        emissions_output_unit: outputUnit,
      }));
      let created: { id: string }[] = [];
      if (inserts.length > 0) {
        created = await insertLegacyTableEntries(heatSteamTable, inserts);
        console.info(
          `[HeatSteam] inserted ${created.length} row(s) into ${heatSteamTable}`,
          created.map((c) => c.id)
        );
      }

      const rowsToUpdate = validRows.filter((r) => r.dbId);
      if (rowsToUpdate.length > 0) {
        await Promise.all(
          rowsToUpdate.map((r) =>
            updateLegacyTableEntry(heatSteamTable, r.dbId!, {
              counterparty_id: companyContext ? counterpartyId ?? null : null,
              entry_type: mapEntryTypeForDb(r.entryType),
              unit: r.unit,
              emission_factor: r.factor,
              quantity: r.quantity!,
              emissions: r.emissions!,
              standard: heatSteamStandard,
              emissions_output: convertEmissionNumeric(r.emissions, outputUnit),
              emissions_output_unit: outputUnit,
            })
          )
        );
      }

      // Clear draft after successful save
      try {
        const key = getDraftKey();
        sessionStorage.removeItem(key);
      } catch {}

      const newData = await listLegacyTableEntries(
        heatSteamTable,
        companyContext
          ? companyScopedListFilters(user.id, true, counterpartyId)
          : { user_id: user.id, counterparty_id: null, order: { column: "created_at", ascending: true } }
      );
      console.info(`[HeatSteam] reloaded ${newData.length} row(s) from ${heatSteamTable}`);

      if (newData.length === 0 && (created.length > 0 || rowsToUpdate.length > 0)) {
        let createdIdx = 0;
        setHeatRows((prev) =>
          prev.map((r) => {
            if (r.dbId) return r;
            if (createdIdx < created.length) {
              return { ...r, dbId: created[createdIdx++].id };
            }
            return r;
          })
        );
        setHasUserRows(true);
      } else if (newData.length > 0) {
        const savedRows: HeatRow[] = newData.map((row) => {
          const unit = row.unit as string | undefined;
          const supportsMMSCF =
            typeof unit === "string" && unit.toLowerCase().includes("mmbtu");
          return {
            id: crypto.randomUUID(),
            dbId: String(row.id),
            entryType: mapEntryTypeFromDb(row.entry_type as string),
            unit: unit ?? "",
            factor: (row.emission_factor as number | undefined) ?? HEAT_DEFAULT_FACTOR,
            quantity: (row.quantity as number | undefined) ?? undefined,
            emissions: (row.emissions as number | undefined) ?? undefined,
            gas: "co2" as const,
            quantityUnit: "base" as const,
            supportsMMSCF,
          };
        });
        setHeatRows(savedRows);
        setHasUserRows(true);
      }

      toast({ title: "Saved", description: "Heat & Steam saved." });
    } catch (e: any) {
      console.error("Heat & Steam save error:", e);
      toast({ title: "Error", description: e.message || "Failed to save", variant: "destructive" });
    } finally {
      setSavingHeat(false);
    }
  };

  const deleteHeatRow = async (row: HeatRow) => {
    // If this row exists in the DB, delete it there as well.
    if (row.dbId) {
      try {
        await deleteLegacyTableEntry(heatSteamTable, row.dbId);
      } catch (e: any) {
        toast({
          title: "Error",
          description: e?.message || "Failed to delete heat & steam entry",
          variant: "destructive",
        });
        return;
      }
    }

    setHeatRows((prev) => prev.filter((r) => r.id !== row.id && r.entryType !== row.entryType));
  };

  const totalHeatEmissions = heatRows.reduce((sum, r) => sum + (r.emissions || 0), 0);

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

  // Map any display entry type back to one of the two canonical
  // values allowed by the DB CHECK constraint on scope2_heatsteam_entries.entry_type.
  const mapEntryTypeForDb = (
    entryType: string
  ): "Onsite heat and steam" | "District heat and steam" => {
    const lower = (entryType || "").toLowerCase();
    if (lower.includes("district")) {
      return "District heat and steam";
    }
    // Default to onsite when we can't tell
    return "Onsite heat and steam";
  };

  useEffect(() => {
    onTotalChangeRef.current?.(totalHeatEmissions);
  }, [totalHeatEmissions]);

  const addHeatRow = () => {
    const dataSource =
      heatSteamStandard === "UK" ? heatSteamDataUK : heatSteamDataEBT;

    setHeatRows((prev) => {
      const template =
        dataSource.find((d) => d.Type) || dataSource[0] || null;

      const gas: "co2" | "ch4" | "n2o" = "co2";
      const unit = template?.Unit || "mmBtu";
      const supportsMMSCF =
        typeof unit === "string" && unit.toLowerCase().includes("mmbtu");

      const baseRow: HeatRow = {
        id: crypto.randomUUID(),
        entryType: template?.Type || "Steam and Heat",
        unit,
        factor: 0,
        quantity: undefined,
        emissions: undefined,
        gas,
        quantityUnit: "base",
        supportsMMSCF,
        co2Factor: template?.co2Factor ?? HEAT_DEFAULT_FACTOR,
        ch4Factor: template?.ch4Factor,
        n2oFactor: template?.n2oFactor,
      };

      const factorForGas = getFactorForGas(baseRow, gas);
      baseRow.factor = factorForGas;

      return [...prev, baseRow];
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-lg font-semibold text-gray-900">Heat & Steam Consumption</h4>
          <p className="text-sm text-gray-600">Enter your organization's heat and steam consumption data</p>
        </div>
        <Button onClick={addHeatRow} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white">
          <Plus className="h-4 w-4 mr-2" /> Add Row
        </Button>
      </div>

      {/* Standard Selection (hidden when forced, e.g. EPA calculator) */}
      {!forcedStandard && (
        <div className="mb-4">
          <Label className="flex items-center gap-1 mb-2">Standard</Label>
          <Select
            value={heatSteamStandard}
            onValueChange={(value: "UK" | "EBT") => {
              setHeatSteamStandard(value);
            }}
          >
            <SelectTrigger className="w-full md:w-[200px]">
              <SelectValue placeholder="Select standard" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UK">UK Standard</SelectItem>
              <SelectItem value="EBT">DEFRA Standard</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Dynamically render rows based on selected standard */}
      {heatRows.length === 0 ? (
        <div className="text-sm text-gray-600">Loading heat and steam data...</div>
      ) : (
        heatRows.map((row) => {
          const gas: "co2" | "ch4" | "n2o" = row.gas ?? "co2";
          const quantityUnit: "base" | "mmscf" = row.quantityUnit ?? "base";
          const supportsMMSCF = !!row.supportsMMSCF;

          const factorLabel =
            gas === "co2"
              ? `Factor (kg CO2 / ${row.unit})`
              : gas === "ch4"
              ? `Factor (g CH4 / ${row.unit})`
              : `Factor (g N2O / ${row.unit})`;

          return (
            <div
              key={row.id || row.entryType}
              className="space-y-3 rounded-lg bg-gray-50 p-3"
            >
              {/* Row 1: Activity + Emission type */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                  <Label>
                    {forcedStandard ? "Steam and Heat" : row.entryType}
                  </Label>
                  {supportsMMSCF ? (
                    <div className="mt-1 flex gap-2">
                      <Select
                        value={quantityUnit}
                        onValueChange={(value: "base" | "mmscf") => {
                          let snapshot: HeatRow | null = null;
                          setHeatRows((prev) =>
                            prev.map((r) => {
                              if (r.entryType !== row.entryType) return r;
                              const gasForRow: "co2" | "ch4" | "n2o" = r.gas ?? "co2";
                              const next: HeatRow = {
                                ...r,
                                quantityUnit: value,
                                gas: gasForRow,
                                supportsMMSCF: true,
                              };
                            const factorForGas = getFactorForGas(
                              next,
                              gasForRow
                            );
                            next.factor = factorForGas;

                            if (typeof next.quantity === "number") {
                              const qtyInBase =
                                value === "mmscf"
                                  ? next.quantity * MMBTU_PER_MMSCF
                                  : next.quantity;
                              next.emissions = computeEmissionsKg(
                                gasForRow,
                                factorForGas,
                                qtyInBase
                              );
                              } else {
                                next.emissions = undefined;
                              }
                              snapshot = next;
                              return next;
                            })
                          );
                          if (snapshot) reconcileHeatViaApi(snapshot);
                        }}
                      >
                        <SelectTrigger className="w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="base">{row.unit}</SelectItem>
                          <SelectItem value="mmscf">mmScf</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={formatNumberInput(row.quantity)}
                        onChange={(e) => {
                          const value = e.target.value.trim();
                          if (value === "") {
                            updateHeatRowQty(row.entryType, undefined);
                          } else {
                            const normalized = value.replace(/,/g, "");
                            if (!/^\d*\.?\d*$/.test(normalized)) return;
                            const numValue = Number(normalized);
                            if (isFinite(numValue) && numValue >= 0 && numValue <= 999999999999.999999) {
                              updateHeatRowQty(row.entryType, numValue);
                            }
                          }
                        }}
                        placeholder={
                          quantityUnit === "mmscf"
                            ? "Enter mmScf"
                            : `Enter ${row.unit}`
                        }
                      />
                    </div>
                  ) : (
                    <Input
                      className="mt-1"
                      type="text"
                      inputMode="decimal"
                      value={formatNumberInput(row.quantity)}
                      onChange={(e) => {
                        const value = e.target.value.trim();
                        if (value === "") {
                          updateHeatRowQty(row.entryType, undefined);
                        } else {
                          const normalized = value.replace(/,/g, "");
                          if (!/^\d*\.?\d*$/.test(normalized)) return;
                          const numValue = Number(normalized);
                          if (isFinite(numValue) && numValue >= 0 && numValue <= 999999999999.999999) {
                            updateHeatRowQty(row.entryType, numValue);
                          }
                        }
                      }}
                      placeholder={`Enter ${row.unit}`}
                    />
                  )}
                </div>
                <div>
                  <Label>Emission type</Label>
                  <Select
                    value={gas}
                    onValueChange={(value: "co2" | "ch4" | "n2o") => {
                      let snapshot: HeatRow | null = null;
                      setHeatRows((prev) =>
                        prev.map((r) => {
                          if (r.entryType !== row.entryType) return r;
                          const next: HeatRow = {
                            ...r,
                            gas: value,
                          };
                          const factorForGas = getFactorForGas(next, value);
                          next.factor = factorForGas;

                          if (typeof next.quantity === "number") {
                            const qtyInBase =
                              next.quantityUnit === "mmscf" && next.supportsMMSCF
                                ? next.quantity * MMBTU_PER_MMSCF
                                : next.quantity;
                            next.emissions = computeEmissionsKg(
                              value,
                              factorForGas,
                              qtyInBase
                            );
                          } else {
                            next.emissions = undefined;
                          }
                          snapshot = next;
                          return next;
                        })
                      );
                      if (snapshot) reconcileHeatViaApi(snapshot);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="co2">CO2</SelectItem>
                      <SelectItem value="ch4">CH4</SelectItem>
                      <SelectItem value="n2o">N2O</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Row 2: Emissions + Factor + Delete */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <Label>Emissions ({outputUnit})</Label>
                  <Input readOnly value={convertEmission(row.emissions)} />
                </div>
                <div>
                  <Label>{factorLabel}</Label>
                  <Input readOnly value={row.factor.toFixed(6)} />
                </div>
                <div className="flex items-end justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-red-600"
                    onClick={() => deleteHeatRow(row)}
                    aria-label="Delete heat & steam row"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })
      )}

      <div className="flex items-center justify-between pt-4 border-t">
        <div className="text-gray-900 font-medium">
          Total heat & steam emissions:{" "}
          <span className="font-semibold">
            {convertEmission(totalHeatEmissions)} {outputUnit}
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
            <Button onClick={saveHeat} disabled={savingHeat} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white">
              <Save className="h-4 w-4 mr-2" /> {savingHeat ? "Saving..." : "Save"}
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

export default HeatSteamEmissions;
