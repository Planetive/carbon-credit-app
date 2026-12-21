import { FormEvent, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Building2, CheckCircle2, CircleHelp, Factory, FileText, Plus, Settings2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization, type OrganizationUser, type Permissions } from "@/contexts/OrganizationContext";
import {
  Capabilities,
  FacilityRow,
  OnboardingPayload,
  createFacility,
  getCapabilities,
  getOnboarding,
  listFacilities,
} from "./api";

const permissionControls: { key: keyof Permissions; label: string }[] = [
  { key: "can_view_reports", label: "View reports" },
  { key: "can_manage_users", label: "Manage team" },
  { key: "can_invite_users", label: "Invite members" },
  { key: "can_edit_permissions", label: "Edit permissions" },
];

export default function WorkspaceAdmin() {
  const { user } = useAuth();
  const {
    currentOrganization,
    organizations,
    switchOrganization,
    createOrganization,
    canInviteUsers,
    canManageUsers,
    hasPermission,
    inviteUserToOrganization,
    fetchOrganizationUsers,
    updateUserRole,
    updateUserPermissions,
    removeUserFromOrganization,
  } = useOrganization();
  const [onboarding, setOnboarding] = useState<OnboardingPayload | null>(null);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [facilities, setFacilities] = useState<FacilityRow[]>([]);
  const [members, setMembers] = useState<OrganizationUser[]>([]);
  const [siteName, setSiteName] = useState("");
  const [siteCountry, setSiteCountry] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "user" | "editor" | "viewer">("viewer");
  const [nextOrganization, setNextOrganization] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!currentOrganization) return;
    const [answers, caps, sites, users] = await Promise.all([
      getOnboarding(), getCapabilities(), listFacilities(), fetchOrganizationUsers(currentOrganization.id),
    ]);
    setOnboarding(answers);
    setCapabilities(caps);
    setFacilities(sites);
    if (users.error) throw new Error("Team members could not be loaded.");
    setMembers(users.data || []);
  };

  useEffect(() => {
    let active = true;
    if (currentOrganization) {
      Promise.all([getOnboarding(), getCapabilities(), listFacilities()])
        .then(async ([answers, caps, sites]) => {
          const users = await fetchOrganizationUsers(currentOrganization.id);
          if (!active) return;
          if (users.error) throw new Error("Team members could not be loaded.");
          setOnboarding(answers);
          setCapabilities(caps);
          setFacilities(sites);
          setMembers(users.data || []);
        })
        .catch((exc: Error) => { if (active) setError(exc.message); });
    }
    return () => { active = false; };
    // The organization id is the load key; context functions are stable in behavior across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentOrganization?.id]);

  if (!currentOrganization) return <p className="text-sm text-muted-foreground">Create an organization during setup first.</p>;
  const isAdmin = currentOrganization.role === "admin" || currentOrganization.role === "owner";
  const mayManageTeam = isAdmin && canManageUsers();
  const mayInvite = isAdmin && canInviteUsers();
  const mayEditPermissions = mayManageTeam && hasPermission("can_edit_permissions");
  const completeCount = onboarding?.sections.filter((section) => section.complete).length || 0;
  const progress = onboarding?.sections.length ? Math.round((completeCount / onboarding.sections.length) * 100) : 0;

  const reload = async () => {
    setError("");
    await load();
  };

  const addSite = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await createFacility(siteName.trim(), siteCountry.trim());
      setSiteName("");
      setSiteCountry("");
      setFacilities(await listFacilities());
      setMessage("Facility added.");
    } catch (exc) { setError(exc instanceof Error ? exc.message : "The facility could not be saved."); }
    finally { setBusy(false); }
  };

  const invite = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await inviteUserToOrganization(inviteEmail.trim(), inviteRole);
      if (result.error) throw new Error("The invitation could not be sent.");
      setInviteEmail("");
      setMessage(`Invitation sent to ${inviteEmail.trim()}. They will inherit this organization’s setup.`);
      await reload();
    } catch (exc) { setError(exc instanceof Error ? exc.message : "The invitation could not be sent."); }
    finally { setBusy(false); }
  };

  const addOrganization = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const result = await createOrganization(nextOrganization.trim());
    if (result.error || !result.data) { setError("The organization could not be created."); return; }
    setNextOrganization("");
    setMessage(`${result.data.name} created. It is now your current organization.`);
  };

  const setRole = async (member: OrganizationUser, role: OrganizationUser["role"]) => {
    setError("");
    const result = await updateUserRole(member.user_id, role);
    if (result.error) setError("The role could not be updated.");
    else { setMessage(`Role updated for ${member.email}.`); await reload(); }
  };

  const setPermission = async (member: OrganizationUser, key: keyof Permissions, enabled: boolean) => {
    setError("");
    const result = await updateUserPermissions(member.user_id, { ...member.permissions, [key]: enabled });
    if (result.error) setError("The permission could not be updated.");
    else { setMessage(`Permissions updated for ${member.email}.`); await reload(); }
  };

  const removeMember = async (member: OrganizationUser) => {
    if (!window.confirm(`Remove ${member.email} from this organization?`)) return;
    const result = await removeUserFromOrganization(member.user_id);
    if (result.error) setError("The team member could not be removed.");
    else { setMessage(`${member.email} removed.`); await reload(); }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Organization Settings</h1>
          <p className="mt-2 text-sm text-muted-foreground">Manage your organization, facilities and team.</p>
        </div>
        <Badge variant="secondary" className="rounded-full px-3 py-1.5">{currentOrganization.role}</Badge>
      </header>

      {error && <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>}
      {message && <div role="status" className="rounded-xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm text-primary">{message}</div>}

      <Tabs defaultValue="profile" className="space-y-5">
        <TabsList aria-label="Organization settings" className="grid h-auto w-full grid-cols-2 gap-1 rounded-2xl border border-border/70 bg-card p-1.5 sm:grid-cols-3 lg:grid-cols-5">
          <TabsTrigger value="profile" className="min-h-10 rounded-xl">Organization Profile</TabsTrigger>
          <TabsTrigger value="sites" className="min-h-10 rounded-xl">Sites &amp; Facilities</TabsTrigger>
          <TabsTrigger value="team" className="min-h-10 rounded-xl">Team &amp; Permissions</TabsTrigger>
          <TabsTrigger value="modules" className="min-h-10 rounded-xl">Modules &amp; Access</TabsTrigger>
          <TabsTrigger value="setup" className="min-h-10 rounded-xl">Setup &amp; Preferences</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-5">
          <Panel icon={Building2} title="Organization Profile" description="Organization identity and account type.">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Detail label="Organization" value={currentOrganization.name}/>
              <Detail label="Organization type" value={capabilities?.customer_type || "Not set"}/>
              <Detail label="Access mode" value={capabilities?.access_mode || "Legacy"}/>
              <Detail label="Profile status" value={onboarding?.status || "Loading"}/>
            </dl>
          </Panel>
          <Panel title="Your organizations" description="Switch between organizations or create another one.">
            <div className="space-y-2">
              {organizations.map((organization) => <div key={organization.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 px-4 py-3"><div><p className="text-sm font-medium">{organization.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{organization.role} · {organization.status}</p></div>{organization.id === currentOrganization.id ? <Badge className="bg-emerald-700">Current</Badge> : <Button variant="outline" size="sm" onClick={() => switchOrganization(organization.id)}>Switch organization</Button>}</div>)}
            </div>
            {isAdmin && <form onSubmit={addOrganization} className="mt-5 flex flex-col gap-2 sm:flex-row"><Input aria-label="New organization name" value={nextOrganization} onChange={(event) => setNextOrganization(event.target.value)} placeholder="New organization name" className="h-11 rounded-xl"/><Button type="submit" disabled={nextOrganization.trim().length < 2} className="h-11 rounded-xl"><Plus className="h-4 w-4"/>Create organization</Button></form>}
          </Panel>
        </TabsContent>

        <TabsContent value="sites" className="space-y-5">
          <Panel icon={Factory} title="Sites & Facilities" description="Manage the facilities used for organization and site reporting.">
            {isAdmin && <form onSubmit={addSite} className="mb-5 grid gap-2 sm:grid-cols-[1fr_10rem_auto]"><Input aria-label="Site name" value={siteName} onChange={(event) => setSiteName(event.target.value)} placeholder="Facility name" className="h-11 rounded-xl" required/><Input aria-label="Site country" value={siteCountry} onChange={(event) => setSiteCountry(event.target.value)} placeholder="Country code" className="h-11 rounded-xl"/><Button type="submit" disabled={busy || !siteName.trim()} className="h-11 rounded-xl"><Plus className="h-4 w-4"/>Add facility</Button></form>}
            <Table><TableHeader><TableRow><TableHead>Facility</TableHead><TableHead>Country</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{facilities.map((site) => <TableRow key={site.id}><TableCell className="font-medium">{site.name}</TableCell><TableCell>{site.country_code || "—"}</TableCell><TableCell><Badge variant={site.status === "active" ? "secondary" : "outline"}>{site.status}</Badge></TableCell></TableRow>)}{facilities.length === 0 && <TableRow><TableCell colSpan={3} className="h-20 text-center text-muted-foreground">No facilities have been added.</TableCell></TableRow>}</TableBody></Table>
          </Panel>
        </TabsContent>

        <TabsContent value="team" className="space-y-5">
          <Panel icon={Users} title="Team & Permissions" description="Invite members and manage organization-level roles.">
            {mayInvite && <form onSubmit={invite} className="mb-5 grid gap-2 sm:grid-cols-[1fr_10rem_auto]"><Input aria-label="Employee email" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="name@company.com" className="h-11 rounded-xl" required/><select aria-label="Invitation role" className="h-11 rounded-xl border border-input bg-background px-3 text-sm" value={inviteRole} onChange={(event) => setInviteRole(event.target.value as typeof inviteRole)}><option value="viewer">Viewer</option><option value="user">User</option><option value="editor">Editor</option><option value="admin">Admin</option></select><Button type="submit" disabled={busy} className="h-11 rounded-xl">Invite member</Button></form>}
            <Table><TableHeader><TableRow><TableHead>Member</TableHead><TableHead>Role</TableHead><TableHead>Permissions</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{members.map((member) => { const self = member.user_id === user?.id; return <TableRow key={member.user_id}><TableCell><span className="block font-medium">{member.display_name || member.email}</span><span className="text-xs text-muted-foreground">{member.email}</span></TableCell><TableCell>{mayManageTeam && !self ? <select aria-label={`Role for ${member.email}`} className="h-9 rounded-lg border border-input bg-background px-2 text-sm" value={member.role} onChange={(event) => void setRole(member, event.target.value as OrganizationUser["role"])}><option value="viewer">Viewer</option><option value="user">User</option><option value="editor">Editor</option><option value="admin">Admin</option></select> : <Badge variant="outline">{member.role}</Badge>}</TableCell><TableCell><div className="flex max-w-md flex-wrap gap-x-3 gap-y-1">{permissionControls.map(({ key, label }) => <label key={key} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" aria-label={`${label} for ${member.email}`} checked={Boolean(member.permissions?.[key])} disabled={!mayEditPermissions || self} onChange={(event) => void setPermission(member, key, event.target.checked)} className="accent-emerald-700"/>{label}</label>)}</div></TableCell><TableCell className="text-right">{mayManageTeam && !self && <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => void removeMember(member)}>Remove</Button>}</TableCell></TableRow>; })}{members.length === 0 && <TableRow><TableCell colSpan={4} className="h-20 text-center text-muted-foreground">No organization members found.</TableCell></TableRow>}</TableBody></Table>
            {!mayEditPermissions && <p className="mt-3 text-xs text-muted-foreground">Role and permission actions follow your organization permissions.</p>}
          </Panel>
        </TabsContent>

        <TabsContent value="modules" className="space-y-5">
          <Panel icon={Settings2} title="Modules & Access" description="Current grants determine which modules and routes are available.">
            <Table><TableHeader><TableRow><TableHead>Module</TableHead><TableHead>Status</TableHead><TableHead>Entitlement</TableHead><TableHead>Availability</TableHead></TableRow></TableHeader><TableBody>{(capabilities?.modules || []).map((module) => <TableRow key={module.code}><TableCell><span className="block font-medium">{module.name}</span><span className="font-mono text-[11px] text-muted-foreground">{module.code}</span></TableCell><TableCell>{module.status}</TableCell><TableCell><Badge variant={module.entitled ? "secondary" : "outline"}>{module.entitled ? "Authorized" : "Not authorized"}</Badge></TableCell><TableCell className="text-muted-foreground">{module.callable ? "Available" : module.status === "active" ? "Grant required" : "Not available"}</TableCell></TableRow>)}{!capabilities?.modules.length && <TableRow><TableCell colSpan={4} className="h-20 text-center text-muted-foreground">Module access is loading or unavailable.</TableCell></TableRow>}</TableBody></Table>
            <div className="mt-5 rounded-xl border border-emerald-900/10 bg-emerald-50/60 p-4 text-sm text-emerald-950"><p className="font-medium">Module grants are managed by Rethink Carbon.</p><p className="mt-1 text-emerald-900/70">Organization administrators can review access here but cannot enable modules or access platform administrator secrets.</p></div>
          </Panel>
          <Panel title="Module recommendations" description="Recommendations come from your saved organization profile and do not change access.">
            <Table><TableHeader><TableRow><TableHead>Recommendation</TableHead><TableHead>Availability</TableHead><TableHead>Access</TableHead></TableRow></TableHeader><TableBody>{(onboarding?.recommendations.recommended || []).map((item) => <TableRow key={item.module_code}><TableCell><span className="font-medium">{item.name}</span><span className="ml-2 font-mono text-[11px] text-muted-foreground">{item.module_code}</span></TableCell><TableCell>{item.availability_label}</TableCell><TableCell><Badge variant={item.authorized ? "secondary" : "outline"}>{item.authorized ? "Authorized" : "Recommendation only"}</Badge></TableCell></TableRow>)}{!onboarding?.recommendations.recommended.length && <TableRow><TableCell colSpan={3} className="h-16 text-center text-muted-foreground">No recommendations available.</TableCell></TableRow>}</TableBody></Table>
          </Panel>
        </TabsContent>

        <TabsContent value="setup" className="space-y-5">
          <Panel icon={FileText} title="Setup & Preferences" description="Review onboarding progress and saved organization preferences.">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-medium">Organization setup</p><p className="mt-1 text-sm text-muted-foreground">{completeCount} of {onboarding?.sections.length || 7} sections completed</p></div><Badge variant={onboarding?.status === "complete" ? "secondary" : "outline"}>{onboarding?.status || "Loading"}</Badge></div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }}/></div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">{(onboarding?.sections || []).map((section) => <div key={section.code} className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-sm"><span>{section.title}</span>{section.complete ? <CheckCircle2 className="h-4 w-4 text-emerald-700"/> : <CircleHelp className="h-4 w-4 text-muted-foreground"/>}</div>)}</div>
            {isAdmin && <Button asChild className="mt-5 rounded-xl"><Link to="/workspace/onboarding?review=1">{onboarding?.status === "complete" ? "Review organization setup" : "Continue organization setup"}</Link></Button>}
          </Panel>
          <Panel title="Saved preferences" description="Preferences collected during organization setup.">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Detail label="Reporting year" value={String(onboarding?.answers.reporting_year || "Not set")}/><Detail label="Reporting scope" value={String(onboarding?.answers.consolidation || "Not set")}/><Detail label="Countries" value={Array.isArray(onboarding?.answers.countries) ? (onboarding?.answers.countries as string[]).join(", ") || "Not set" : "Not set"}/><Detail label="Primary industry" value={String(onboarding?.answers.primary_industry || "Not set")}/><Detail label="Reporting audiences" value={Array.isArray(onboarding?.answers.audiences) ? (onboarding?.answers.audiences as string[]).join(", ") || "Not set" : "Not set"}/><Detail label="Organization type" value={capabilities?.customer_type || "Not set"}/></dl>
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Panel({ icon: Icon, title, description, children }: { icon?: typeof Building2; title: string; description: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm sm:p-6"><header className="mb-5 flex items-start gap-3">{Icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5"/></span>}<div><h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div></header>{children}</section>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-muted/35 px-4 py-3"><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium capitalize">{value}</dd></div>;
}
