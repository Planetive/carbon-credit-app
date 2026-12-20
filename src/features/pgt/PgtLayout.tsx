import { ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowLeft, Leaf, Plus } from "lucide-react";
import { FieldHint } from "@/features/financing-register/FieldHint";
import { PGT_FIELD_HELP } from "./fieldHelp";
import { PGT_PATH } from "./types";
import { buttonClass, iconClass, quietButtonClass } from "./ui";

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
  if (path.startsWith(`${PGT_PATH}/new`)) {
    return { title: "New assessment", subtitle: "" };
  }
  if (path.includes("/assessments/")) {
    return { title: "Assessment", subtitle: "" };
  }
  return {
    title: "Assessment Register",
    subtitle: "Open assessments, outstanding documentation and technical review for this organisation.",
  };
}

export function isAssessmentWorkspace(path: string): boolean {
  return path.startsWith(`${PGT_PATH}/new`) || path.includes(`${PGT_PATH}/assessments/`);
}

export function PgtLayout({ children }: { children: ReactNode; catalogue?: boolean; portfolio?: boolean }) {
  const path = useLocation().pathname;
  const copy = sectionCopy(path);
  const focused = isAssessmentWorkspace(path);

  if (focused) {
    return (
      <div className="space-y-4 pb-40">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Pakistan Green Taxonomy</p>
            <h1 className="mt-0.5 text-[24px] font-bold leading-tight tracking-[-0.03em] text-[#10221C]">{copy.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Link className={`${quietButtonClass} h-9`} to={PGT_PATH}>
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Back to Assessments
              </Link>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#8A6A2F]">
                Local Pilot — Not Reportable
                <FieldHint label="Local Pilot — Not Reportable" text={PGT_FIELD_HELP.localPilot} />
              </span>
            </div>
          </div>
        </div>
        {children}
      </div>
    );
  }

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
        {path === PGT_PATH ? (
          <NavLink className={`${buttonClass} shrink-0 self-start`} to={`${PGT_PATH}/new`}>
            <Plus className={iconClass} strokeWidth={1.75} aria-hidden />
            New Assessment
          </NavLink>
        ) : null}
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
