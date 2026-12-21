import { useEffect, useRef, useState } from "react";
import { financingRegisterFeatureEnabled } from "@/features/financing-register/access";
import type { FinancingOption } from "@/features/financing-register/types";
import { isStaleDraft, updateFinancingPosition } from "./api";
import { FinancingPositionPicker } from "./FinancingPositionPicker";
import { LoanBalanceEntryModal } from "./LoanBalanceEntryModal";
import { autoSelectedPosition, explicitlySelectedPosition, FINANCING_CONTEXT_STATUS, financingPositionQuery, isPositionAmountBasis, positionAmount, positionAmountLabel } from "./financingPositions";
import { AMOUNT_BASIS_LABELS } from "./rules";
import type { AssessmentDetail } from "./types";
import { buttonClass, quietButtonClass } from "./ui";
import { useCanWriteRegister, useFinancingPositions } from "./useFinancingPositions";

export function SavedFinancingPosition({ assessment, option, canEdit, onUpdated, onRefresh, onContinue }: {
  assessment: AssessmentDetail; option: FinancingOption | null; canEdit: boolean;
  onUpdated: (assessment: AssessmentDetail) => void; onRefresh: () => Promise<unknown>; onContinue: () => void;
}) {
  const { counterparty_id, financing_instance_id, reporting_year, period_start, period_end, currency, amount_basis } = assessment;
  const context = assessment.financing_context;
  const facilityId = context?.facility_id || option?.facility_id;
  const snapshotId = context?.snapshot_id;
  const differentCurrency = !!option?.currency && option.currency !== currency;
  const canWriteRegister = useCanWriteRegister();
  const canManage = canEdit && !!context && financingRegisterFeatureEnabled();
  const query = canManage && facilityId && !differentCurrency ? financingPositionQuery({ counterparty_id, financing_instance_id, reporting_year, period_start: period_start.slice(0, 10), period_end: period_end.slice(0, 10), currency, amount_basis }) : null;
  const positions = useFinancingPositions(query);
  const linkedPosition = positions.items.find(row => row.id === snapshotId);
  const lookup = { ...positions, items: positions.items.filter(row => row.id !== snapshotId) };
  const [selectedId, setSelectedId] = useState("");
  const [entryOpen, setEntryOpen] = useState(false);
  const selectedPosition = explicitlySelectedPosition(lookup.items, selectedId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    if (selectedId || lookup.status !== "ready") return;
    const only = autoSelectedPosition(lookup.items);
    if (only) setSelectedId(only.id);
  }, [lookup.items, lookup.status, selectedId]);

  async function confirmAndContinue() {
    if (selectedPosition) {
      if (pending.current) return;
      pending.current = true; setBusy(true); setError("");
      try {
        const updated = await updateFinancingPosition(assessment.id, { expected_lock_version: assessment.lock_version, financing_snapshot_id: selectedPosition.id });
        onUpdated(updated);
      } catch (exc) {
        setError(exc instanceof Error ? exc.message : "The financing amount could not be confirmed.");
        if (isStaleDraft(exc)) await onRefresh().catch(() => undefined);
        pending.current = false; setBusy(false); return;
      }
      pending.current = false; setBusy(false);
    }
    onContinue();
  }

  return <section className="mt-5 space-y-3 border-t border-[#EEF2F1] pt-4">
    <h3 className="text-[16px] font-bold text-[#10221C]">Loan balance</h3>
    {context ? <div className={`space-y-1 rounded-lg border px-3 py-2 text-sm ${context.status === "superseded" ? "border-[#F3E6C4] bg-[#FBF8F1] text-[#6B5420]" : "border-[#E6EBE8] text-[#31433E]"}`}>
      <p className="font-semibold">{FINANCING_CONTEXT_STATUS[context.status]}</p>
      {snapshotId ? <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        <div><dt className="inline">Balance as-of date: </dt><dd className="inline">{context.as_of_date || linkedPosition?.as_of_date || "Financing amount missing"}</dd></div>
        <div title="The total amount committed by the lender under this facility."><dt className="inline">Committed amount: </dt><dd className="inline font-mono">{positionAmountLabel(linkedPosition?.committed_amount ?? null)} · {context.currency}</dd></div>
        <div title="The amount released to the borrower."><dt className="inline">Disbursed amount: </dt><dd className="inline font-mono">{positionAmountLabel(linkedPosition?.disbursed_amount ?? null)} · {context.currency}</dd></div>
        <div title="The unpaid amount remaining as of the balance date."><dt className="inline">Outstanding amount: </dt><dd className="inline font-mono">{positionAmountLabel(linkedPosition?.outstanding_amount ?? null)} · {context.currency}</dd></div>
        <div><dt className="inline">Selected assessment amount ({AMOUNT_BASIS_LABELS[context.amount_basis] || context.amount_basis}): </dt><dd className="inline font-mono">{positionAmountLabel(context.amount)} · {context.currency}</dd></div>
      </dl> : null}
      {!context.is_complete ? <p>Financing amount missing. It remains blank until recorded.</p> : null}
    </div> : <p className="text-sm text-slate-600">Loan balance information is unavailable.</p>}
    {canManage && facilityId && differentCurrency ? <p className="text-sm text-slate-600">Facility currency is {option?.currency}; loan balances must use {currency}.</p> : null}
    {query ? <FinancingPositionPicker query={query} lookup={lookup} selectedId={selectedPosition?.id || ""} onSelect={setSelectedId} hasLinkedPosition={!!snapshotId} busy={busy} /> : null}
    {query && !lookup.items.length && lookup.status === "ready" ? <p className="text-sm text-[#6B5420]">Financing amount missing. Enter financing amounts or continue without an amount.</p> : null}
    <div className="flex flex-wrap gap-2">
      {canWriteRegister && facilityId && query ? <button className={quietButtonClass} type="button" onClick={() => setEntryOpen(true)}>Enter financing amounts</button> : null}
      <button className={buttonClass} type="button" disabled={busy} onClick={() => { void confirmAndContinue(); }}>{selectedPosition && selectedAmount !== null ? "Confirm financing amount and continue" : "Continue without amount"}</button>
    </div>
    {query && facilityId && canWriteRegister ? <LoanBalanceEntryModal open={entryOpen} onOpenChange={setEntryOpen} facilityId={facilityId} query={query} onSaved={() => { positions.refresh(); void onRefresh(); }} /> : null}
    {error ? <p className="text-sm text-[#7A3030]" role="alert">{error}</p> : null}
  </section>;
}
