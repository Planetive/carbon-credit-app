import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight, Building2, Check, CheckCircle2, ChevronLeft, Factory,
  Globe2, Leaf, LoaderCircle, Sparkles, Users, WalletCards, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrganization } from "@/contexts/OrganizationContext";
import { IndustryOption, OnboardingPayload, getOnboarding, listIndustries, saveOnboarding } from "./api";

const TRI = [
  { value: "yes", label: "Yes", detail: "This applies to our organization" },
  { value: "no", label: "No", detail: "This is not part of our operations" },
  { value: "unknown", label: "Not sure", detail: "We can decide later" },
  { value: "not_applicable", label: "Not applicable", detail: "This does not fit our business" },
];
const ICONS = [Building2, Factory, Leaf, Zap, Globe2, WalletCards, Users, Sparkles];
const DRAFT_PREFIX = "rc.onboarding.question.";

function draftKey(organizationId: string) { return `${DRAFT_PREFIX}${organizationId}`; }

function questionVisible(code: string, draft: Record<string, unknown>) {
  if (code === "other_industry_label") {
    return draft.primary_industry === "other" || (Array.isArray(draft.secondary_industries) && draft.secondary_industries.includes("other"));
  }
  if (code === "other_objective") return Array.isArray(draft.objectives) && draft.objectives.includes("other");
  if (code === "facilities") return draft.site_count === "by_site";
  return true;
}

function sectionAnswers(section: OnboardingPayload["sections"][number], draft: Record<string, unknown>) {
  const answers: Record<string, unknown> = {};
  for (const question of section.questions) {
    if (!questionVisible(question.code, draft)) continue;
    if (draft[question.code] !== undefined) answers[question.code] = draft[question.code];
    else if (question.kind === "industries" || question.kind === "multi") answers[question.code] = [];
  }
  return answers;
}

export default function OnboardingWizard() {
  const { currentOrganization, loading, createOrganization, refreshOrganizations } = useOrganization();
  const [searchParams] = useSearchParams();
  const review = searchParams.get("review") === "1";
  const [industries, setIndustries] = useState<IndustryOption[]>([]);
  const [payload, setPayload] = useState<OnboardingPayload | null>(null);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [complete, setComplete] = useState(false);
  const [createdOrg, setCreatedOrg] = useState(false);
  const [saveLabel, setSaveLabel] = useState("Saved automatically");

  useEffect(() => {
    if (!currentOrganization) return;
    let cancelled = false;
    Promise.all([listIndustries(), getOnboarding()]).then(([catalog, onboarding]) => {
      if (cancelled) return;
      setIndustries(catalog);
      setPayload(onboarding);
      setDraft(onboarding.answers || {});
      if (onboarding.status === "complete" && !review) return;
      try {
        const savedIndex = Number(localStorage.getItem(draftKey(currentOrganization.id)) || "0");
        const sectionQuestions = onboarding.sections.flatMap((section) => section.questions.map((question) => ({ section, question })));
        const index = Math.max(0, Math.min(savedIndex, Math.max(0, sectionQuestions.length - 1)));
        setQuestionIndex(index);
      } catch { setQuestionIndex(0); }
    }).catch((exc: Error) => { if (!cancelled) setError(exc.message); });
    return () => { cancelled = true; };
    }, [currentOrganization, review]);

  const questions = useMemo(() => (payload?.sections || []).flatMap((section) =>
    section.questions.filter((question) => questionVisible(question.code, draft)).map((question) => ({ section, question }))), [payload, draft]);
  const current = questions[Math.min(questionIndex, Math.max(0, questions.length - 1))];
  const progress = questions.length ? ((questionIndex + 1) / questions.length) * 100 : 0;

  useEffect(() => {
    if (!currentOrganization || !current || complete || !payload) return;
    const timer = window.setTimeout(() => {
      saveOnboarding(sectionAnswers(current.section, draft), current.section.code === "organization")
        .then(() => setSaveLabel("Saved automatically"))
        .catch((exc: Error) => { setError(exc.message); setSaveLabel("Could not save"); });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [currentOrganization, current, draft, complete, payload]);

  if (loading || (currentOrganization && !payload && !error)) return <LoadingScreen />;
  if (currentOrganization && payload?.status === "complete" && !review && !complete) return <Navigate to="/dashboard" replace />;

  const setAnswer = (code: string, value: unknown) => {
    setDraft((existing) => ({ ...existing, [code]: value }));
    setSaveLabel("Saving changes…");
  };

  const createOrg = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    const result = await createOrganization(orgName.trim());
    if (result.error) setError("We couldn’t create your organization. Please try again.");
    else { setCreatedOrg(true); await refreshOrganizations(); }
  };

  const advance = async () => {
    if (!current || !payload) return;
    setSaving(true);
    setError("");
    try {
      const saved = await saveOnboarding(sectionAnswers(current.section, draft), current.section.code === "organization");
      setPayload(saved);
      const latestQuestions = saved.sections.flatMap((section) => section.questions.filter((question) => questionVisible(question.code, draft)).map((question) => ({ section, question })));
      if (questionIndex >= latestQuestions.length - 1) {
        setComplete(true);
        setSaveLabel("Setup complete");
      } else {
        const nextIndex = Math.min(questionIndex + 1, latestQuestions.length - 1);
        setQuestionIndex(nextIndex);
        try { localStorage.setItem(draftKey(currentOrganization!.id), String(nextIndex)); } catch { /* API progress remains saved. */ }
        setSaveLabel("Saved automatically");
      }
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "Your answer could not be saved.");
    } finally { setSaving(false); }
  };

  const goBack = () => {
    if (questionIndex <= 0) return;
    const previous = questionIndex - 1;
    setQuestionIndex(previous);
    if (currentOrganization) try { localStorage.setItem(draftKey(currentOrganization.id), String(previous)); } catch { /* API progress remains saved. */ }
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#F4F8F5] text-[#18342E]">
      <div className="pointer-events-none fixed -right-24 -top-36 h-[34rem] w-[34rem] rounded-full bg-[#DDEFE5] blur-3xl" />
      <div className="pointer-events-none fixed -bottom-48 -left-24 h-[34rem] w-[34rem] rounded-full bg-[#E6F0E8] blur-3xl" />
      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-10 lg:px-16">
        <Link to="/dashboard" className="flex items-center gap-3" aria-label="Rethink Carbon dashboard">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0E4B3D] text-white"><Leaf className="h-5 w-5" /></span>
          <span><strong className="block text-[13px] tracking-[0.16em]">RETHINK</strong><span className="text-[11px] tracking-[0.22em] text-[#688078]">CARBON</span></span>
        </Link>
        <div className="hidden items-center gap-2 text-xs font-medium text-[#71877F] sm:flex"><span className="h-2 w-2 rounded-full bg-[#34A77B]" />Secure organization setup</div>
      </header>

      {!currentOrganization ? (
        <div className="relative z-10 mx-auto flex min-h-[78vh] max-w-5xl items-center px-5 py-8 sm:px-10">
          <div className="grid w-full overflow-hidden rounded-[2rem] border border-white bg-white/90 shadow-[0_28px_90px_-40px_rgba(22,67,53,.28)] md:grid-cols-[1fr_.85fr]">
            <div className="p-8 sm:p-12"><span className="text-xs font-semibold uppercase tracking-[.18em] text-[#18815E]">Your enterprise workspace</span><h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Let’s set up your organization.</h1><p className="mt-4 max-w-md leading-7 text-[#718078]">A few thoughtful questions help us shape a climate workspace around your team and operations.</p>
              <form className="mt-9 space-y-4" onSubmit={createOrg}><label className="block text-sm font-medium">Organization name<Input className="mt-2 h-12 rounded-xl border-[#D8E4DC] bg-white" value={orgName} onChange={(event) => setOrgName(event.target.value)} required minLength={2} placeholder="e.g. Northstar Energy" /></label>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<Button className="h-12 w-full rounded-xl bg-[#0E6049] text-white hover:bg-[#0A4B3A]" disabled={createdOrg || orgName.trim().length < 2}>{createdOrg ? "Organization created" : "Continue"}<ArrowRight className="ml-1 h-4 w-4" /></Button></form>
            </div>
            <div className="relative hidden min-h-[440px] overflow-hidden bg-gradient-to-br from-[#0E4B3D] to-[#15382F] p-10 text-white md:flex md:flex-col md:justify-between"><div className="absolute -right-16 top-12 h-64 w-64 rounded-full border border-white/10"/><div className="absolute -right-2 top-24 h-44 w-44 rounded-full border border-white/10"/><div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10"><Building2 className="h-8 w-8 text-[#8EE0B6]"/></div><div className="relative"><p className="text-2xl font-medium leading-9">One clear view of your climate journey.</p><p className="mt-3 text-sm leading-6 text-white/65">Your team will share one organization profile and the access already approved for it.</p></div></div>
          </div>
        </div>
      ) : currentOrganization.role !== "admin" && currentOrganization.role !== "owner" ? (
        <section className="relative z-10 mx-auto flex min-h-[78vh] max-w-3xl items-center px-5 py-10 sm:px-10"><div className="w-full rounded-[2rem] border border-white bg-white/95 p-8 shadow-[0_28px_90px_-40px_rgba(22,67,53,.28)] sm:p-12"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E1F2E8] text-[#137553]"><Building2 className="h-6 w-6"/></span><h1 className="mt-6 text-3xl font-semibold tracking-tight">Your organization is already set up.</h1><p className="mt-3 max-w-xl leading-7 text-[#718078]">{currentOrganization.name} shares one profile and the same authorized tools across its team. An organization administrator manages setup for everyone.</p><Button asChild className="mt-7 h-12 rounded-xl bg-[#0E6049] px-6 text-white hover:bg-[#0A4B3A]"><Link to="/dashboard">Open your authorized dashboard<ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div></section>
      ) : complete ? (
        <CompletionSummary payload={payload} organization={currentOrganization.name} />
      ) : current ? (
        <section className="relative z-10 mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl flex-col px-5 pb-8 sm:px-10 lg:px-16">
          <div className="mx-auto w-full max-w-3xl pt-5 sm:pt-10">
            <div className="flex items-center justify-between text-xs font-semibold text-[#71877F]"><span>PERSONALIZE YOUR WORKSPACE</span><span>{questionIndex + 1} <span className="font-normal text-[#A0AEA8]">/ {questions.length}</span></span></div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#DFE9E2]"><div className="h-full rounded-full bg-gradient-to-r from-[#18815E] to-[#59C28C] transition-[width] duration-500" style={{ width: `${progress}%` }} /></div>
            <div className="mt-7 flex items-center justify-between"><span className="rounded-full border border-[#DCE7DF] bg-white/75 px-3 py-1.5 text-xs font-medium text-[#547168]">{current.section.title}</span><span className="text-xs text-[#87978F]">{saveLabel}</span></div>
          </div>
          <div key={`${current.section.code}-${current.question.code}`} className="mx-auto my-auto w-full max-w-3xl py-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E1F2E8] text-[#137553]"><Sparkles className="h-5 w-5" /></div>
            <h1 className="max-w-3xl text-3xl font-semibold leading-tight tracking-[-.03em] sm:text-4xl lg:text-[2.75rem]">{current.question.prompt}</h1>
            <p className="mt-3 text-sm leading-6 text-[#718078]">Your answers personalize recommendations. Your organization’s authorized modules continue to control access.</p>
            <div className="mt-8"><QuestionInput question={current.question} industries={industries} value={draft[current.question.code]} onChange={(value) => setAnswer(current.question.code, value)} /></div>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <div className="mt-9 flex items-center justify-between border-t border-[#DCE7DF] pt-5"><Button type="button" variant="ghost" onClick={goBack} disabled={questionIndex === 0} className="h-11 rounded-xl px-2 text-[#60776E]"><ChevronLeft className="h-4 w-4"/>Back</Button><Button type="button" onClick={advance} disabled={saving} className="h-12 min-w-36 rounded-xl bg-[#0E6049] px-6 text-white shadow-[0_8px_20px_-10px_rgba(14,96,73,.8)] hover:bg-[#0A4B3A]">{saving ? <LoaderCircle className="h-4 w-4 animate-spin"/> : questionIndex === questions.length - 1 ? "Review setup" : "Continue"}<ArrowRight className="h-4 w-4"/></Button></div>
          </div>
          <div className="mx-auto flex w-full max-w-3xl items-center justify-center gap-2 pb-3 text-[11px] text-[#97A59E]"><CheckCircle2 className="h-3.5 w-3.5 text-[#4E9B79]"/>Your progress is saved securely as you go</div>
        </section>
      ) : <p className="relative z-10 mx-auto mt-24 max-w-lg text-center text-sm text-[#718078]">{error || "Loading your setup…"}</p>}
    </main>
  );
}

function LoadingScreen() { return <main className="flex min-h-screen items-center justify-center bg-[#F4F8F5] text-[#668077]"><LoaderCircle className="mr-2 h-5 w-5 animate-spin"/>Preparing your workspace setup…</main>; }

function QuestionInput({ question, industries, value, onChange }: { question: OnboardingPayload["sections"][number]["questions"][number]; industries: IndustryOption[]; value: unknown; onChange: (value: unknown) => void }) {
  if (question.kind === "text" || question.kind === "year") return <Input autoFocus aria-label={question.prompt} inputMode={question.kind === "year" ? "numeric" : undefined} value={typeof value === "string" || typeof value === "number" ? String(value) : ""} onChange={(event) => onChange(question.kind === "year" ? Number(event.target.value) : event.target.value)} placeholder={question.kind === "year" ? "YYYY" : "Type your answer"} className="h-14 rounded-2xl border-[#D9E5DC] bg-white px-5 text-base shadow-sm focus-visible:ring-[#45A87C]"/>;
  if (question.kind === "countries") return <Input autoFocus aria-label={question.prompt} value={Array.isArray(value) ? value.join(", ") : ""} onChange={(event) => onChange(event.target.value.split(/[ ,]+/).filter(Boolean))} placeholder="Add countries, separated by commas" className="h-14 rounded-2xl border-[#D9E5DC] bg-white px-5 text-base shadow-sm"/>;
  if (question.kind === "facilities") {
    const rows = Array.isArray(value) ? value as { name?: string; country_code?: string }[] : [{ name: "", country_code: "" }];
    return <div className="space-y-3">{rows.map((row, index) => <div className="grid gap-3 sm:grid-cols-2" key={index}><Input aria-label={`Site ${index + 1} name`} placeholder={`Site ${index + 1} name`} value={row.name || ""} onChange={(event) => { const next = [...rows]; next[index] = { ...row, name: event.target.value }; onChange(next); }} className="h-12 rounded-xl border-[#D9E5DC] bg-white"/><Input aria-label={`Site ${index + 1} country`} placeholder="Country code" value={row.country_code || ""} onChange={(event) => { const next = [...rows]; next[index] = { ...row, country_code: event.target.value }; onChange(next); }} className="h-12 rounded-xl border-[#D9E5DC] bg-white"/></div>)}<Button type="button" variant="outline" className="rounded-xl border-[#C9DCCF] bg-white" onClick={() => onChange([...rows, { name: "", country_code: "" }])}>Add another site</Button></div>;
  }
  const isIndustry = question.kind === "industry" || question.kind === "industries";
  const many = question.kind === "multi" || question.kind === "industries";
  const options = isIndustry ? industries.map((industry) => ({ value: industry.code, label: industry.label })) : question.kind === "tri" ? TRI : question.options;
  const selected = many && Array.isArray(value) ? value : [];
  return <div className="grid gap-3 sm:grid-cols-2">{options.map((option, index) => {
    const active = many ? selected.includes(option.value) : value === option.value;
    const Icon = ICONS[index % ICONS.length];
    const detail = "detail" in option ? option.detail : isIndustry ? "A closer fit for your organization" : undefined;
    return <button key={option.value} type="button" aria-pressed={active} onClick={() => {
      if (!many) onChange(option.value);
      else if (selected.includes(option.value)) onChange(selected.filter((item) => item !== option.value));
      else onChange([...selected, option.value]);
    }} className={`group flex min-h-[5.5rem] items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#88B99A] hover:shadow-[0_12px_28px_-18px_rgba(19,91,63,.5)] sm:p-5 ${active ? "border-[#17815B] bg-[#E9F5ED] ring-2 ring-[#17815B]/15" : "border-[#DDE7DF] bg-white/90"}`}><span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${active ? "bg-[#0F684C] text-white" : "bg-[#EFF5F0] text-[#54836C] group-hover:bg-[#E3F0E7]"}`}><Icon className="h-5 w-5"/></span><span className="min-w-0 flex-1"><span className="block font-semibold text-[#29463C]">{option.label}</span>{detail && <span className="mt-1 block text-xs leading-5 text-[#829188]">{detail}</span>}</span><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${active ? "border-[#138056] bg-[#138056] text-white" : "border-[#CEDBD2] text-transparent"}`}><Check className="h-3 w-3"/></span></button>;
  })}</div>;
}

function CompletionSummary({ payload, organization }: { payload: OnboardingPayload | null; organization: string }) {
  const recommendations = payload?.recommendations.recommended || [];
  const authorized = payload?.recommendations.authorized || [];
  return <section className="relative z-10 mx-auto flex min-h-[78vh] max-w-5xl items-center px-5 py-10 sm:px-10"><div className="w-full overflow-hidden rounded-[2rem] border border-white bg-white/95 shadow-[0_28px_90px_-40px_rgba(22,67,53,.28)]"><div className="bg-gradient-to-br from-[#0E4B3D] to-[#17644B] px-7 py-10 text-white sm:px-12"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><CheckCircle2 className="h-6 w-6 text-[#9BE2BA]"/></span><p className="mt-6 text-xs font-semibold uppercase tracking-[.18em] text-[#A8D8BC]">Your setup summary</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{organization} is ready for its next step.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">We’ve shaped a workspace profile around your answers. Approved access is managed separately and remains unchanged.</p></div><div className="grid gap-6 p-7 sm:grid-cols-2 sm:p-10"><SummaryList title="Available to your organization" items={authorized.map((item) => item.name)} fallback="Your authorized modules will appear here."/><SummaryList title="Recommended for review" items={recommendations.filter((item) => !item.authorized).map((item) => item.name)} fallback="Your profile is complete. No additional recommendations right now."/><div className="sm:col-span-2"><p className="text-xs leading-5 text-[#84938B]">Recommendations are informational. They do not grant access to modules or data.</p><Button asChild className="mt-5 h-12 rounded-xl bg-[#0E6049] px-6 text-white hover:bg-[#0A4B3A]"><Link to="/dashboard">Open your authorized dashboard<ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div></div></div></section>;
}

function SummaryList({ title, items, fallback }: { title: string; items: string[]; fallback: string }) { return <div><h2 className="text-xs font-semibold uppercase tracking-[.14em] text-[#688078]">{title}</h2>{items.length ? <ul className="mt-4 space-y-3">{items.map((item) => <li key={item} className="flex items-center gap-3 text-sm font-medium text-[#365247]"><CheckCircle2 className="h-4 w-4 text-[#2B9A6C]"/>{item}</li>)}</ul> : <p className="mt-4 text-sm text-[#839189]">{fallback}</p>}</div>; }
