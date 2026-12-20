import { useEffect, useState } from "react";
import { getCatalogue } from "./api";
import { PgtLayout } from "./PgtLayout";
import type { CatalogueReference, CatalogueSummary } from "./types";
import { cardClass } from "./ui";

const STEPS = [
  {
    title: "Economic Activity Identification",
    body: "The assessment starts from a registered counterparty and a financing facility. The economic activity is then matched to an official catalogue card, or to the transversal adaptation route when the activity is not one of the listed cards.",
  },
  {
    title: "Taxonomy Eligibility",
    body: "Eligibility records whether the financed activity, technology, purpose and scope match the selected card. Eligibility is not an alignment outcome.",
  },
  {
    title: "Technical Screening Criteria",
    body: "Printed Green, Amber and exclusion criteria are recorded as evidence questions. Meeting a criterion on the card does not by itself produce a Green or Amber result.",
  },
  {
    title: "Do No Significant Harm (DNSH)",
    body: "Generic DNSH requirements and any activity-specific DNSH requirements recorded in the package are collected. An unanswered or blocked safeguard leaves the assessment unresolved.",
  },
  {
    title: "Minimum Social Safeguards (MSS)",
    body: "The 20 entity-level minimum social safeguards apply to the counterparty. They are stored separately from the activity card and are not scored as taxonomy alignment.",
  },
  {
    title: "Supporting Evidence",
    body: "Documents and measurements support the answers. Upload or review of a document alone does not satisfy a technical criterion.",
  },
  {
    title: "Assessment Outcome",
    body: "When local-pilot classification is available, a proposal may be Green, Amber, not aligned, not eligible, undetermined, methodology blocked, or unsupported. Official and reportable classification remain disabled.",
  },
  {
    title: "Review and Approval",
    body: "A reviewer who did not prepare the revision may approve or return a local-pilot proposal. Approval remains internal and not reportable.",
  },
];

const OUTCOMES = [
  { name: "Green", body: "A proposed Green outcome requires demonstrated substantial contribution under the printed Green criteria, with DNSH and MSS satisfied. It is local-pilot only." },
  { name: "Amber", body: "A proposed Amber outcome requires demonstrated substantial contribution under the printed Amber or transition criteria, with safeguards satisfied. It is local-pilot only." },
  { name: "Red / exclusion", body: "An exclusion or Red criterion means the activity does not meet the contribution test. Missing Green criteria alone is not treated as a Red result." },
  { name: "Incomplete or unresolved", body: "Missing information, pending evidence, expert review, a restricted pathway, or an open methodology discrepancy leaves the assessment undetermined or methodology blocked." },
];

const RESTRICTED_LABELS: Record<string, string> = {
  green: "Green pathway restricted",
  amber_flaring: "Amber flaring pathway restricted",
  m9_heat_pump_modular_ac: "Heat-pump and modular air-conditioning pathway restricted",
  option_1b_grid_average: "Option 1(b) grid-average pathway restricted",
};

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The methodology reference could not be loaded.";
}

function restrictedText(code: string, pathways: string[]): string {
  const labels = pathways.map((item) => RESTRICTED_LABELS[item] || item.replace(/_/g, " "));
  return `${code}: ${labels.join("; ")}`;
}

export default function AssessmentMethodology() {
  const [catalogue, setCatalogue] = useState<CatalogueSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getCatalogue()
      .then((payload) => {
        if (!cancelled) setCatalogue(payload);
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const reference = catalogue?.reference;

  return (
    <PgtLayout>
      {loading ? <p className="text-[13px] text-[#64748B]">Loading assessment methodology…</p> : null}
      {error ? (
        <div className={`${cardClass} p-4`} role="alert">
          <h2 className="text-[15px] font-semibold text-[#10221C]">The methodology reference could not be loaded</h2>
          <p className="mt-1 text-[13px] text-[#64748B]">{error}</p>
        </div>
      ) : null}
      {catalogue ? (
        <div className="space-y-4">
          <section className={`${cardClass} p-4`}>
            <h2 className="text-[15px] font-bold text-[#10221C]">Assessment process</h2>
            <ol className="mt-3 grid gap-3 md:grid-cols-2">
              {STEPS.map((step, index) => (
                <li key={step.title} className="rounded-lg border border-[#EEF2F1] px-3 py-2.5">
                  <p className="text-[13px] font-bold text-[#10221C]">{index + 1}. {step.title}</p>
                  <p className="mt-1 text-[13px] leading-5 text-[#475569]">{step.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className={`${cardClass} p-4`}>
            <h2 className="text-[15px] font-bold text-[#10221C]">Assessment outcomes</h2>
            <p className="mt-1 text-[13px] leading-5 text-[#64748B]">
              These outcomes follow the implemented local-pilot methodology. A listed catalogue activity is never automatically Green or Amber.
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {OUTCOMES.map((item) => (
                <article key={item.name} className="rounded-lg border border-[#EEF2F1] px-3 py-2.5">
                  <h3 className="text-[13px] font-bold text-[#10221C]">{item.name}</h3>
                  <p className="mt-1 text-[13px] leading-5 text-[#475569]">{item.body}</p>
                </article>
              ))}
            </div>
          </section>

          <details className={`${cardClass} p-4`}>
            <summary className="cursor-pointer text-[15px] font-bold text-[#10221C]">Methodology information</summary>
            {reference ? <ReferencePanel reference={reference} localPilot={catalogue.classification_local_pilot_enabled === true} /> : (
              <p className="mt-3 text-[13px] leading-5 text-[#64748B]">
                Deployed package metadata is not available from the current catalogue response. Methodology version on the catalogue: {catalogue.methodology_version}.
              </p>
            )}
          </details>
        </div>
      ) : null}
    </PgtLayout>
  );
}

function ReferencePanel({ reference, localPilot }: { reference: CatalogueReference; localPilot: boolean }) {
  const restricted = Object.entries(reference.restricted_pathways);
  return (
    <dl className="mt-3 grid gap-3 text-[13px] leading-5 text-[#334155] md:grid-cols-2">
      <Item label="Official source document and edition" value={`${reference.official_source_document} (${reference.official_source_id})`} />
      <Item label="Methodology version" value={reference.methodology_version} />
      <Item label="Evaluation package version" value={reference.evaluation_package_version} />
      <Item label="Decision-rule candidate" value={reference.candidate_version} />
      <Item
        label="Assessment coverage"
        value={`${reference.assessment_coverage_count} activity packages: ${reference.assessment_coverage_codes.join(", ")}`}
      />
      <Item
        label="Local-pilot classification coverage"
        value={`${reference.classifiable_local_pilot.length} activities: ${reference.classifiable_local_pilot.join(", ")}`}
      />
      <Item label="Incomplete methodology" value={reference.retained_incomplete.join(", ") || "None recorded"} />
      <Item
        label="Restricted pathways"
        value={restricted.length ? restricted.map(([code, pathways]) => restrictedText(code, pathways)).join(". ") : "None recorded"}
      />
      <Item
        label="Outstanding methodology discrepancies"
        value={reference.discrepancy_ids.length ? reference.discrepancy_ids.join(", ") : "None recorded on package requirements"}
      />
      <Item
        label="Classification availability"
        value={`Official classification is disabled. Local-pilot classification is ${localPilot || reference.classification_local_pilot_enabled ? "enabled for this environment" : "disabled"}.`}
      />
      <Item
        label="Reporting limitations"
        value="Results are not official and not reportable. Portfolio analytics are internal and must not be disclosed as regulatory alignment ratios."
      />
      <Item
        label="Listed catalogue"
        value={`${reference.pathway_counts.listed} activities: ${reference.pathway_counts.climate_change_mitigation} mitigation, ${reference.pathway_counts.climate_change_adaptation} adaptation, ${reference.pathway_counts.land_use_multiple_objectives} land-use and ${reference.pathway_counts.tourism} tourism.`}
      />
      <p className="md:col-span-2 text-[12px] leading-5 text-[#64748B]">
        M8 is within the current local-pilot classification set. M9 is listed in the official catalogue and is outside the deployed assessment coverage. The M7 restriction applies to the heat-pump and modular air-conditioning pathway recorded in the evaluation package. Incomplete packages M2 and W5 remain in assessment coverage and are not classifiable.
      </p>
    </dl>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{label}</dt>
      <dd className="mt-1 font-medium text-[#10221C]">{value}</dd>
    </div>
  );
}
