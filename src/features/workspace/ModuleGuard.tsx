import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { workspaceGrantNavigationEnabled } from "@/utils/enterpriseAccess";
import { getCapabilities } from "./api";
import { pathAllowed } from "./workspaceConfig";

export function ModuleGuard({ pathname, children }: { pathname: string; children: ReactNode }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (!workspaceGrantNavigationEnabled()) {
      setAllowed(true);
      return;
    }
    let cancelled = false;
    getCapabilities()
      .then((capabilities) => {
        if (!cancelled) setAllowed(pathAllowed(pathname, capabilities.modules));
      })
      .catch(() => {
        if (!cancelled) setAllowed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  if (!workspaceGrantNavigationEnabled()) return <>{children}</>;
  if (allowed === null) {
    return <p className="p-8 text-sm text-muted-foreground">Checking access…</p>;
  }
  if (!allowed) {
    return (
      <div className="mx-auto max-w-lg space-y-3 p-8">
        <h1 className="text-xl font-semibold">This calculator is not enabled</h1>
        <p className="text-sm text-muted-foreground">
          Your organization can open a calculator only after it has been authorized. A questionnaire answer does not open it.
        </p>
        <Link className="text-sm font-medium text-primary" to="/workspace">
          Back to the workspace
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
