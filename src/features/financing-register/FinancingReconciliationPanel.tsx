import { useEffect, useState } from "react";
import { confirmExposureReconciliation, getExposureReconciliation, type ExposureReconciliation } from "@/api/exposureReconciliation";
import { USE_JWT_AUTH } from "@/api/config";
import { formatCompactMoney, formatMoney } from "./decimal";
import { FieldHint } from "./FieldHint";
import { cardClass, labelClass, quietButtonClass } from "./ui";

const DETAIL_HELP =
  "Registered outstanding financing is counted once from the effective financing position. Previously recorded exposures stay separate until a relationship is confirmed. Outstanding financing is not used as exposure at default in Climate Risk Analysis.";

function displayAmount(value: string | null | undefined): string {
  if (value == null || value === "") return "Not recorded";
  return formatCompactMoney(value, "PKR");
}

function exactAmount(value: string | null | undefined): string | undefined {
  if (value == null || value === "") return undefined;
  return formatMoney(value, "PKR");
}

export function FinancingReconciliationPanel({
  reportingYear,
  canConfirm,
}: {
  reportingYear: number;
  canConfirm: boolean;
}) {
  const [reconciliation, setReconciliation] = useState<ExposureReconciliation | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!USE_JWT_AUTH) return;
    let cancelled = false;
    getExposureReconciliation(reportingYear, "PKR")
      .then((payload) => {
        if (cancelled) return;
        setReconciliation(payload);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setReconciliation(null);
        setError(loadError instanceof Error ? loadError.message : "Financing reconciliation could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [reportingYear]);

  if (!USE_JWT_AUTH) return null;

  function confirm(exposureId: string, facilityId: string) {
    setBusyId(`${exposureId}:${facilityId}`);
    setError("");
    void confirmExposureReconciliation({
      exposure_id: exposureId,
      financing_facility_id: facilityId,
    })
      .then(() => getExposureReconciliation(reportingYear, "PKR"))
      .then(setReconciliation)
      .catch((confirmError: unknown) => {
        setError(confirmError instanceof Error ? confirmError.message : "The relationship could not be confirmed.");
      })
      .finally(() => setBusyId(null));
  }

  return (
    <section className={`${cardClass} p-4`} aria-label="Financing reconciliation details">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-[#10221C]">Financing reconciliation</h2>
          <p className="mt-1 text-[13px] text-[#64748B]">Reporting year {reportingYear} · PKR</p>
        </div>
        <FieldHint label="Financing reconciliation" text={DETAIL_HELP} />
      </div>
      {error ? <p className="mt-3 text-[13px] text-[#7A3030]" role="alert">{error}</p> : null}
      {reconciliation ? (
        <>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Figure label="Registered outstanding financing" value={displayAmount(reconciliation.totals.registered_outstanding_financing)} exact={exactAmount(reconciliation.totals.registered_outstanding_financing)} />
            <Figure label="Previously recorded exposure" value={displayAmount(reconciliation.totals.legacy_financing_exposure)} exact={exactAmount(reconciliation.totals.legacy_financing_exposure)} />
            <Figure label="Portfolio financing total" value={displayAmount(reconciliation.totals.reconciled_portfolio_exposure)} exact={exactAmount(reconciliation.totals.reconciled_portfolio_exposure)} />
            <Figure label="Pending confirmation" value={displayAmount(reconciliation.totals.exposure_pending_reconciliation)} exact={exactAmount(reconciliation.totals.exposure_pending_reconciliation)} />
          </div>
          {reconciliation.status === "unreconciled" ? (
            <p className="mt-3 text-[13px] text-[#6B5420]">
              Registered financing and unmatched previously recorded exposure are shown separately until each relationship is confirmed.
            </p>
          ) : null}
          {canConfirm && reconciliation.unmatched_legacy_exposures.length > 0 && reconciliation.registered_facilities.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {reconciliation.unmatched_legacy_exposures.map((exposure) => {
                const facilities = reconciliation.registered_facilities.filter(
                  (facility) => facility.counterparty_id === exposure.counterparty_id,
                );
                return (
                  <li key={exposure.exposure_id} className="flex flex-wrap items-center gap-2 text-[13px] text-[#334155]">
                    <span>
                      <span title={exactAmount(exposure.amount_pkr)}>
                        {exposure.counterparty_name || "Counterparty"} previously recorded exposure {displayAmount(exposure.amount_pkr)}
                      </span>
                    </span>
                    {facilities.map((facility) => (
                      <button
                        key={facility.facility_id}
                        type="button"
                        className={quietButtonClass}
                        disabled={busyId === `${exposure.exposure_id}:${facility.facility_id}`}
                        onClick={() => confirm(exposure.exposure_id, facility.facility_id)}
                      >
                        Confirm {facility.facility_reference}
                      </button>
                    ))}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </>
      ) : error ? null : (
        <p className="mt-3 text-[13px] text-[#64748B]">Loading financing reconciliation…</p>
      )}
    </section>
  );
}

function Figure({ label, value, exact }: { label: string; value: string; exact?: string }) {
  return (
    <div>
      <p className={labelClass}>{label}</p>
      <p className="mt-1 text-[16px] font-semibold tabular-nums text-[#10221C]" title={exact}>{value}</p>
    </div>
  );
}
