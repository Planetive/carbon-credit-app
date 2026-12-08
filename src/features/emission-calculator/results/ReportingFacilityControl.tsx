import { WORKSPACE_FACILITY_KEY, tenantStorageKey } from "@/utils/browserTenant";

type SiteOption = { id: string; name: string };

export function ReportingFacilityControl({
  facilities,
  facilityId,
  onChange,
}: {
  facilities: SiteOption[];
  facilityId: string | null;
  onChange: (facilityId: string | null) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-slate-600">
      Site
      <select
        aria-label="Reporting site"
        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-sm text-slate-900"
        value={facilityId || "organization"}
        onChange={(event) => {
          const value = event.target.value;
          sessionStorage.setItem(tenantStorageKey(WORKSPACE_FACILITY_KEY), value);
          onChange(value === "organization" ? null : value);
        }}
      >
        <option value="organization">Whole organization</option>
        {facilities.map((site) => (
          <option key={site.id} value={site.id}>
            {site.name}
          </option>
        ))}
      </select>
    </label>
  );
}
