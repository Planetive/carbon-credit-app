import { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Leaf, Plus } from "lucide-react";
import { PGT_PATH } from "./types";
import { buttonClass, iconClass } from "./ui";

const SECTIONS = [
  { to: PGT_PATH, label: "Assessment Register", end: true },
  { to: `${PGT_PATH}/portfolio`, label: "Portfolio Analytics", end: false },
  { to: `${PGT_PATH}/catalogue`, label: "Activity Catalogue", end: false },
  { to: `${PGT_PATH}/methodology`, label: "Assessment Methodology", end: false },
] as const;

function sectionCopy(path: string): { title: string; subtitle: string } {
  if (path.startsWith(`${PGT_PATH}/catalogue`)) {
    return {
      title: "Activity Catalogue",
      subtitle: "Browse economic activities, technical screening criteria and environmental safeguards under the Pakistan Green Taxonomy.",
    };
  }
  if (path.startsWith(`${PGT_PATH}/methodology`)) {
    return {
      title: "Assessment Methodology",
      subtitle: "How an assessment proceeds from activity identification through review. Classification remains local-pilot and not reportable.",
    };
  }
  if (path.startsWith(`${PGT_PATH}/portfolio`)) {
    return {
      title: "Portfolio Analytics",
      subtitle: "Internal financing coverage and local-pilot classification analytics. Not reportable.",
    };
  }
  if (path.startsWith(`${PGT_PATH}/new`) || path.includes("/assessments/")) {
    return {
      title: "Pakistan Green Taxonomy",
      subtitle: "Evidence collection and review for a financing facility. Local-pilot proposals, when enabled, are not official and not reportable.",
    };
  }
  return {
    title: "Assessment Register",
    subtitle: "Open assessments, outstanding documentation and technical review for this organisation.",
  };
}

export function PgtLayout({ children }: { children: ReactNode; catalogue?: boolean; portfolio?: boolean }) {
  const path = useLocation().pathname;
  const copy = sectionCopy(path);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Leaf className="mt-0.5 h-6 w-6 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Sustainable Finance & Risk</p>
            <h1 className="mt-0.5 text-[24px] font-bold leading-tight tracking-[-0.03em] text-[#10221C]">{copy.title}</h1>
            <p className="mt-1 max-w-3xl text-[13px] leading-5 text-[#5C6B66]">{copy.subtitle}</p>
          </div>
        </div>
        <NavLink className={`${buttonClass} shrink-0 self-start`} to={`${PGT_PATH}/new`}>
          <Plus className={iconClass} strokeWidth={1.75} aria-hidden />
          New Assessment
        </NavLink>
      </div>
      <nav aria-label="Pakistan Green Taxonomy sections" className="flex flex-wrap gap-1 border-b border-[#E6EBE8]">
        {SECTIONS.map((section) => (
          <NavLink
            key={section.to}
            to={section.to}
            end={section.end}
            className={({ isActive }) =>
              `border-b-2 px-3 py-2 text-[13px] ${
                isActive ? "border-[#1D9E75] font-bold text-[#10221C]" : "border-transparent font-semibold text-[#5C6B66] hover:text-[#10221C]"
              }`
            }
          >
            {section.label}
          </NavLink>
        ))}
      </nav>
      {children}
    </div>
  );
}
