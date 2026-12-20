import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCapabilities } from "@/features/workspace/api";
import { useOrganization } from "@/contexts/OrganizationContext";
import { workspaceGrantNavigationEnabled } from "@/utils/enterpriseAccess";
import { canEditFinancing, canWriteFinancingRegister, financingRegisterFeatureEnabled, financingRegisterNavigationVisible } from "./access";

export function FinancingRegisterGuard({ children, edit = false }: { children: ReactNode; edit?: boolean }) {
  const { currentOrganization } = useOrganization();
  return <OrganizationFinancingGuard key={currentOrganization?.id} edit={edit}>{children}</OrganizationFinancingGuard>;
}

function OrganizationFinancingGuard({ children, edit }: { children: ReactNode; edit: boolean }) {
  const { currentOrganization } = useOrganization();
  const membershipCanEdit = canEditFinancing({
    role: currentOrganization?.role || "viewer",
    permissions: currentOrganization?.permissions || {},
  });
  const [state, setState] = useState<"loading" | "allowed" | "hidden" | "legacy" | "error">("loading");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    if (!financingRegisterFeatureEnabled() || !workspaceGrantNavigationEnabled()) {
      setState("hidden");
      return;
    }
    let cancelled = false;
    setState("loading");
    getCapabilities()
      .then((capabilities) => {
        if (cancelled) return;
        if (capabilities.access_mode !== "enforced") {
          setState("legacy");
          return;
        }
        const visible = financingRegisterNavigationVisible({
          featureEnabled: true,
          grantNavigation: true,
          accessMode: capabilities.access_mode,
          modules: capabilities.modules,
        });
        const permitted = !edit || (membershipCanEdit && canWriteFinancingRegister(capabilities.modules));
        setState(visible && permitted ? "allowed" : "hidden");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setDetail(error instanceof Error ? error.message : "Access could not be checked.");
        setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [edit, membershipCanEdit, currentOrganization?.id]);

  if (state === "loading") {
    return <p className="p-8 text-sm text-slate-500">Checking financing register access…</p>;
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
        <h1 className="text-xl font-semibold text-slate-900">{edit ? "Facility creation is not available" : "Financing Facility Register is not enabled"}</h1>
        <p className="text-sm text-slate-600">
          {state === "legacy"
            ? "The financing register is not available in this organisation’s current access mode."
            : edit ? "Creating a facility requires edit access to the financing register." : "This organisation does not have access to the financing register."}
        </p>
        <Link className="text-sm font-medium text-[#0F6E56]" to="/workspace">
          Back to the workspace
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
