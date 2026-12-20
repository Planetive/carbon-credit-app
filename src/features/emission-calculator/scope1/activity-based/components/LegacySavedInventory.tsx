import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { loadEpaIpccResults } from "@/lib/epaIpccResults";
import {
  getEpaIpccDetailTableName,
  loadLegacyCategoryDetailRows,
} from "@/integrations/supabase/ghgEntryAggregates";
import { deleteLegacyTableEntry } from "@/integrations/supabase/ghgEntryClient";
import type { GroupedScope1Total } from "../legacyMapping";
import type { Scope1ActivityGroupId } from "../types";
import {
  RecordedEmissionsTable,
  RecordedRowAction,
  formatKgAsTonnesDisplay,
} from "@/features/emission-calculator/workspace/recordedEmissions";

type Props = {
  groupId: Scope1ActivityGroupId;
  editableNote?: string;
  /** Historical rows stay visible, with no delete control. */
  readOnly?: boolean;
  /** Fired after a successful delete so parent forms can refresh. */
  onChanged?: () => void;
};

type EntryRow = {
  id: string;
  label: string;
  kg: number;
  raw: Record<string, unknown>;
};

type CategoryBlock = {
  key: string;
  label: string;
  totalKg: number;
  table: string;
  rows: EntryRow[];
  open: boolean;
};

const RESULT_KEYS = new Set(["flaring", "venting", "vehicular", "kitchen", "power", "heating"]);

function rowKg(key: string, row: Record<string, unknown>): number {
  if (RESULT_KEYS.has(key)) {
    const result = row.result;
    if (result && typeof result === "object") {
      const r = result as Record<string, unknown>;
      if (r.totalCO2e_kg != null) return Number(r.totalCO2e_kg) || 0;
      const fallback = Object.keys(r).find((k) => /co2e/i.test(k) && /kg/i.test(k));
      if (fallback) return Number(r[fallback]) || 0;
    }
  }
  return Number(row.emissions) || 0;
}

function rowLabel(key: string, row: Record<string, unknown>, index: number): string {
  const candidates = [
    row.fuel_type,
    row.vehicle_type,
    row.refrigerant_type,
    row.equipment_type,
    row.description,
    row.source,
    row.activity,
  ];
  for (const c of candidates) {
    if (c != null && String(c).trim()) return String(c).trim();
  }
  return `Entry ${index + 1}`;
}

function preserveOpenState(
  next: CategoryBlock[],
  prev: CategoryBlock[]
): CategoryBlock[] {
  const openByKey = new Map(prev.map((b) => [b.key, b.open]));
  return next.map((b) => ({
    ...b,
    open: openByKey.has(b.key) ? Boolean(openByKey.get(b.key)) : b.open,
  }));
}

/**
 * Lists saved Scope 1 rows for this activity group and allows deleting them.
 * Historical data was never removed from the DB — only the old tabs were merged.
 */
export function LegacySavedInventory({ groupId, editableNote, readOnly = false, onChanged }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [group, setGroup] = useState<GroupedScope1Total | null>(null);
  const [blocks, setBlocks] = useState<CategoryBlock[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const reload = useCallback(
    async (opts?: { quiet?: boolean }) => {
      if (!user?.id) {
        setInitialLoading(false);
        setGroup(null);
        setBlocks([]);
        return;
      }
      // Only show the full skeleton on first load — never flash away the list on delete.
      if (!opts?.quiet) setInitialLoading(true);
      try {
        const data = await loadEpaIpccResults(user.id);
        const hit = data.scope1ByActivity.find((g) => g.groupId === groupId) || null;
        setGroup(hit);

        const parts = (hit?.legacyParts || []).filter((p) => (p.value || 0) > 0);
        const loaded: CategoryBlock[] = [];
        for (const part of parts) {
          const table = getEpaIpccDetailTableName(part.key);
          if (!table) continue;
          const rows = await loadLegacyCategoryDetailRows(part.key, user.id, {
            variant: "epa_ipcc",
          });
          const mapped = rows
            .map((row, index) => {
              const id = String(row.id ?? row.legacy_id ?? "");
              if (!id) return null;
              return {
                id,
                label: rowLabel(part.key, row, index),
                kg: rowKg(part.key, row),
                raw: row,
              };
            })
            .filter(Boolean) as EntryRow[];

          if (mapped.length === 0 && part.value <= 0) continue;

          loaded.push({
            key: part.key,
            label: part.label,
            totalKg: part.value,
            table,
            rows: mapped,
            open: mapped.length > 0 && mapped.length <= 12,
          });
        }
        setBlocks((prev) => preserveOpenState(loaded, prev));
      } catch {
        if (!opts?.quiet) {
          setGroup(null);
          setBlocks([]);
        }
      } finally {
        setInitialLoading(false);
      }
    },
    [user?.id, groupId]
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const handleDelete = async (block: CategoryBlock, entry: EntryRow) => {
    setDeletingId(entry.id);
    setConfirmId(null);

    // Optimistic update — keep the panel visible; only remove this row.
    setBlocks((prev) =>
      prev
        .map((b) => {
          if (b.key !== block.key) return b;
          const rows = b.rows.filter((r) => r.id !== entry.id);
          const totalKg = Math.max(0, b.totalKg - entry.kg);
          return { ...b, rows, totalKg };
        })
        .filter((b) => b.rows.length > 0 || b.totalKg > 0)
    );
    setGroup((prev) =>
      prev
        ? {
            ...prev,
            valueKg: Math.max(0, prev.valueKg - entry.kg),
            legacyParts: prev.legacyParts.map((p) =>
              p.key === block.key
                ? { ...p, value: Math.max(0, (p.value || 0) - entry.kg) }
                : p
            ),
          }
        : prev
    );

    try {
      await deleteLegacyTableEntry(block.table, entry.id);
      toast({
        title: "Entry deleted",
        description: `${entry.label} removed from ${block.label}.`,
      });
      // Quiet sync — no skeleton flash.
      await reload({ quiet: true });
      onChanged?.();
    } catch (e: unknown) {
      toast({
        title: "Delete failed",
        description: e instanceof Error ? e.message : "Could not delete this entry",
        variant: "destructive",
      });
      // Restore accurate list after failed delete.
      await reload({ quiet: true });
    } finally {
      setDeletingId(null);
    }
  };

  if (initialLoading) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/40 px-4 py-3 text-xs text-gray-400">
        Checking saved entries…
      </div>
    );
  }

  if (!group || blocks.length === 0) return null;

  const tableRows = blocks.flatMap((block) =>
    block.rows.map((entry) => {
      const confirming = confirmId === `${block.key}:${entry.id}`;
      const busy = deletingId === entry.id;
      const quantity = entry.raw.quantity ?? entry.raw.fuel_quantity ?? entry.raw.distance;
      const unit = entry.raw.unit ?? entry.raw.fuel_unit ?? entry.raw.distance_unit;
      const period = entry.raw.period ?? entry.raw.reporting_period ?? entry.raw.year;
      return {
        id: `${block.key}:${entry.id}`,
        reportingPeriod: period != null && String(period).trim() ? String(period) : "—",
        source: `${block.label}: ${entry.label}`,
        quantity: quantity != null && String(quantity).trim() ? String(quantity) : "—",
        unit: unit != null && String(unit).trim() ? String(unit) : "—",
        emissionsTco2e: formatKgAsTonnesDisplay(entry.kg),
        actions: readOnly ? (
          <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Legacy</span>
        ) : confirming ? (
          <div className="flex items-center gap-1">
            <RecordedRowAction
              label={busy ? "Deleting" : "Confirm"}
              destructive
              disabled={busy}
              onClick={() => void handleDelete(block, entry)}
            />
            <RecordedRowAction label="Cancel" disabled={busy} onClick={() => setConfirmId(null)} />
          </div>
        ) : (
          <RecordedRowAction
            label="Delete"
            destructive
            disabled={busy || deletingId != null}
            onClick={() => setConfirmId(`${block.key}:${entry.id}`)}
          />
        ),
      };
    })
  );

  return (
    <div className="space-y-2">
      <RecordedEmissionsTable rows={tableRows} />
      {group.provenanceNotes.length > 0 && (
        <p className="text-[11px] text-amber-900/80">{group.provenanceNotes.join(" ")}</p>
      )}
      {editableNote && <p className="text-[11px] text-gray-500">{editableNote}</p>}
    </div>
  );
}
