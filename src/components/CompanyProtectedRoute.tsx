import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { ReactNode } from 'react';
import { companyRouteAllowed, workspaceGrantNavigationEnabled } from '@/utils/enterpriseAccess';
import { isCompanyUser } from '@/utils/roleUtils';
import { ModuleGuard } from '@/features/workspace/ModuleGuard';

interface CompanyProtectedRouteProps {
  children: ReactNode;
  allowWorkspace?: boolean;
  modulePath?: string;
}

export function CompanyProtectedRoute({ children, allowWorkspace, modulePath }: CompanyProtectedRouteProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (workspaceGrantNavigationEnabled() && allowWorkspace) {
    return <>{children}</>;
  }

  if (workspaceGrantNavigationEnabled() && modulePath) {
    return <ModuleGuard pathname={modulePath}>{children}</ModuleGuard>;
  }

  if (!companyRouteAllowed(isCompanyUser(user), null, "corporate_stationary")) {
    // Redirect non-company users to explore page
    return <Navigate to="/explore" replace />;
  }

  return <>{children}</>;
}

