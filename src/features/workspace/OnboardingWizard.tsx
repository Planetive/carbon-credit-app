import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrganization } from "@/contexts/OrganizationContext";
import {
  IndustryOption,
  OnboardingPayload,
  getOnboarding,
  listIndustries,
  saveOnboarding,
} from "./api";

const TRI = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unknown", label: "Not sure" },
  { value: "not_applicable", label: "Not applicable" },
];

export default function OnboardingWizard() {
  const { currentOrganization, organizations, loading, createOrganization, refreshOrganizations } = useOrganization();
  const [industries, setIndustries] = useState<IndustryOption[]>([]);
  const [payload, setPayload] = useState<OnboardingPayload | null>(null);
  const [sectionCode, setSectionCode] = useState<string>("organization");
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const role = currentOrganization?.role;

  useEffect(() => {
    if (!currentOrganization) return;
    let cancelled = false;
    Promise.all([listIndustries(), getOnboarding()])
      .then(([catalog, onboarding]) => {
        if (cancelled) return;
        setIndustries(catalog);
        setPayload(onboarding);
        setDraft(onboarding.answers || {});
        setSectionCode(onboarding.resume_section || "organization");
      })
      .catch((exc: Error) => {
        if (!cancelled) setError(exc.message);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id]);

  const section = useMemo(
    () => payload?.sections.find((item) => item.code === sectionCode) || payload?.sections[0],
    [payload, sectionCode],
  );
  const sectionIndex = payload?.sections.findIndex((item) => item.code === section?.code) ?? 0;

  if (loading) return <p className="text-sm text-muted-foreground">Loading your organization…</p>;

  if (!currentOrganization) {
    return (
      <form
        className="mx-auto max-w-lg space-y-4 rounded-xl border border-border bg-card p-6"
        onSubmit={async (event) => {
          event.preventDefault();
          setError("");
          const created = await createOrganization(orgName);
          if (created.error) setError("The organization could not be created.");
          else await refreshOrganizations();
        }}
      >
        <h2 className="text-xl font-semibold">Create your organization</h2>
        <p className="text-sm text-muted-foreground">
          This is the company the workspace will belong to. People you invite later use this same workspace.
        </p>
        <Input aria-label="Organization name" value={orgName} onChange={(event) => setOrgName(event.target.value)} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit">Continue</Button>
      </form>
    );
  }

  if (role !== "admin" && role !== "owner") {
    return (
      <div className="max-w-xl space-y-3 rounded-xl border border-border bg-card p-6">
        <h2 className="text-xl font-semibold">Your workspace is ready</h2>
        <p className="text-sm text-muted-foreground">
          {currentOrganization.name} has already been set up. You use the same calculators and reports as the rest of your organization.
        </p>
        <Button asChild>
          <Link to="/workspace">Open workspace</Link>
        </Button>
      </div>
    );
  }

  const setAnswer = (code: string, value: unknown) => {
    setDraft((current) => ({ ...current, [code]: value }));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!section) return;
    setSaving(true);
    setError("");
    const answers: Record<string, unknown> = {};
    for (const question of section.questions) {
      if (question.code === "other_industry_label" && !(draft.primary_industry === "other" || (Array.isArray(draft.secondary_industries) && draft.secondary_industries.includes("other")))) {
        continue;
      }
      if (question.code === "other_objective" && !(Array.isArray(draft.objectives) && draft.objectives.includes("other"))) {
        continue;
      }
      if (question.code === "facilities" && draft.site_count !== "by_site") continue;
      if (draft[question.code] !== undefined) answers[question.code] = draft[question.code];
      else if (question.kind === "industries" || question.kind === "multi") answers[question.code] = [];
    }
    try {
      const saved = await saveOnboarding(answers, section.code === "organization");
      setPayload(saved);
      setDraft(saved.answers);
      const next = saved.sections[sectionIndex + 1];
      setSectionCode(next ? next.code : saved.resume_section || section.code);
      if (section.code === "organization") await refreshOrganizations();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "The answers could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  if (error && !payload) return <p className="text-sm text-destructive">{error}</p>;

  if (!section || (industries.length === 0 && section.questions.some((question) => question.kind.startsWith("industr")))) {
    return <p className="text-sm text-muted-foreground">Loading the questions…</p>;
  }

  return (
    <form className="mx-auto max-w-2xl space-y-6" onSubmit={save}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Step {sectionIndex + 1} of {payload?.sections.length || 1}
        </p>
        <h2 className="mt-2 text-2xl font-semibold">{section.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          You can stop and come back. These answers suggest a workspace. They do not turn calculators on.
        </p>
      </div>
      {organizations.length > 0 && (
        <ol className="flex flex-wrap gap-2">
          {payload?.sections.map((item) => (
            <li key={item.code}>
              <button
                type="button"
                className={`rounded-full px-3 py-1 text-xs ${
                  item.code === section.code ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}
                onClick={() => setSectionCode(item.code)}
              >
                {item.complete ? "Saved · " : ""}
                {item.title}
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="space-y-5 rounded-xl border border-border bg-card p-6">
        {section.questions.map((question) => (
          <QuestionField
            key={question.code}
            question={question}
            industries={industries}
            value={draft[question.code]}
            draft={draft}
            onChange={(value) => setAnswer(question.code, value)}
          />
        ))}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-3">
        {sectionIndex > 0 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setSectionCode(payload?.sections[sectionIndex - 1].code || section.code)}
          >
            Back
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : sectionIndex + 1 === payload?.sections.length ? "Save workspace" : "Save and continue"}
        </Button>
      </div>
    </form>
  );
}

function QuestionField({
  question,
  industries,
  value,
  draft,
  onChange,
}: {
  question: OnboardingPayload["sections"][number]["questions"][number];
  industries: IndustryOption[];
  value: unknown;
  draft: Record<string, unknown>;
  onChange: (value: unknown) => void;
}) {
  if (question.code === "other_industry_label") {
    const selected = [draft.primary_industry, ...(Array.isArray(draft.secondary_industries) ? draft.secondary_industries : [])];
    if (!selected.includes("other")) return null;
  }
  if (question.code === "other_objective" && !(Array.isArray(draft.objectives) && draft.objectives.includes("other"))) {
    return null;
  }
  if (question.code === "facilities" && draft.site_count !== "by_site") return null;

  if (question.kind === "text") {
    return (
      <label className="block space-y-2 text-sm">
        <span className="font-medium">{question.prompt}</span>
        <Input value={typeof value === "string" ? value : ""} onChange={(event) => onChange(event.target.value)} />
      </label>
    );
  }
  if (question.kind === "year") {
    return (
      <label className="block space-y-2 text-sm">
        <span className="font-medium">{question.prompt}</span>
        <Input
          inputMode="numeric"
          value={typeof value === "number" ? String(value) : ""}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </label>
    );
  }
  if (question.kind === "countries") {
    const text = Array.isArray(value) ? value.join(", ") : "";
    return (
      <label className="block space-y-2 text-sm">
        <span className="font-medium">{question.prompt}</span>
        <Input
          value={text}
          onChange={(event) =>
            onChange(
              event.target.value
                .split(/[,\s]+/)
                .map((item) => item.trim())
                .filter(Boolean),
            )
          }
        />
      </label>
    );
  }
  if (question.kind === "industry" || question.kind === "industries") {
    const many = question.kind === "industries";
    const selected = many ? (Array.isArray(value) ? value : []) : [];
    return (
      <fieldset className="space-y-2 text-sm">
        <legend className="font-medium">{question.prompt}</legend>
        {industries.map((industry) => (
          <label key={industry.code} className="flex items-center gap-2">
            <input
              type={many ? "checkbox" : "radio"}
              name={question.code}
              checked={many ? selected.includes(industry.code) : value === industry.code}
              onChange={() => {
                if (!many) onChange(industry.code);
                else if (selected.includes(industry.code)) onChange(selected.filter((code) => code !== industry.code));
                else onChange([...selected, industry.code]);
              }}
            />
            {industry.label}
          </label>
        ))}
      </fieldset>
    );
  }
  if (question.kind === "facilities") {
    const rows = Array.isArray(value) ? value : [{ name: "", country_code: "" }];
    return (
      <fieldset className="space-y-2 text-sm">
        <legend className="font-medium">{question.prompt}</legend>
        {rows.map((row, index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-2">
            <Input
              aria-label={`Site ${index + 1} name`}
              value={row.name || ""}
              onChange={(event) => {
                const next = [...rows];
                next[index] = { ...row, name: event.target.value };
                onChange(next);
              }}
            />
            <Input
              aria-label={`Site ${index + 1} country`}
              value={row.country_code || ""}
              onChange={(event) => {
                const next = [...rows];
                next[index] = { ...row, country_code: event.target.value };
                onChange(next);
              }}
            />
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => onChange([...rows, { name: "", country_code: "" }])}
        >
          Add another site
        </Button>
      </fieldset>
    );
  }
  const options = question.kind === "tri" ? TRI : question.options;
  const many = question.kind === "multi";
  const selected = many && Array.isArray(value) ? value : [];
  return (
    <fieldset className="space-y-2 text-sm">
      <legend className="font-medium">{question.prompt}</legend>
      {options.map((option) => (
        <label key={option.value} className="flex items-center gap-2">
          <input
            type={many ? "checkbox" : "radio"}
            name={question.code}
            checked={many ? selected.includes(option.value) : value === option.value}
            onChange={() => {
              if (!many) onChange(option.value);
              else if (selected.includes(option.value)) onChange(selected.filter((item) => item !== option.value));
              else onChange([...selected, option.value]);
            }}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
