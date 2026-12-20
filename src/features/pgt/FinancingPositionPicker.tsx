import { useId } from "react";
import { Link } from "react-router-dom";
import { addPositionHref, positionAmount, positionAmountLabel } from "./financingPositions";
import { AMOUNT_BASIS_LABELS } from "./rules";
import type { FinancingPositionQuery } from "./types";
import { quietButtonClass } from "./ui";
import type { PositionLookup } from "./useFinancingPositions";

export function FinancingPositionPicker({
  query, lookup, selectedId, onSelect, onRefresh, addFacilityId, hasLinkedPosition = false, busy = false,
}: {
  query: FinancingPositionQuery;
  lookup: PositionLookup;
  selectedId: string;
  onSelect: (id: string) => void;
  onRefresh: () => void;
  addFacilityId?: string;
  hasLinkedPosition?: boolean;
  busy?: boolean;
}) {
  const radioName = useId();
  return (
    <div className="space-y-3">
      <p className="text-[13px] leading-5 text-[#64748B]">
        Only effective positions that match the assessment reporting year, both period dates and currency are listed. No position is selected automatically.
      </p>
      {lookup.status === "loading" ? <p className="text-sm text-slate-600" role="status">Loading matching financing positions…</p> : null}
      {lookup.status === "error" ? <p className="text-sm text-[#7A3030]" role="alert">Matching financing positions could not be loaded. Try refreshing the list.</p> : null}
      {lookup.status === "ready" && !lookup.items.length ? (
        <p className="text-sm text-slate-600">{hasLinkedPosition ? "No other matching effective positions." : "No matching effective positions. Record a compatible financing balance in the Facility Register, then refresh this list."}</p>
      ) : null}
      {lookup.items.length > 0 ? (
        <fieldset className="space-y-2" disabled={busy}>
          <legend className="mb-1 text-[13px] font-semibold text-[#334155]">
            {hasLinkedPosition ? "Select a replacement position" : "Select a financing balance (optional)"}
          </legend>
          {lookup.items.map((row) => {
            const amount = positionAmount(row, query.amount_basis);
            return (
              <label key={row.id} className="flex items-start gap-2 rounded-lg border border-[#E6EBE8] p-3 text-sm text-[#31433E]">
                <input className="mt-1" type="radio" name={radioName} checked={selectedId === row.id} onChange={() => onSelect(row.id)} />
                <span className="min-w-0 space-y-0.5">
                  <span className="block font-semibold">Balance as of {row.as_of_date} · {row.currency}</span>
                  <span className="block break-words">Outstanding: <span className="font-mono">{positionAmountLabel(row.outstanding_amount)}</span></span>
                  <span className="block break-words">Committed: <span className="font-mono">{positionAmountLabel(row.committed_amount)}</span></span>
                  <span className="block break-words font-medium">
                    Assessment amount ({AMOUNT_BASIS_LABELS[query.amount_basis]}): <span className="font-mono">{positionAmountLabel(amount)}</span>
                    {amount === null ? " — financing information remains incomplete" : null}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {selectedId ? <button className={quietButtonClass} type="button" disabled={busy} onClick={() => onSelect("")}>Deselect position</button> : null}
        <button className={quietButtonClass} type="button" disabled={busy || lookup.status === "loading"} onClick={onRefresh}>Refresh positions</button>
        {addFacilityId ? (
          <Link className={quietButtonClass} to={addPositionHref(addFacilityId, query)} target="_blank" rel="noopener noreferrer">
            Add position in register (new tab)
          </Link>
        ) : null}
      </div>
      {addFacilityId ? <p className="text-[13px] text-[#64748B]">After recording a position, return to this tab and refresh the list.</p> : null}
    </div>
  );
}
