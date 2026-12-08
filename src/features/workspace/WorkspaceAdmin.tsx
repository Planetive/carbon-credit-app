import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrganization } from "@/contexts/OrganizationContext";
import {
  Capabilities,
  FacilityRow,
  OnboardingPayload,
  createFacility,
  getCapabilities,
  getOnboarding,
  listFacilities,
} from "./api";

export default function WorkspaceAdmin() {
  const { currentOrganization, canInviteUsers, inviteUserToOrganization, fetchOrganizationUsers, createOrganization } = useOrganization();
  const [onboarding, setOnboarding] = useState<OnboardingPayload | null>(null);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [facilities, setFacilities] = useState<FacilityRow[]>([]);
  const [members, setMembers] = useState<{ email: string; role: string }[]>([]);
  const [siteName, setSiteName] = useState("");
  const [siteCountry, setSiteCountry] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "user" | "editor" | "viewer">("viewer");
  const [nextOrganization, setNextOrganization] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    const [answers, caps, sites] = await Promise.all([getOnboarding(), getCapabilities(), listFacilities()]);
    setOnboarding(answers);
    setCapabilities(caps);
    setFacilities(sites);
    if (currentOrganization) {
      const users = await fetchOrganizationUsers(currentOrganization.id);
      setMembers((users.data || []).map((user) => ({ email: user.email, role: user.role })));
    }
  };

  useEffect(() => {
    if (!currentOrganization) return;
    load().catch((exc: Error) => setError(exc.message));
  }, [currentOrganization?.id]);

  if (!currentOrganization) return <p className="text-sm text-muted-foreground">Create an organization during setup first.</p>;
  const isAdmin = currentOrganization.role === "admin" || currentOrganization.role === "owner";

  const addSite = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      await createFacility(siteName, siteCountry);
      setSiteName("");
      setSiteCountry("");
      setFacilities(await listFacilities());
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "The site could not be saved.");
    }
  };

  const invite = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const result = await inviteUserToOrganization(inviteEmail, inviteRole);
    if (result.error) setError("The invitation could not be sent.");
    else {
      setInviteEmail("");
      const link = result.data?.token
        ? `${window.location.origin}/accept-invitation?token=${encodeURIComponent(result.data.token)}`
        : "";
      setMessage(
        link
          ? `Invitation saved. They join this workspace and do not repeat setup. Acceptance link: ${link}`
          : "Invitation saved. They join this workspace and do not repeat setup.",
      );
    }
  };

  const addOrganization = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const created = await createOrganization(nextOrganization.trim());
    if (created.error || !created.data) {
      setError("The organization could not be created.");
      return;
    }
    setNextOrganization("");
    setMessage(`${created.data.name} was created. Switch to it from the workspace list.`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h2 className="text-2xl font-semibold">Organization</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Review the profile, the suggested modules, sites, and who can sign in. Customers cannot enable extra modules themselves.
        </p>
      </header>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm text-primary">{message}</p>}
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="font-semibold">Profile</h3>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Organization</dt>
            <dd>{currentOrganization.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Type</dt>
            <dd>{capabilities?.customer_type || "Not set"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Access</dt>
            <dd>{capabilities?.access_mode || "legacy"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Setup</dt>
            <dd>{onboarding?.status || "not_started"}</dd>
          </div>
        </dl>
      </section>
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="font-semibold">Recommended modules</h3>
        <ul className="mt-3 space-y-3">
          {(onboarding?.recommendations.recommended || []).map((item) => (
            <li key={item.module_code} className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span>
                <span className="font-medium">{item.name}</span>
                <span className="ml-2 text-muted-foreground">{item.availability_label}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          A suggestion does not enable a module. A Rethink Carbon administrator reviews it through the platform administration API. This page does not ask for that key.
        </p>
      </section>
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="font-semibold">Another organization</h3>
        <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={addOrganization}>
          <Input aria-label="New organization name" value={nextOrganization} onChange={(event) => setNextOrganization(event.target.value)} />
          <Button type="submit" disabled={nextOrganization.trim().length < 2}>Create</Button>
        </form>
      </section>
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="font-semibold">Sites</h3>
        <ul className="mt-3 space-y-1 text-sm">
          {facilities.map((site) => (
            <li key={site.id}>
              {site.name}
              {site.country_code ? ` · ${site.country_code}` : ""} · {site.status}
            </li>
          ))}
          {facilities.length === 0 && <li className="text-muted-foreground">No sites yet. The whole organization is used.</li>}
        </ul>
        {isAdmin && (
          <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_8rem_auto]" onSubmit={addSite}>
            <Input aria-label="Site name" value={siteName} onChange={(event) => setSiteName(event.target.value)} />
            <Input aria-label="Site country" value={siteCountry} onChange={(event) => setSiteCountry(event.target.value)} />
            <Button type="submit">Add site</Button>
          </form>
        )}
      </section>
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="font-semibold">People</h3>
        <ul className="mt-3 space-y-1 text-sm">
          {members.map((member) => (
            <li key={member.email}>
              {member.email} · {member.role}
            </li>
          ))}
        </ul>
        {isAdmin && canInviteUsers() && (
          <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_8rem_auto]" onSubmit={invite}>
            <Input aria-label="Employee email" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} />
            <select
              aria-label="Employee role"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value as typeof inviteRole)}
            >
              <option value="viewer">Viewer</option>
              <option value="user">User</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
            <Button type="submit">Invite</Button>
          </form>
        )}
      </section>
    </div>
  );
}
