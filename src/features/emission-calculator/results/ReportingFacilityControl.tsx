import { WORKSPACE_FACILITY_KEY, tenantStorageKey } from "@/utils/browserTenant";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
    <div className="flex items-center gap-2 text-xs text-[#64748B]">
      <span id="reporting-site-label">Site</span>
      <Select
        value={facilityId || "organization"}
        onValueChange={(value) => {
          sessionStorage.setItem(tenantStorageKey(WORKSPACE_FACILITY_KEY), value);
          onChange(value === "organization" ? null : value);
        }}
      >
        <SelectTrigger
          aria-labelledby="reporting-site-label"
          className="h-8 w-[180px] rounded-lg border-[#E3E8EA] bg-white px-2.5 text-[12px] text-[#14221F] shadow-none focus:ring-0 focus:ring-offset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D9E75]"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="organization">Whole organization</SelectItem>
          {facilities.map((site) => (
            <SelectItem key={site.id} value={site.id}>
              {site.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
