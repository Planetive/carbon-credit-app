import { ReactNode } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { isCompanyUser } from "@/utils/roleUtils";
import { companyRouteAllowed, workspaceGrantNavigationEnabled, workspaceMemberAllowed } from "@/utils/enterpriseAccess";
import { ModuleGuard } from "@/features/workspace/ModuleGuard";

interface CompanyProtectedRouteProps {
  children: ReactNode;
  /** Workspace shell pages. A signed-in user can open them while the local flag is on. */
  allowWorkspace?: boolean;
  /** Calculator or result page. The capability API decides, not a login by itself. */
  modulePath?: string;
  /** Dashboard, ESG, settings, and reports. Membership is required while the local flag is on. */
  member?: boolean;
}

export function CompanyProtectedRoute({ children, allowWorkspace, modulePath, member }: CompanyProtectedRouteProps) {
  const { user, loading } = useAuth();
  const { currentOrganization, loading: organizationsLoading } = useOrganization();
  const grantNavigation = workspaceGrantNavigationEnabled();

  if (loading || (grantNavigation && member && organizationsLoading)) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
        Checking access…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (grantNavigation && allowWorkspace) {
    return <>{children}</>;
  }

  if (grantNavigation && modulePath) {
    return <ModuleGuard pathname={modulePath}>{children}</ModuleGuard>;
  }

  if (member) {
    if (!workspaceMemberAllowed(Boolean(currentOrganization), isCompanyUser(user))) {
      if (grantNavigation) {
        return (
          <div className="mx-auto max-w-lg space-y-3 p-8">
            <h1 className="text-xl font-semibold text-slate-900">This page is not available</h1>
            <p className="text-sm text-slate-600">
              Choose an organization first. Signing in does not open another organization’s records.
            </p>
            <Link to="/workspace" className="text-sm font-medium text-[#0F6E56] underline">
              Back to the workspace
            </Link>
          </div>
        );
      }
      return <Navigate to="/explore" replace />;
    }
    return <>{children}</>;
  }

  if (!companyRouteAllowed(isCompanyUser(user), null, "corporate_stationary")) {
    return <Navigate to="/explore" replace />;
  }

  return <>{children}</>;
}
