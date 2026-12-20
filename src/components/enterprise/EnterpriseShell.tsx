import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { EnterpriseHeader } from "./EnterpriseHeader";
import { EnterpriseSidebar } from "./EnterpriseSidebar";
import type { NavSection } from "./navConfig";
import { isFocusedCalculatorPath } from "@/features/emission-calculator/workspace/focusedCalculator";

const EnterpriseShellContext = createContext(false);

type EnterpriseChrome = {
  openNav: () => void;
  setHeaderHidden: (hidden: boolean) => void;
};

const EnterpriseChromeContext = createContext<EnterpriseChrome | null>(null);

export function useEnterpriseShell(): boolean {
  return useContext(EnterpriseShellContext);
}

/** Lets the executive dashboard replace the shell bar with its own header controls. */
export function useEnterpriseChrome(): EnterpriseChrome | null {
  return useContext(EnterpriseChromeContext);
}

const COLLAPSE_KEY = "rc.sidebar.collapsed";

const FULL_BLEED_PREFIXES = ["/asset-monitoring", "/reports", "/esg-management", "/ai-advisor"];

type EnterpriseShellProps = {
  children: ReactNode;
  activeSection?: string;
  onSectionChange?: (section: string) => void;
};

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export function EnterpriseShell({ children, activeSection, onSectionChange }: EnterpriseShellProps) {
  const location = useLocation();
  const focusedCalculator = isFocusedCalculatorPath(location.pathname);
  const [collapsed, setCollapsed] = useState(() =>
    isFocusedCalculatorPath(window.location.pathname) ? true : readCollapsed()
  );
  const restoreCollapsed = useRef<boolean | null>(
    isFocusedCalculatorPath(window.location.pathname) ? readCollapsed() : null
  );
  const focusedRef = useRef(isFocusedCalculatorPath(window.location.pathname));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const openNav = useCallback(() => setMobileOpen(true), []);
  const chrome = useMemo(() => ({ openNav, setHeaderHidden }), [openNav]);

  useEffect(() => {
    const sectionFromState = (location.state as { activeSection?: string } | null)?.activeSection;
    if (sectionFromState) {
      onSectionChange?.(sectionFromState);
      return;
    }
    if (location.pathname.startsWith("/bank-portfolio")) {
      onSectionChange?.("portfolio");
    }
  }, [location.state, location.pathname, onSectionChange]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (focusedCalculator === focusedRef.current) return;
    if (focusedCalculator) {
      restoreCollapsed.current = collapsed;
      setCollapsed(true);
    } else if (restoreCollapsed.current != null) {
      setCollapsed(restoreCollapsed.current);
      restoreCollapsed.current = null;
    } else {
      setCollapsed(readCollapsed());
    }
    focusedRef.current = focusedCalculator;
  }, [focusedCalculator, collapsed]);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      if (!focusedRef.current) {
        try {
          localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
        } catch {
          // Private mode can reject storage. The in-memory width still updates.
        }
      }
      return next;
    });
  };

  useEffect(() => {
    const root = document.documentElement;
    const previousHtml = root.style.overflow;
    const previousBody = document.body.style.overflow;
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      root.style.overflow = previousHtml;
      document.body.style.overflow = previousBody;
    };
  }, []);

  const fullBleed = FULL_BLEED_PREFIXES.some((prefix) => location.pathname.startsWith(prefix));
  const calculatorWorkspace = focusedCalculator;
  const changeSection = (section: NavSection) => onSectionChange?.(section);

  return (
    <EnterpriseShellContext.Provider value={true}>
      <EnterpriseChromeContext.Provider value={chrome}>
      <div className="rc-shell fixed inset-0 flex overflow-hidden bg-rc-workspace text-rc-ink">
        <div className="hidden h-full shrink-0 lg:block">
          <EnterpriseSidebar
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
            activeSection={activeSection}
            onSectionChange={changeSection}
          />
        </div>

        {mobileOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-[#102C28]/50"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative flex h-full w-[248px] flex-col shadow-2xl">
              <button
                type="button"
                className="absolute right-2 top-3 z-10 rounded-md p-1 text-white/80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38B58B]"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
              <EnterpriseSidebar
                collapsed={false}
                onToggleCollapsed={() => setMobileOpen(false)}
                showCollapse={false}
                activeSection={activeSection}
                onSectionChange={changeSection}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          {headerHidden ? null : (
            <EnterpriseHeader activeSection={activeSection} onOpenNav={openNav} />
          )}
          <main className={`${calculatorWorkspace ? "ghg-scrollbar" : "custom-scrollbar"} min-h-0 flex-1 overflow-y-auto`}>
            {calculatorWorkspace ? (
              <div className="h-full min-h-0 p-3 sm:p-4">{children}</div>
            ) : fullBleed ? (
              children
            ) : (
              <div className={`mx-auto grid w-full max-w-[1680px] grid-cols-12 ${location.pathname === "/dashboard" ? "gap-4 px-4 py-4 lg:px-6" : location.pathname.startsWith("/pgt-taxonomy") ? "gap-4 px-6 py-6" : "gap-6 px-6 py-6 lg:px-8"}`}>
                <div className="col-span-12 min-w-0">{children}</div>
              </div>
            )}
          </main>
        </div>
      </div>
      </EnterpriseChromeContext.Provider>
    </EnterpriseShellContext.Provider>
  );
}
