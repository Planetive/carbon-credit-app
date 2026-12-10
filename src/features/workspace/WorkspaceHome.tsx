import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { listEmissionActivities, type EmissionActivity } from "@/api/ghg";
import {
  WORKSPACE_FACILITY_KEY,
  activityMatchesSelectedFacility,
  tenantStorageKey,
} from "@/utils/browserTenant";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Capabilities, FacilityRow, OnboardingPayload, getCapabilities, getOnboarding, listFacilities } from "./api";
import { dataGaps, modulePath, workspaceSections } from "./workspaceConfig";

export default function WorkspaceHome() {
  const { currentOrganization } = useOrganization();
  const [onboarding, setOnboarding] = useState<OnboardingPayload | null>(null);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [facilities, setFacilities] = useState<FacilityRow[]>([]);
  const [facilityId, setFacilityId] = useState("organization");
  const [activities, setActivities] = useState<EmissionActivity[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setOnboarding(null);
    setCapabilities(null);
    setActivities([]);
    Promise.all([getOnboarding(), getCapabilities(), listFacilities(), listEmissionActivities({ scope: 1, category: "stationary_combustion", legacy_source: "epa_stationary" })])
      .then(([answers, caps, sites, rows]) => {
        if (cancelled) return;
        setOnboarding(answers);
        setCapabilities(caps);
        setFacilities(sites.filter((site) => site.status === "active"));
        setActivities(rows || []);
        const stored = window.sessionStorage.getItem(tenantStorageKey(WORKSPACE_FACILITY_KEY));
        setFacilityId(stored || "organization");
      })
      .catch((exc: Error) => {
        if (cancelled) return;
        let message = exc.message;
        try {
          const parsed = JSON.parse(exc.message) as { detail?: string };
          if (parsed.detail) message = parsed.detail;
        } catch {
          // The response was already plain text.
        }
        setError(message);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id]);

  if (error) {
    return (
      <div className="max-w-lg space-y-3 rounded-xl border border-border bg-card p-6">
        <h2 className="text-xl font-semibold">Set up the workspace</h2>
        <p className="text-sm text-muted-foreground">{error}</p>
        <Link className="text-sm font-medium text-primary" to="/workspace/onboarding">
          Continue setup
        </Link>
      </div>
    );
  }
  if (!onboarding || !capabilities) return <p className="text-sm text-muted-foreground">Loading the workspace…</p>;

  const modules = capabilities.modules.map((module) => ({
    code: module.code,
    name: module.name,
    status: module.status,
    entitled: module.entitled,
    reporting_eligible: module.reporting_eligible,
  }));
  const sections = workspaceSections(capabilities.customer_type, modules, facilities.length);
  const selected = facilities.find((site) => site.id === facilityId);
  const gaps = dataGaps(onboarding.answers, onboarding.answers.data_on_hand);
  const completeCount = onboarding.sections.filter((section) => section.complete).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">This organization</p>
          <h2 className="mt-1 text-2xl font-semibold">Workspace</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Official totals use authorized, scientifically reportable methods. Suggestions and unfinished calculators stay outside the total.
          </p>
        </div>
        {sections.includes("sites") && (
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Site</span>
            <select
              className="rounded-md border border-input bg-background px-3 py-2"
              value={facilityId}
              onChange={(event) => {
                setFacilityId(event.target.value);
                window.sessionStorage.setItem(tenantStorageKey(WORKSPACE_FACILITY_KEY), event.target.value);
              }}
            >
              <option value="organization">Whole organization</option>
              {facilities.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                  {site.country_code ? ` · ${site.country_code}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {selected && (
        <p className="text-sm text-muted-foreground">
          Showing {selected.name}. A calculation saved here is stored on this site. Records with no site stay on the whole-organization view.
        </p>
      )}
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Saved stationary calculations</h3>
        <ul className="mt-3 space-y-1 text-sm">
          {activities
            .filter((row) => activityMatchesSelectedFacility(row.facility_id, selected ? selected.id : null))
            .map((row) => {
              const fuel = String((row.raw?.inputs as { fuel?: string } | undefined)?.fuel || "Fuel");
              const site = facilities.find((item) => item.id === row.facility_id);
              return (
                <li key={row.id}>
                  {fuel} · {row.quantity} {row.unit} · {row.emissions_tco2e} tCO2e
                  {site ? ` · ${site.name}` : " · No site"}
                </li>
              );
            })}
        </ul>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        {sections.includes("operations") && (
          <Section title="Operations" text="Equipment, meters, production, materials, fuel, electricity, and workbook import. This register does not calculate emissions.">
            <Link className="text-sm font-medium text-primary" to="/workspace/operations">
              Open the equipment and meter register
            </Link>
          </Section>
        )}
        {sections.includes("inventory") && (
          <Section title="Own operations" text="Fuel, vehicles, electricity, heat, refrigerants, and the wider value chain appear here when they are authorized.">
            <ModuleList modules={modules.filter((module) => module.code.startsWith("corporate_"))} />
          </Section>
        )}
        {sections.includes("portfolio") && (
          <Section title="Financed emissions" text="The portfolio is available because financed emissions are authorized for this organization.">
            <Link className="text-sm font-medium text-primary" to="/finance-emission">
              Open financed emissions
            </Link>
          </Section>
        )}
        {sections.includes("suggestions") && (
          <Section title="Suggested for you" text="These follow your answers. They are not turned on until a Rethink Carbon administrator reviews them.">
            <ModuleList modules={onboarding.recommendations.recommended.filter((item) => !item.authorized)} />
          </Section>
        )}
        {sections.includes("completeness") && (
          <Section title="Setup progress" text={`${completeCount} of ${onboarding.sections.length} sections saved.`}>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary"
                style={{ width: `${Math.round((completeCount / Math.max(onboarding.sections.length, 1)) * 100)}%` }}
              />
            </div>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
            <Link className="mt-3 inline-block text-sm font-medium text-primary" to="/workspace/onboarding">
              {onboarding.status === "complete" ? "Review answers" : "Continue setup"}
            </Link>
          </Section>
        )}
        {sections.includes("reporting") && (
          <Section title="Reporting" text="A method is reportable only when the registry says so and the module is authorized. Preview and unfinished methods stay out.">
            <p className="text-3xl font-semibold">{onboarding.recommendations.reportable_methods.length}</p>
            <p className="text-sm text-muted-foreground">reportable methods currently authorized</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {onboarding.recommendations.available_methods.length} calculation methods are available.
              {currentOrganization ? ` Organization: ${currentOrganization.name}.` : " Choose an organization to continue."}
            </p>
          </Section>
        )}
        {sections.includes("unsupported") && (
          <Section title="Not available yet" text="These capabilities are planned, in preview, or deferred. A grant cannot put them in the inventory.">
            <ModuleList modules={onboarding.recommendations.unsupported} />
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ModuleList({
  modules,
}: {
  modules: { code?: string; module_code?: string; name?: string; status: string; entitled?: boolean; authorized?: boolean; availability_label?: string }[];
}) {
  if (modules.length === 0) return <p className="text-sm text-muted-foreground">Nothing in this group yet.</p>;
  return (
    <ul className="space-y-2">
      {modules.map((module) => {
        const code = module.module_code || module.code || "";
        const entitled = Boolean(module.entitled || module.authorized);
        const path = modulePath(code, module.status, entitled);
        return (
          <li key={code} className="flex items-center justify-between gap-3 text-sm">
            <span>{module.name || code}</span>
            {path ? (
              <Link className="font-medium text-primary" to={path}>
                Open
              </Link>
            ) : (
              <Badge variant="secondary">{module.availability_label || (module.status === "active" ? "Not enabled" : "Not available yet")}</Badge>
            )}
          </li>
        );
      })}
    </ul>
  );
}
