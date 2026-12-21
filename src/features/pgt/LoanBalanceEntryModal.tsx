import { FormEvent, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { createSnapshot, moneyOrNull } from "@/features/financing-register/api";
import { FieldLabel } from "@/features/financing-register/FieldHint";
import type { FinancingPositionQuery } from "./types";
import { amountInputClass, buttonClass, controlClass, quietButtonClass } from "@/features/financing-register/ui";

export function LoanBalanceEntryModal({ open, onOpenChange, facilityId, query, onSaved }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  facilityId: string;
  query: FinancingPositionQuery;
  onSaved: () => void;
}) {
  const [asOfDate, setAsOfDate] = useState(query.period_end);
  const [committed, setCommitted] = useState("");
  const [disbursed, setDisbursed] = useState("");
  const [outstanding, setOutstanding] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      await createSnapshot(facilityId, {
        reporting_year: query.reporting_year, period_start: query.period_start, period_end: query.period_end,
        as_of_date: asOfDate, currency: query.currency,
        committed_amount: moneyOrNull(committed), disbursed_amount: moneyOrNull(disbursed),
        outstanding_amount: moneyOrNull(outstanding), taxonomy_assessment_amount: null,
      });
      onOpenChange(false); onSaved();
    } catch (exc) { setError(exc instanceof Error ? exc.message : "Financing amounts could not be saved."); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-xl" aria-describedby={undefined}>
    <DialogTitle>Enter financing amounts</DialogTitle>
    <form className="mt-4 space-y-4" onSubmit={submit}>
      <p className="text-sm text-[#64748B]">{query.reporting_year} · {query.period_start} to {query.period_end} · {query.currency}</p>
      <div><FieldLabel label="Balance as-of date" htmlFor="pgt-balance-asof" /><input id="pgt-balance-asof" className={controlClass} type="date" min={query.period_start} max={query.period_end} value={asOfDate} onChange={e => setAsOfDate(e.target.value)} required /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><FieldLabel label="Committed amount" htmlFor="pgt-committed" /><input id="pgt-committed" className={amountInputClass} inputMode="decimal" placeholder="Leave blank if unknown" value={committed} onChange={e => setCommitted(e.target.value)} /></div>
        <div><FieldLabel label="Disbursed amount" htmlFor="pgt-disbursed" /><input id="pgt-disbursed" className={amountInputClass} inputMode="decimal" placeholder="Leave blank if unknown" value={disbursed} onChange={e => setDisbursed(e.target.value)} /></div>
        <div className="sm:col-span-2"><FieldLabel label="Outstanding amount" htmlFor="pgt-outstanding" /><input id="pgt-outstanding" className={amountInputClass} inputMode="decimal" placeholder="Leave blank if unknown" value={outstanding} onChange={e => setOutstanding(e.target.value)} /></div>
      </div>
      {error ? <p role="alert" className="text-sm text-[#7A3030]">{error}</p> : null}
      <div className="flex justify-end gap-2"><button type="button" className={quietButtonClass} disabled={saving} onClick={() => onOpenChange(false)}>Cancel</button><button className={buttonClass} disabled={saving}>{saving ? "Saving…" : "Save amounts"}</button></div>
    </form>
  </DialogContent></Dialog>;
}
