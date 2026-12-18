import { useEffect, useState } from "react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { workspaceGrantNavigationEnabled } from "@/utils/enterpriseAccess";
import { getCapabilities } from "./api";
import { pathAllowed, type WorkspaceModule } from "./workspaceConfig";

export function useGrantedModules() {
  const { currentOrganization } = useOrganization();
  const enabled = workspaceGrantNavigationEnabled();
  const [modules, setModules] = useState<WorkspaceModule[] | null>(null);
  const [accessMode, setAccessMode] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !currentOrganization) {
      setModules(null);
      setAccessMode(null);
      return;
    }
    let cancelled = false;
    getCapabilities()
      .then((payload) => {
        if (!cancelled) {
          setAccessMode(payload.access_mode);
          setModules(
            payload.modules.map((module) => ({
              code: module.code,
              name: module.name,
              status: module.status,
              entitled: module.entitled,
            })),
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setModules([]);
          setAccessMode(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, currentOrganization?.id]);

  return { enabled, modules, accessMode };
}

export function calculatorLinkVisible(enabled: boolean, modules: WorkspaceModule[] | null): boolean {
  if (!enabled) return true;
  if (!modules) return false;
  return (
    pathAllowed("/emission-calculator", modules) ||
    pathAllowed("/emission-calculator-epa", modules) ||
    pathAllowed("/emission-calculator-uk", modules) ||
    pathAllowed("/finance-emission", modules)
  );
}
