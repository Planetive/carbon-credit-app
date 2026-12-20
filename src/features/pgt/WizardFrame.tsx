import { ReactNode } from "react";
import { BookOpen, Calendar, ChevronRight, Info, Landmark, Layers, User } from "lucide-react";
import { PgtLayout } from "./PgtLayout";
import { buttonClass, cardClass, iconClass, quietButtonClass } from "./ui";

export const WIZARD_STEPS = ["Financing", "Activities", "TSC", "DNSH", "MSS", "Review and Approval"] as const;

export type WizardSummary = {
  counterparty: string;
  financing: string;
  activities: number;
  period: string;
  methodology: string;
  workflow: string;
};

const NEXT_STEPS = ["Add economic activities", "Answer Technical Screening Criteria", "Record DNSH and MSS evidence"];

export function WizardFrame({
  step,
  onStep,
  summary,
  maxStep = WIZARD_STEPS.length,
  children,
}: {
  step: number;
  onStep: (step: number) => void;
  summary: WizardSummary;
  maxStep?: number;
  children: ReactNode;
}) {
  const guidance = step <= 2 ? 0 : step === 3 ? 1 : 2;
  return (
    <PgtLayout>
      <ol className="flex items-start" aria-label="Assessment steps">
        {WIZARD_STEPS.map((label, index) => {
          const current = step === index + 1;
          const done = step > index + 1;
          return (
            <li key={label} className="relative flex min-w-0 flex-1 flex-col items-center">
              {index > 0 ? <span className={`absolute right-1/2 top-4 h-0.5 w-1/2 ${step >= index ? "bg-[#1D9E75]" : "bg-[#E3E8EA]"}`} /> : null}
              {index < WIZARD_STEPS.length - 1 ? <span className={`absolute left-1/2 top-4 h-0.5 w-1/2 ${step >= index + 1 ? "bg-[#1D9E75]" : "bg-[#E3E8EA]"}`} /> : null}
              <button
                type="button"
                className="relative z-10 flex flex-col items-center gap-2"
                aria-current={current ? "step" : undefined}
                disabled={index + 1 > maxStep}
                onClick={() => onStep(index + 1)}
              >
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[14px] font-bold ${current || done ? "bg-[#1D9E75] text-white" : "bg-[#E7EEF0] text-[#64748B]"}`}>
                  {index + 1}
                </span>
                <span className={`text-center text-[14px] ${current ? "font-bold text-[#10221C]" : done ? "font-semibold text-[#10221C]" : "font-medium text-[#64748B]"}`}>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <div className="min-w-0">{children}</div>
        <aside className="space-y-4 xl:sticky xl:top-4">
          <section className={`${cardClass} p-5`}>
            <h2 className="text-[16px] font-bold text-[#10221C]">Assessment summary</h2>
            <dl className="mt-4 space-y-3.5">
              <SummaryRow icon={<User className={iconClass} strokeWidth={1.75} />} label="Counterparty" value={summary.counterparty} />
              <SummaryRow icon={<Landmark className={iconClass} strokeWidth={1.75} />} label="Financing instance" value={summary.financing} />
              <SummaryRow icon={<Layers className={iconClass} strokeWidth={1.75} />} label="Economic activities" value={String(summary.activities)} />
              <SummaryRow icon={<Calendar className={iconClass} strokeWidth={1.75} />} label="Reporting period" value={summary.period} />
              <SummaryRow icon={<BookOpen className={iconClass} strokeWidth={1.75} />} label="Methodology" value={summary.methodology} />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[14px] font-medium text-[#5C6B66]">Workflow</dt>
                <dd className="rounded-full bg-[#FBF6EA] px-2.5 py-0.5 text-[13px] font-semibold text-[#8A6A2F]">{summary.workflow}</dd>
              </div>
            </dl>
          </section>
          <section className="rounded-xl border border-[#E3EFE8] bg-[#F7FCFA] p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#10221C]">
              <Info className={iconClass} strokeWidth={1.75} aria-hidden />
              Methodology limits
            </h2>
            <p className="mt-2 text-[14px] leading-6 text-[#334155]">
              Official reportable classification remains disabled. When the local-pilot flag is on, Evidence &amp; Review can propose internal results labelled Local Pilot — Not Reportable.
            </p>
            {summary.financing === "Not selected" ? (
              <p className="mt-3 flex items-center gap-2 text-[14px] font-medium text-[#334155]">
                <Landmark className={iconClass} strokeWidth={1.75} aria-hidden />
                Trusted financing instance required.
              </p>
            ) : null}
          </section>
          <section className={`${cardClass} p-5`}>
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#10221C]">
              <ChevronRight className={iconClass} strokeWidth={1.75} aria-hidden />
              What happens next
            </h2>
            <ol className="mt-4 space-y-3">
              {NEXT_STEPS.map((item, index) => (
                <li key={item} className="flex items-center gap-2.5 text-[14px] font-medium text-[#334155]">
                  <span className={`h-4 w-4 rounded-full border-2 ${index === guidance ? "border-[#1D9E75] bg-[#1D9E75]" : "border-[#D5E4DE] bg-white"}`} />
                  {item}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </PgtLayout>
  );
}

export function WizardActions({
  onBack,
  backLabel = "Back",
  backDisabled = false,
  saveLabel = "Save draft",
  saveDisabled = false,
  saveType = "button",
  saveForm,
  showSave = true,
  onSave,
  onContinue,
  continueType = "button",
  continueDisabled = false,
  showContinue = true,
}: {
  onBack: () => void;
  backLabel?: string;
  backDisabled?: boolean;
  saveLabel?: string;
  saveDisabled?: boolean;
  saveType?: "button" | "submit";
  saveForm?: string;
  showSave?: boolean;
  onSave?: () => void;
  onContinue?: () => void;
  continueType?: "button" | "submit";
  continueDisabled?: boolean;
  showContinue?: boolean;
}) {
  return (
    <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#EEF2F1] pt-4">
      <button className="px-2 text-[14px] font-semibold text-[#64748B] disabled:text-[#CBD5E1]" type="button" disabled={backDisabled} onClick={onBack}>
        {backLabel}
      </button>
      {showSave ? (
        <button className={quietButtonClass} type={saveType} form={saveForm} disabled={saveDisabled} onClick={onSave}>
          {saveLabel}
        </button>
      ) : null}
      {showContinue ? (
        <button className={buttonClass} type={continueType} disabled={continueDisabled} onClick={onContinue}>
          Continue
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

function SummaryRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="flex items-center gap-2 text-[14px] font-medium text-[#5C6B66]">
        <span className="text-[#1D9E75]">{icon}</span>
        {label}
      </dt>
      <dd className={`max-w-[58%] truncate text-right text-[14px] ${value === "Not selected" || value === "Loading" ? "font-medium italic text-[#94A3B8]" : "font-semibold text-[#10221C]"}`} title={value}>{value}</dd>
    </div>
  );
}
