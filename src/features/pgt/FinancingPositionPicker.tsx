import { useId } from "react";
import { positionAmount, positionAmountLabel } from "./financingPositions";
import { AMOUNT_BASIS_LABELS } from "./rules";
import type { FinancingPositionQuery } from "./types";
import type { PositionLookup } from "./useFinancingPositions";

export function FinancingPositionPicker({
  query, lookup, selectedId, onSelect, hasLinkedPosition = false, busy = false,
}: {
  query: FinancingPositionQuery;
  lookup: PositionLookup;
  selectedId: string;
  onSelect: (id: string) => void;
  onRefresh?: () => void;
  addFacilityId?: string;
  hasLinkedPosition?: boolean;
  busy?: boolean;
}) {
  const radioName = useId();
  return (
    <div className="space-y-3">
      <p className="text-[13px] leading-5 text-[#64748B]">Loan balances match the assessment year, period and currency.</p>
      {lookup.status === "loading" ? <p className="text-sm text-slate-600" role="status">Loading loan balances…</p> : null}
      {lookup.status === "error" ? <p className="text-sm text-[#7A3030]" role="alert">Loan balances could not be loaded. Try again in a moment.</p> : null}
      {lookup.status === "ready" && !lookup.items.length ? <p className="text-sm text-slate-600">Financing amount missing.</p> : null}
      {lookup.items.length > 0 ? (
        <fieldset className="space-y-2" disabled={busy}>
          <legend className="mb-1 text-[13px] font-semibold text-[#334155]">{hasLinkedPosition ? "Choose a replacement loan balance" : "Choose a loan balance"}</legend>
          {lookup.items.map((row) => {
            const amount = positionAmount(row, query.amount_basis);
            return (
              <label key={row.id} className="flex items-start gap-2 rounded-lg border border-[#E6EBE8] p-3 text-sm text-[#31433E]">
                <input className="mt-1" type="radio" name={radioName} checked={selectedId === row.id} onChange={() => onSelect(row.id)} />
                <span className="min-w-0 space-y-0.5">
                  <span className="block font-semibold">Balance as of {row.as_of_date} · {row.currency}</span>
                  <span className="block" title="The total amount committed by the lender under this facility.">Committed amount: <span className="font-mono">{positionAmountLabel(row.committed_amount)}</span></span>
                  <span className="block" title="The amount released to the borrower.">Disbursed amount: <span className="font-mono">{positionAmountLabel(row.disbursed_amount ?? null)}</span></span>
                  <span className="block" title="The unpaid amount remaining as of the balance date.">Outstanding amount: <span className="font-mono">{positionAmountLabel(row.outstanding_amount)}</span></span>
                  <span className="block font-medium">Selected assessment amount ({AMOUNT_BASIS_LABELS[query.amount_basis]}): <span className="font-mono">{positionAmountLabel(amount)}</span></span>
                  {amount === null ? <span className="block text-[#7A3030]">Financing amount missing</span> : null}
                </span>
              </label>
            );
          })}
        </fieldset>
      ) : null}
    </div>
  );
}
