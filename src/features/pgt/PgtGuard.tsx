import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCapabilities } from "@/features/workspace/api";
import { workspaceGrantNavigationEnabled } from "@/utils/enterpriseAccess";
import { pgtFeatureEnabled, pgtNavigationVisible } from "./access";

export function PgtGuard({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "allowed" | "hidden" | "legacy" | "error">("loading");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    if (!pgtFeatureEnabled() || !workspaceGrantNavigationEnabled()) {
      setState("hidden");
      return;
    }
    let cancelled = false;
    getCapabilities()
      .then((capabilities) => {
        if (cancelled) return;
        if (capabilities.access_mode !== "enforced") {
          setState("legacy");
          return;
        }
        const visible = pgtNavigationVisible({
          featureEnabled: true,
          grantNavigation: true,
          accessMode: capabilities.access_mode,
          modules: capabilities.modules,
        });
        setState(visible ? "allowed" : "hidden");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setDetail(error instanceof Error ? error.message : "Access could not be checked.");
        setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "loading") {
    return <p className="p-8 text-sm text-slate-500">Checking Pakistan Green Taxonomy access…</p>;
  }
  if (state === "error") {
    return (
      <div className="mx-auto max-w-lg space-y-3 p-8">
        <h1 className="text-xl font-semibold text-slate-900">Access could not be checked</h1>
        <p className="text-sm text-slate-600">{detail}</p>
      </div>
    );
  }
  if (state !== "allowed") {
    return (
      <div className="mx-auto max-w-lg space-y-3 p-8">
        <h1 className="text-xl font-semibold text-slate-900">Pakistan Green Taxonomy is not enabled</h1>
        <p className="text-sm text-slate-600">
          {state === "legacy"
            ? "Legacy organisation access does not open this module. It requires enforced access, an explicit entitlement, and the isolated feature flag."
            : "This module stays closed unless the organisation is explicitly entitled and the isolated feature flag is on."}
        </p>
        <Link className="text-sm font-medium text-[#0F6E56]" to="/workspace">
          Back to the workspace
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
