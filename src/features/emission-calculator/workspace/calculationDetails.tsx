import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CalculationDetailRow = {
  label: string;
  value: string;
};

export type CalculationDetails = {
  status: "awaiting" | "ready";
  rows: CalculationDetailRow[];
  methodology: string | null;
};

const AWAITING: CalculationDetails = {
  status: "awaiting",
  rows: [],
  methodology: null,
};

type CalculationDetailsContextValue = {
  details: CalculationDetails;
  publish: (details: CalculationDetails | null) => void;
};

const CalculationDetailsContext = createContext<CalculationDetailsContextValue | null>(null);

export function CalculationDetailsProvider({
  categoryKey,
  children,
}: {
  categoryKey: string;
  children: ReactNode;
}) {
  const [details, setDetails] = useState<CalculationDetails>(AWAITING);
  const publish = useCallback((next: CalculationDetails | null) => {
    setDetails(next ?? AWAITING);
  }, []);

  useEffect(() => {
    setDetails(AWAITING);
  }, [categoryKey]);

  const value = useMemo(() => ({ details, publish }), [details, publish]);

  return (
    <CalculationDetailsContext.Provider value={value}>
      {children}
    </CalculationDetailsContext.Provider>
  );
}

/** Publishes the current calculation. A null payload restores the awaiting state. */
export function usePublishCalculationDetails(details: CalculationDetails | null): void {
  const context = useContext(CalculationDetailsContext);
  const publish = context?.publish;
  const serialized = details ? JSON.stringify(details) : "";

  useEffect(() => {
    if (!publish) return;
    publish(details);
    return () => publish(null);
    // serialized keeps the effect stable when callers rebuild the same payload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, serialized]);
}

export function awaitingCalculation(): CalculationDetails {
  return AWAITING;
}

export function readyCalculation(
  rows: Array<CalculationDetailRow | null | undefined>,
  methodology?: string | null
): CalculationDetails {
  return {
    status: "ready",
    rows: rows.filter((row): row is CalculationDetailRow => Boolean(row && row.value)),
    methodology: methodology?.trim() ? methodology : null,
  };
}

export function CalculationDetailsPanel() {
  const context = useContext(CalculationDetailsContext);
  const details = context?.details ?? AWAITING;
  const [methodologyOpen, setMethodologyOpen] = useState(false);

  return (
    <aside className="ghg-scrollbar min-w-0 rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-3 py-2.5">
        <h3 className="text-sm font-semibold text-slate-900">Calculation Details</h3>
      </div>
      <div className="px-3 py-3">
        {details.status === "awaiting" || details.rows.length === 0 ? (
          <p className="text-sm leading-relaxed text-slate-500">
            Awaiting calculation. Factor, source, and result appear after this activity is calculated.
          </p>
        ) : (
          <dl className="space-y-2.5">
            {details.rows.map((row) => (
              <div key={row.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 text-sm">
                <dt className="text-slate-500">{row.label}</dt>
                <dd className="min-w-0 break-words font-medium text-slate-800">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {details.methodology ? (
          <div className="mt-3 border-t border-slate-100 pt-2">
            <button
              type="button"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
              aria-expanded={methodologyOpen}
              onClick={() => setMethodologyOpen((open) => !open)}
            >
              {methodologyOpen ? "Hide methodology" : "Methodology"}
            </button>
            {methodologyOpen ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{details.methodology}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
