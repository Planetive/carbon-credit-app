import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { workspaceGrantNavigationEnabled } from "@/utils/enterpriseAccess";
import { EnterpriseShell, useEnterpriseShell } from "@/components/enterprise/EnterpriseShell";

/**
 * Workspace pages sit inside MainLayout's shell. When that shell is already
 * mounted, this layout only passes children through so the sidebar is not doubled.
 */
export function WorkspaceLayout({ children }: { children: ReactNode }) {
  const nested = useEnterpriseShell();
  if (nested) return <>{children}</>;
  return <EnterpriseShell>{children}</EnterpriseShell>;
}

export function WorkspaceRoute({ children }: { children: ReactNode }) {
  if (!workspaceGrantNavigationEnabled()) {
    return <Navigate to="/dashboard" replace />;
  }
  return <WorkspaceLayout>{children}</WorkspaceLayout>;
}

/** Keeps onboarding behind its existing feature gate without mounting the app shell. */
export function WorkspaceOnboardingRoute({ children }: { children: ReactNode }) {
  if (!workspaceGrantNavigationEnabled()) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}
