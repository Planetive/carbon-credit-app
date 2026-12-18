import { useRef, useState } from "react";
import { financingRegisterFeatureEnabled } from "@/features/financing-register/access";
import type { FinancingOption } from "@/features/financing-register/types";
import { isStaleDraft, updateFinancingPosition } from "./api";
import { FinancingPositionPicker } from "./FinancingPositionPicker";
import {
  explicitlySelectedPosition,
  FINANCING_CONTEXT_STATUS,
  financingPositionQuery,
  isPositionAmountBasis,
  positionAmountLabel,
} from "./financingPositions";
import { AMOUNT_BASIS_LABELS } from "./rules";
import type { AssessmentDetail } from "./types";
import { buttonClass, quietButtonClass } from "./ui";
import { useCanWriteRegister, useFinancingPositions } from "./useFinancingPositions";

export function SavedFinancingPosition({
  assessment, option, canEdit, onUpdated, onRefresh,
}: {
  assessment: AssessmentDetail;
  option: FinancingOption | null;
  canEdit: boolean;
  onUpdated: (assessment: AssessmentDetail) => void;
  onRefresh: () => Promise<unknown>;
}) {
  const { counterparty_id, financing_instance_id, reporting_year, period_start, period_end, currency, amount_basis } = assessment;
  const context = assessment.financing_context;
  const facilityId = context?.facility_id || option?.facility_id;
  const snapshotId = context?.snapshot_id;
  const differentCurrency = !!option?.currency && option.currency !== currency;
  const canWriteRegister = useCanWriteRegister();
  const canManage = canEdit && !!context && financingRegisterFeatureEnabled();
  const query = canManage && facilityId && !differentCurrency ? financingPositionQuery({
    counterparty_id,
    financing_instance_id,
    reporting_year,
    period_start: period_start.slice(0, 10),
    period_end: period_end.slice(0, 10),
    currency,
    amount_basis,
  }) : null;
  const positions = useFinancingPositions(query);
  const lookup = { ...positions, items: positions.items.filter((row) => row.id !== snapshotId) };
  const [selectedId, setSelectedId] = useState("");
  const selectedPosition = explicitlySelectedPosition(lookup.items, selectedId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function refresh() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setSelectedId("");
    try {
      await onRefresh();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "The linked position could not be refreshed.");
    } finally {
      positions.refresh();
      pending.current = false;
      setBusy(false);
    }
  }

  async function save(next: string | null) {
    if (!canManage || pending.current || (next ? next !== selectedPosition?.id : !snapshotId)) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const updated = await updateFinancingPosition(assessment.id, {
        expected_lock_version: assessment.lock_version,
        financing_snapshot_id: next,
      });
      setSelectedId("");
      onUpdated(updated);
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "The financing position could not be updated.");
      if (isStaleDraft(exc)) {
        setSelectedId("");
        await onRefresh().catch(() => undefined);
        positions.refresh();
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 space-y-3 border-t border-[#EEF2F1] pt-4">
      <h3 className="text-[16px] font-bold text-[#10221C]">Financing position</h3>
      {context ? (
        <div className={`space-y-1 rounded-lg border px-3 py-2 text-sm ${context.status === "superseded" ? "border-[#F3E6C4] bg-[#FBF8F1] text-[#6B5420]" : "border-[#E6EBE8] text-[#31433E]"}`}>
          <p className="font-semibold">{FINANCING_CONTEXT_STATUS[context.status]}</p>
          {context.status === "superseded" ? <p>The historical position is still linked. {canManage ? "Select and save a replacement explicitly, or clear the link." : "A replacement has not been linked."}</p> : null}
          {snapshotId ? (
            <dl className="space-y-1">
              <div><dt className="inline">As of: </dt><dd className="inline">{context.as_of_date || "Not recorded"}</dd></div>
              <div className="break-words">
                <dt className="inline">Assessment amount ({AMOUNT_BASIS_LABELS[context.amount_basis] || context.amount_basis}): </dt>
                <dd className="inline font-mono">{positionAmountLabel(context.amount)} · {context.currency}</dd>
              </div>
            </dl>
          ) : null}
          {!context.is_complete ? <p>Financing information is incomplete.</p> : null}
        </div>
      ) : <p className="text-sm text-slate-600">Financing position information is unavailable.</p>}
      {option?.source === "pcaf" && !facilityId && isPositionAmountBasis(amount_basis) ? (
        <p className="text-sm text-slate-600">This trusted legacy PCAF financing has no registered position to link.</p>
      ) : null}
      {canManage && facilityId && differentCurrency && isPositionAmountBasis(amount_basis) ? (
        <p className="text-sm text-slate-600">The facility currency is {option?.currency}; a position cannot be linked in {currency}.</p>
      ) : null}
      {query ? (
        <FinancingPositionPicker
          query={query}
          lookup={lookup}
          selectedId={selectedPosition?.id || ""}
          onSelect={setSelectedId}
          onRefresh={() => { void refresh(); }}
          addFacilityId={canWriteRegister ? facilityId || undefined : undefined}
          hasLinkedPosition={!!snapshotId}
          busy={busy}
        />
      ) : null}
      {query || (canManage && snapshotId) ? (
        <div className="flex flex-wrap gap-2">
          {query && lookup.items.length ? (
            <button type="button" className={buttonClass} disabled={busy || !selectedPosition} onClick={() => { if (selectedPosition) void save(selectedPosition.id); }}>
              {snapshotId ? "Replace linked position" : "Link selected position"}
            </button>
          ) : null}
          {snapshotId ? (
            <button type="button" className={quietButtonClass} disabled={busy} onClick={() => { void save(null); }}>Clear linked position</button>
          ) : null}
        </div>
      ) : null}
      {error ? <p className="text-sm text-[#7A3030]" role="alert">{error}</p> : null}
    </section>
  );
}
