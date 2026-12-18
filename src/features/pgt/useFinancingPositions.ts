import { useEffect, useState } from "react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { readSelectedReportingYear, REPORTING_YEAR_EVENT } from "@/features/emission-calculator/results/reportingYear";
import {
  canEditFinancing,
  canWriteFinancingRegister,
  financingRegisterFeatureEnabled,
} from "@/features/financing-register/access";
import { getCapabilities } from "@/features/workspace/api";
import { workspaceGrantNavigationEnabled } from "@/utils/enterpriseAccess";
import { listFinancingPositions } from "./api";
import { matchesFinancingTerms } from "./financingPositions";
import type { FinancingPosition, FinancingPositionQuery } from "./types";

export type PositionLookup = { status: "loading" | "ready" | "error"; items: FinancingPosition[] };
type Result = PositionLookup & { queryKey: string; refreshCount: number };
const EMPTY: PositionLookup = { status: "ready", items: [] };
const LOADING: PositionLookup = { status: "loading", items: [] };

export function useFinancingPositions(query: FinancingPositionQuery | null) {
  const queryKey = query ? JSON.stringify(query) : "";
  const [result, setResult] = useState<Result>();
  const [refreshCount, setRefreshCount] = useState(0);
  useEffect(() => {
    if (!queryKey) return;
    const terms = JSON.parse(queryKey) as FinancingPositionQuery;
    const controller = new AbortController();
    listFinancingPositions(terms, controller.signal).then(({ items }) => {
      if (!controller.signal.aborted) {
        setResult({ queryKey, refreshCount, status: "ready", items: items.filter((item) => matchesFinancingTerms(item, terms)) });
      }
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ queryKey, refreshCount, status: "error", items: [] });
    });
    return () => controller.abort();
  }, [queryKey, refreshCount]);
  const lookup = !queryKey ? EMPTY : result?.queryKey === queryKey && result.refreshCount === refreshCount ? result : LOADING;
  return { ...lookup, refresh: () => setRefreshCount((count) => count + 1) };
}

export function useCanWriteRegister() {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;
  const membershipCanEdit = canEditFinancing({
    role: currentOrganization?.role || "viewer",
    permissions: currentOrganization?.permissions || {},
  });
  const enabled = financingRegisterFeatureEnabled() && workspaceGrantNavigationEnabled();
  const [grantedOrg, setGrantedOrg] = useState<string>();
  useEffect(() => {
    if (!enabled || !orgId || !membershipCanEdit) return;
    let active = true;
    getCapabilities().then((capabilities) => {
      if (active) {
        const allowed = capabilities.organization_id === orgId
          && capabilities.access_mode === "enforced"
          && canWriteFinancingRegister(capabilities.modules);
        setGrantedOrg(allowed ? orgId : undefined);
      }
    }).catch(() => { if (active) setGrantedOrg(undefined); });
    return () => { active = false; };
  }, [enabled, orgId, membershipCanEdit]);
  return !!orgId && enabled && membershipCanEdit && grantedOrg === orgId;
}

export function useWorkspaceReportingYear() {
  const [year, setYear] = useState(readSelectedReportingYear);
  useEffect(() => {
    const sync = () => setYear(readSelectedReportingYear());
    window.addEventListener(REPORTING_YEAR_EVENT, sync);
    return () => window.removeEventListener(REPORTING_YEAR_EVENT, sync);
  }, []);
  return year;
}
