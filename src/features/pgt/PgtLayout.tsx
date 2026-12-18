import { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { BookOpen, FileText, Layers, Leaf, PieChart, Plus } from "lucide-react";
import { PGT_PATH } from "./types";
import { buttonClass, iconClass, quietButtonClass } from "./ui";

type LayoutMode = { children: ReactNode; catalogue?: boolean; portfolio?: boolean };

export function PgtLayout({ children, catalogue = false, portfolio = false }: LayoutMode) {
  const path = useLocation().pathname;
  const onRegister = path === PGT_PATH;
  const title = catalogue ? "Activity Catalogue" : portfolio ? "Portfolio Overview" : "Pakistan Green Taxonomy";
  const subtitle = catalogue
    ? "Official listed activities. This library does not assign Green, Amber, or Red."
    : portfolio
      ? "Internal financing and local-pilot classification analytics. Not reportable."
      : "Evidence collection and review. Local-pilot proposals, when enabled, are not official and not reportable.";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Leaf className="mt-1 h-7 w-7 shrink-0 text-[#1D9E75]" strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#1D9E75]">Sustainable Finance</p>
            <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-[-0.03em] text-[#10221C]">{title}</h1>
            <p className="mt-1 text-[14px] leading-6 text-[#5C6B66]">{subtitle}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {!onRegister ? (
            <NavLink className={quietButtonClass} to={PGT_PATH} end>
              <FileText className={iconClass} strokeWidth={1.75} aria-hidden />
              Register
            </NavLink>
          ) : null}
          <NavLink className={quietButtonClass} to={`${PGT_PATH}/portfolio`}>
            <PieChart className={iconClass} strokeWidth={1.75} aria-hidden />
            Portfolio
          </NavLink>
          {!catalogue ? (
            <NavLink className={quietButtonClass} to={`${PGT_PATH}/catalogue`}>
              <Layers className={iconClass} strokeWidth={1.75} aria-hidden />
              Catalogue
            </NavLink>
          ) : null}
          <NavLink className={quietButtonClass} to={`${PGT_PATH}/catalogue#methodology`}>
            <BookOpen className={iconClass} strokeWidth={1.75} aria-hidden />
            Methodology
          </NavLink>
          <NavLink className={buttonClass} to={`${PGT_PATH}/new`}>
            <Plus className={iconClass} strokeWidth={1.75} aria-hidden />
            {onRegister || portfolio || catalogue ? "New Assessment" : "New draft"}
          </NavLink>
        </div>
      </div>
      {children}
    </div>
  );
}
