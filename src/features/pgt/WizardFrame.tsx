import { ReactNode } from "react";
import { FieldHint } from "@/features/financing-register/FieldHint";
import { ASSESSMENT_STAGES, type AssessmentStage } from "./assessmentStages";
import { PGT_FIELD_HELP } from "./fieldHelp";
import { PgtLayout } from "./PgtLayout";
import { buttonClass, cardClass, quietButtonClass } from "./ui";

export const WIZARD_STEPS = ASSESSMENT_STAGES;

export type WizardSummary = {
  counterparty: string;
  financing: string;
  activities: number;
  period: string;
  methodology: string;
  workflow: string;
  amount?: string;
  reportingYear?: string;
};

export function WizardFrame({
  step,
  onStep,
  summary,
  maxStep = WIZARD_STEPS.length,
  completed,
  children,
}: {
  step: number;
  onStep: (step: number) => void;
  summary: WizardSummary;
  maxStep?: number;
  completed?: readonly boolean[];
  children: ReactNode;
}) {
  return (
    <PgtLayout>
      <ol className="flex items-start" aria-label="Assessment stages">
        {WIZARD_STEPS.map((label, index) => {
          const current = step === index + 1;
          const done = completed ? !!completed[index] && !current : step > index + 1;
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
                  {done && !current ? "✓" : index + 1}
                </span>
                <span className={`text-center text-[13px] ${current ? "font-bold text-[#10221C]" : done ? "font-semibold text-[#10221C]" : "font-medium text-[#64748B]"}`}>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="min-w-0 pb-16">{children}</div>
        <aside className="xl:sticky xl:top-4">
          <section className={`${cardClass} p-5`}>
            <h2 className="text-[16px] font-bold text-[#10221C]">Assessment summary</h2>
            <dl className="mt-4 space-y-3 text-[14px]">
              <SummaryRow label="Borrower" value={summary.counterparty} />
              <SummaryRow label="Financing reference" value={summary.financing} hint={PGT_FIELD_HELP.financingFacility} />
              <SummaryRow label="Outstanding amount" value={summary.amount || "Not recorded"} />
              <SummaryRow label="Reporting year" value={summary.reportingYear || summary.period} />
              <SummaryRow label="Economic activities" value={String(summary.activities)} hint={PGT_FIELD_HELP.economicActivity} />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#5C6B66]">Workflow</dt>
                <dd className="rounded-full bg-[#FBF6EA] px-2.5 py-0.5 text-[13px] font-semibold text-[#8A6A2F]">{summary.workflow}</dd>
              </div>
            </dl>
            <p className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#8A6A2F]">
              Local Pilot — Not Reportable
              <FieldHint label="Local Pilot — Not Reportable" text={PGT_FIELD_HELP.localPilot} />
            </p>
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
  continueLabel = "Continue",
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
  continueLabel?: string;
  continueType?: "button" | "submit";
  continueDisabled?: boolean;
  showContinue?: boolean;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6EBE8] bg-white/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-end gap-2">
        <button className={quietButtonClass} type="button" disabled={backDisabled} onClick={onBack}>
          {backLabel}
        </button>
        {showSave ? (
          <button className={quietButtonClass} type={saveType} form={saveForm} disabled={saveDisabled} onClick={onSave}>
            {saveLabel}
          </button>
        ) : null}
        {showContinue ? (
          <button className={buttonClass} type={continueType} disabled={continueDisabled} onClick={onContinue}>
            {continueLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function SummaryRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="flex items-center gap-1.5 text-[#5C6B66]">
        {label}
        {hint ? <FieldHint label={label} text={hint} /> : null}
      </dt>
      <dd className={`max-w-[58%] truncate text-right ${value === "Not selected" || value === "Loading" || value === "Not recorded" ? "font-medium italic text-[#94A3B8]" : "font-semibold text-[#10221C]"}`} title={value}>{value}</dd>
    </div>
  );
}

export type { AssessmentStage };
