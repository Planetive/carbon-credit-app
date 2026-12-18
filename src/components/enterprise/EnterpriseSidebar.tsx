import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { fetchMyProfileDual } from "@/api/profileDualRead";
import {
  financingRegisterFeatureEnabled,
  financingRegisterNavigationVisible,
} from "@/features/financing-register/access";
import { pgtFeatureEnabled, pgtNavigationVisible } from "@/features/pgt/access";
import { useGrantedModules } from "@/features/workspace/useGrantedModules";
import UserAccountMenu from "@/components/UserAccountMenu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  GHG_CHILD_ICON,
  buildNavigation,
  isChildActive,
  isItemActive,
  type NavItem,
  type NavSection,
} from "./navConfig";

type EnterpriseSidebarProps = {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  activeSection?: string;
  onSectionChange?: (section: NavSection) => void;
  onNavigate?: () => void;
  showCollapse?: boolean;
};

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38B58B]";

function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 28" className={className} aria-hidden>
      <circle cx="14" cy="14" r="8" fill="#7ED9C4" />
      <circle cx="28" cy="14" r="10" fill="#38B58B" />
      <circle cx="42" cy="14" r="8" fill="#7ED9C4" />
    </svg>
  );
}

export function EnterpriseSidebar({
  collapsed,
  onToggleCollapsed,
  activeSection,
  onSectionChange,
  onNavigate,
  showCollapse = true,
}: EnterpriseSidebarProps) {
  const location = useLocation();
  const { user } = useAuth();
  const { enabled: grantNavigation, modules: grantedModules, accessMode } = useGrantedModules();
  const [userType, setUserType] = useState("corporate");
  const [displayName, setDisplayName] = useState("");
  const [roleLabel, setRoleLabel] = useState("Member");
  const [inventoryOpen, setInventoryOpen] = useState(
    location.pathname.startsWith("/emission-"),
  );

  useEffect(() => {
    if (location.pathname.startsWith("/emission-")) setInventoryOpen(true);
  }, [location.pathname]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchMyProfileDual(user.id)
      .then((data) => {
        if (cancelled) return;
        setUserType(data?.user_type || "corporate");
        if (data?.display_name) setDisplayName(data.display_name);
        else if (user.email) setDisplayName(user.email.split("@")[0]);
        const role = (data as { contact_role?: string } | null)?.contact_role || data?.role;
        if (role) setRoleLabel(role);
      })
      .catch(() => {
        if (!cancelled && user.email) setDisplayName(user.email.split("@")[0]);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const groups = buildNavigation({
    userType,
    email: user?.email,
    grantNavigation,
    grantedModules,
    showPgt: pgtNavigationVisible({
      featureEnabled: pgtFeatureEnabled(),
      grantNavigation,
      accessMode,
      modules: grantedModules,
    }),
    showFinancingRegister: financingRegisterNavigationVisible({
      featureEnabled: financingRegisterFeatureEnabled(),
      grantNavigation,
      accessMode,
      modules: grantedModules,
    }),
  });

  const userInitial = (displayName || "U").charAt(0).toUpperCase();

  const itemClass = (active: boolean) =>
    `group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors duration-150 ${focusRing} ${
      active
        ? "bg-white/10 text-white shadow-[inset_2px_0_0_#38B58B]"
        : "text-[#D5E4DF] hover:bg-white/[0.06] hover:text-white"
    }`;

  return (
    <TooltipProvider delayDuration={200}>
      <div
        className="flex h-full flex-col bg-rc-forest text-white motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out"
        style={{ width: collapsed ? "var(--rc-sidebar-collapsed)" : "var(--rc-sidebar-width)" }}
      >
        <div className={`shrink-0 ${collapsed ? "px-2 py-3" : "px-3.5 pb-3 pt-4"}`}>
          <Link
            to="/dashboard"
            state={{ activeSection: "overview" }}
            onClick={() => {
              onSectionChange?.("overview");
              onNavigate?.();
            }}
            className={`flex items-center rounded-lg ${focusRing} ${collapsed ? "justify-center" : "gap-2.5"}`}
            aria-label="Rethink Carbon, Executive Dashboard"
          >
            <BrandMark className={collapsed ? "h-6 w-9" : "h-7 w-11 shrink-0"} />
            {collapsed ? null : (
              <span className="min-w-0 leading-none">
                <span className="block text-[12px] font-semibold tracking-[0.14em] text-white">RETHINK</span>
                <span className="mt-1 block text-[12px] font-light tracking-[0.2em] text-[#C9DDD6]">CARBON</span>
              </span>
            )}
          </Link>
        </div>

        <nav
          id="enterprise-nav"
          aria-label="Application"
          className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {groups.map((group) => (
            <div key={group.id} className="mb-3">
              {collapsed ? (
                <div className="mx-auto mb-1.5 h-px w-6 bg-white/10" aria-hidden />
              ) : (
                <p className="px-2.5 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8FABA4]">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <SidebarEntry
                    key={item.id}
                    item={item}
                    collapsed={collapsed}
                    active={isItemActive(item, location.pathname, activeSection)}
                    inventoryOpen={inventoryOpen}
                    pathname={location.pathname}
                    itemClass={itemClass}
                    onToggleInventory={() => {
                      if (collapsed) {
                        onToggleCollapsed();
                        setInventoryOpen(true);
                        return;
                      }
                      setInventoryOpen((open) => !open);
                    }}
                    onSectionChange={onSectionChange}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-white/10 p-2">
          {showCollapse ? (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-expanded={!collapsed}
              aria-controls="enterprise-nav"
              className={`${itemClass(false)} ${collapsed ? "justify-center px-0" : ""}`}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
              )}
              {collapsed ? <span className="sr-only">Expand sidebar</span> : <span>Collapse</span>}
            </button>
          ) : null}
          <UserAccountMenu
            side="top"
            align="start"
            trigger={
              <button
                type="button"
                className={`flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left hover:bg-white/[0.06] ${focusRing} ${
                  collapsed ? "justify-center" : ""
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rc-primary text-xs font-semibold text-white">
                  {userInitial}
                </span>
                {collapsed ? null : (
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{displayName || "User"}</span>
                    <span className="block truncate text-xs capitalize text-[#9FB8B2]">{roleLabel}</span>
                  </span>
                )}
                {collapsed ? null : <ChevronDown className="h-4 w-4 shrink-0 text-[#9FB8B2]" />}
              </button>
            }
          />
        </div>
      </div>
    </TooltipProvider>
  );
}

function SidebarEntry({
  item,
  collapsed,
  active,
  inventoryOpen,
  pathname,
  itemClass,
  onToggleInventory,
  onSectionChange,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
  inventoryOpen: boolean;
  pathname: string;
  itemClass: (active: boolean) => string;
  onToggleInventory: () => void;
  onSectionChange?: (section: NavSection) => void;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  if (item.id === "emissions") {
    const button = (
      <button
        type="button"
        onClick={onToggleInventory}
        aria-expanded={inventoryOpen}
        className={`${itemClass(active)} ${collapsed ? "justify-center px-0" : ""}`}
      >
        <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#38B58B]" : "text-[#9FB8B2]"}`} strokeWidth={1.75} />
        {collapsed ? <span className="sr-only">{item.title}</span> : <span className="flex-1">{item.title}</span>}
        {collapsed ? null : (
          <ChevronDown
            className={`h-3.5 w-3.5 text-[#9FB8B2] transition-transform duration-200 ${inventoryOpen ? "rotate-180" : ""}`}
            strokeWidth={1.75}
          />
        )}
      </button>
    );
    return (
      <div>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent side="right">{item.title}</TooltipContent>
          </Tooltip>
        ) : (
          button
        )}
        {!collapsed && inventoryOpen ? (
          <div className="ml-4 mt-0.5 space-y-0.5 border-l border-white/10 pl-2">
            {(item.children || []).map((child) => {
              const ChildIcon = GHG_CHILD_ICON[child.id] || Icon;
              const childActive = isChildActive(child, pathname);
              return (
                <Tooltip key={child.id}>
                  <TooltipTrigger asChild>
                    <Link
                      to={child.path}
                      onClick={onNavigate}
                      aria-current={childActive ? "page" : undefined}
                      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[12.5px] font-medium ${focusRing} ${
                        childActive ? "bg-white/10 text-white" : "text-[#D5E4DF] hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <ChildIcon className="h-3.5 w-3.5 shrink-0 text-[#9FB8B2]" strokeWidth={1.75} />
                      {child.title}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="max-w-[220px] text-xs leading-relaxed">
                    {child.description}
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  const destination = item.section ? "/dashboard" : item.path || "/dashboard";
  const link = (
    <Link
      to={destination}
      state={item.section ? { activeSection: item.section } : undefined}
      onClick={() => {
        if (item.section) onSectionChange?.(item.section);
        onNavigate?.();
      }}
      aria-current={active ? "page" : undefined}
      className={`${itemClass(active)} ${collapsed ? "justify-center px-0" : ""}`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#38B58B]" : "text-[#9FB8B2]"}`} strokeWidth={1.75} />
      {collapsed ? <span className="sr-only">{item.title}</span> : <span className="truncate">{item.title}</span>}
    </Link>
  );

  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.title}</TooltipContent>
    </Tooltip>
  );
}
