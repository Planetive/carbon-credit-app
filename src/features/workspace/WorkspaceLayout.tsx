import { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { BarChart3, Building2, Factory, Layers, LayoutDashboard, Settings, Sparkles } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { workspaceGrantNavigationEnabled } from "@/utils/enterpriseAccess";
import { useEffect, useState } from "react";
import { Capabilities, getCapabilities } from "./api";
import { navigationItems } from "./workspaceConfig";

export function WorkspaceLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { currentOrganization, organizations, switchOrganization } = useOrganization();
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);

  useEffect(() => {
    if (!workspaceGrantNavigationEnabled()) return;
    let cancelled = false;
    getCapabilities()
      .then((payload) => {
        if (!cancelled) setCapabilities(payload);
      })
      .catch(() => {
        if (!cancelled) setCapabilities(null);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id, location.pathname]);

  const operationsEntitled = (capabilities?.modules || []).some(
    (module) => module.code === "industrial_operations" && module.entitled && module.status === "active",
  );
  const links = [
    { title: "Workspace", path: "/workspace", icon: LayoutDashboard },
    { title: "Setup", path: "/workspace/onboarding", icon: Sparkles },
    { title: "Organization", path: "/workspace/admin", icon: Settings },
    ...(operationsEntitled ? [{ title: "Operations", path: "/workspace/operations", icon: Factory }] : []),
    { title: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { title: "ESG", path: "/esg-management", icon: Layers },
    { title: "Reports", path: "/reports", icon: BarChart3 },
  ];
  const calculators = navigationItems(
    (capabilities?.modules || []).map((module) => ({
      code: module.code,
      name: module.name,
      status: module.status,
      entitled: module.entitled,
    })),
  );

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      <aside className="border-b border-border bg-card md:w-72 md:border-b-0 md:border-r">
        <div className="px-5 py-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Rethink Carbon</p>
          <h1 className="mt-2 text-lg font-semibold">Workspace</h1>
          {organizations.length > 1 && (
            <label className="mt-4 block text-sm">
              <span className="mb-1 block text-muted-foreground">Organization</span>
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2"
                value={currentOrganization?.id || ""}
                onChange={(event) => switchOrganization(event.target.value)}
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {organizations.length <= 1 && currentOrganization && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Building2 className="h-4 w-4" />
              {currentOrganization.name}
            </p>
          )}
        </div>
        <nav className="space-y-1 px-3 pb-6">
          {links.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
                location.pathname === link.path ? "bg-primary/10 text-primary" : "hover:bg-muted"
              }`}
            >
              <link.icon className="h-4 w-4" />
              {link.title}
            </Link>
          ))}
          {calculators.length > 0 && (
            <p className="px-3 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Authorized calculators
            </p>
          )}
          {calculators.map((item) => (
            <Link key={item.path} to={item.path} className="block rounded-md px-3 py-2 text-sm hover:bg-muted">
              {item.title}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}

export function WorkspaceRoute({ children }: { children: ReactNode }) {
  if (!workspaceGrantNavigationEnabled()) {
    return <Navigate to="/dashboard" replace />;
  }
  return <WorkspaceLayout>{children}</WorkspaceLayout>;
}
