import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { fetchMyProfileDual } from "@/api/profileDualRead";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildBreadcrumbs } from "./navConfig";
import { ReportingPeriodControl } from "./ReportingPeriodControl";

type EnterpriseHeaderProps = {
  activeSection?: string;
  onOpenNav: () => void;
};

export function OrganisationControl({ tone = "bar" }: { tone?: "bar" | "hero" }) {
  const { currentOrganization, organizations, switchOrganization } = useOrganization();
  const hero = tone === "hero";

  if (organizations.length > 1) {
    return (
      <Select
        value={currentOrganization?.id || undefined}
        onValueChange={(value) => {
          void switchOrganization(value);
        }}
      >
        <SelectTrigger
          aria-label="Organisation"
          className={
            hero
              ? "h-7 w-auto max-w-[180px] gap-1 rounded-none border-0 bg-transparent px-0 py-0 text-[13px] font-medium text-[#134E4A] shadow-none ring-0 ring-offset-0 focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:underline [&>span]:truncate [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:opacity-70"
              : "hidden h-8 w-[180px] rounded-full border-rc-line bg-white px-3 text-sm font-medium text-rc-ink shadow-none focus:ring-0 focus:ring-offset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D9E75] sm:flex"
          }
        >
          <SelectValue placeholder="Organisation" />
        </SelectTrigger>
        <SelectContent>
          {organizations.map((organization) => (
            <SelectItem key={organization.id} value={organization.id}>
              {organization.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (!currentOrganization) return null;
  return (
    <p className={hero ? "max-w-[180px] truncate text-[13px] font-medium text-[#134E4A]" : "hidden max-w-[200px] truncate text-sm font-medium text-rc-ink md:block"}>
      {currentOrganization.name}
    </p>
  );
}

export function EnterpriseHeader({ activeSection, onOpenNav }: EnterpriseHeaderProps) {
  const location = useLocation();
  const { user } = useAuth();
  const [userType, setUserType] = useState("corporate");
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchMyProfileDual(user.id)
      .then((data) => {
        if (!cancelled) setUserType(data?.user_type || "corporate");
      })
      .catch(() => {
        if (!cancelled) setUserType("corporate");
      });
    return () => {
      cancelled = true;
    };
  }, [user]);
  const crumbs = buildBreadcrumbs(location.pathname, activeSection, userType);
  const showBreadcrumb = !(crumbs.length === 1 && crumbs[0]?.label === "Executive Dashboard" && !crumbs[0]?.href);

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-rc-line bg-white/95 px-3 backdrop-blur sm:px-5">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rc-line text-rc-ink hover:bg-[#F4F7F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rc-emerald lg:hidden"
        onClick={onOpenNav}
        aria-label="Open navigation"
      >
        <Menu className="h-4 w-4" strokeWidth={1.75} />
      </button>

      {showBreadcrumb ? (
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 overflow-hidden text-[13px]">
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              return (
                <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                  {index > 0 ? <span className="text-[#C5D0D4]" aria-hidden>/</span> : null}
                  {crumb.href && !last ? (
                    <Link
                      to={crumb.href}
                      className="truncate text-rc-muted transition-colors hover:text-rc-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rc-emerald"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={`truncate ${last ? "font-medium text-rc-ink" : "text-rc-muted"}`}>{crumb.label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : (
        <div className="min-w-0 flex-1" />
      )}

      <ReportingPeriodControl />
      <OrganisationControl />
    </header>
  );
}
