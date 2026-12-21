import { useOrganization } from "@/contexts/OrganizationContext";
import { isAuthorizedDemoWorkspace } from "@/features/dashboard/banking/demoBankingFixtures";

export function DemoEnvironmentBanner() {
  const { currentOrganization } = useOrganization();
  if (!isAuthorizedDemoWorkspace(currentOrganization)) return null;

  return (
    <div
      className="sticky top-0 z-[100] border-b border-[#D9BC6A] bg-[#FFF8DB] px-4 py-1 text-center text-[11px] font-medium tracking-wide text-[#604C16]"
      role="status"
      aria-label="Demonstration workspace. Synthetic data only."
    >
      Demo workspace · Synthetic data only · Not for official reporting
    </div>
  );
}
