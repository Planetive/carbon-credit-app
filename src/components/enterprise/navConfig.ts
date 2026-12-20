/**
 * Enterprise navigation. Labels and groups are presentation.
 * Routes, section ids, and entitlement checks stay the same as the previous sidebar.
 */

import type { ComponentType } from "react";
import {
  Activity,
  BarChart3,
  Building2,
  Calculator,
  ClipboardCheck,
  Compass,
  Factory,
  FileText,
  FolderOpen,
  Globe2,
  LayoutDashboard,
  Layers,
  Landmark,
  Leaf,
  Settings,
  Shield,
  Sparkles,
} from "lucide-react";
import { pathAllowed, type WorkspaceModule } from "@/features/workspace/workspaceConfig";

export type NavIcon = ComponentType<{ className?: string; strokeWidth?: number }>;

export type NavChild = {
  id: string;
  title: string;
  path: string;
  description: string;
};

export type NavSection = "overview" | "projects" | "portfolio";

export type NavItem = {
  id: string;
  title: string;
  path: string | null;
  icon: NavIcon;
  section?: NavSection;
  children?: NavChild[];
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export type NavContext = {
  userType: string;
  email?: string | null;
  grantNavigation: boolean;
  grantedModules: WorkspaceModule[] | null;
  /** Computed by the caller from entitlement, enforced mode, and the feature flag. */
  showPgt?: boolean;
  /** Financing register under Sustainable Finance, above Pakistan Green Taxonomy. */
  showFinancingRegister?: boolean;
};

/** Same address the previous sidebar excluded from My Portfolio. */
export const PORTFOLIO_RESTRICTED_EMAILS = ["asghar.hayat@marienergies.com.pk"];

const GHG_CHILDREN: NavChild[] = [
  {
    id: "emissions-epa",
    title: "EPA",
    path: "/emission-calculator-epa",
    description: "US EPA emission factors and methodology. Best for US reporting and EPA-aligned disclosures.",
  },
  {
    id: "emissions-uk",
    title: "DEFRA",
    path: "/emission-calculator-uk",
    description: "DEFRA emission factors and methodology. Best for UK and international reporting standards.",
  },
];

function portfolioRestricted(email?: string | null): boolean {
  if (!email) return false;
  return PORTFOLIO_RESTRICTED_EMAILS.includes(email.toLowerCase());
}

function ghgChildren(ctx: NavContext): NavChild[] {
  if (!ctx.grantNavigation) return GHG_CHILDREN;
  if (!ctx.grantedModules) return [];
  return GHG_CHILDREN.filter((child) => pathAllowed(child.path, ctx.grantedModules || []));
}

function operationsEntitled(ctx: NavContext): boolean {
  if (!ctx.grantNavigation || !ctx.grantedModules) return false;
  return ctx.grantedModules.some(
    (module) => module.code === "industrial_operations" && module.entitled && module.status === "active",
  );
}

function isFinancialInstitution(ctx: NavContext): boolean {
  return ctx.userType === "financial_institution";
}

export function buildNavigation(ctx: NavContext): NavGroup[] {
  const children = ghgChildren(ctx);
  const banking = isFinancialInstitution(ctx);
  const showPortfolio = banking && !portfolioRestricted(ctx.email);
  const showMrvAndValueChain = !ctx.grantNavigation;
  const showWorkspace = ctx.grantNavigation;
  const showInventory = !ctx.grantNavigation || children.length > 0;

  const inventoryItem: NavItem | null = showInventory
    ? {
        id: "emissions",
        title: banking ? "Operational GHG Inventory" : "GHG Inventory",
        path: null,
        icon: Calculator,
        children,
      }
    : null;

  const operations: NavItem[] = [
    { id: "projects", title: "Project & Asset Register", path: "/dashboard", icon: FolderOpen, section: "projects" },
  ];
  if (operationsEntitled(ctx)) {
    operations.push({
      id: "operations",
      title: "Operations",
      path: "/workspace/operations",
      icon: Factory,
    });
  }
  if (showMrvAndValueChain) {
    operations.push(
      {
        id: "asset-monitoring",
        title: banking ? "Monitoring & Verification" : "MRV",
        path: "/asset-monitoring",
        icon: Activity,
      },
      { id: "supply-chain-intel", title: "Value Chain Management", path: "/supply-chain-intelligence", icon: Globe2 },
    );
  }

  const reporting: NavItem[] = [
    {
      id: "reports",
      title: banking ? "Sustainability Reporting" : "Reporting & Disclosures",
      path: "/reports",
      icon: BarChart3,
    },
    { id: "intelligence", title: "Rethink Intelligence", path: "/ai-advisor", icon: Sparkles },
    { id: "explore", title: "Explore", path: "/explore", icon: Compass },
  ];
  if (!ctx.grantNavigation) {
    reporting.push({ id: "drafts", title: "Drafts", path: "/drafts", icon: FileText });
  }

  const administration: NavItem[] = [];
  if (showWorkspace) {
    administration.push(
      { id: "workspace", title: "Workspace", path: "/workspace", icon: LayoutDashboard },
      { id: "workspace-setup", title: "Setup", path: "/workspace/onboarding", icon: Sparkles },
      {
        id: "workspace-admin",
        title: banking ? "Organization Settings" : "Organization",
        path: "/workspace/admin",
        icon: Settings,
      },
    );
  }

  if (!banking) {
    const carbon: NavItem[] = [
      { id: "overview", title: "Executive Dashboard", path: "/dashboard", icon: LayoutDashboard, section: "overview" },
    ];
    if (inventoryItem) carbon.push(inventoryItem);
    if (showWorkspace) {
      operations.push(
        { id: "workspace", title: "Workspace", path: "/workspace", icon: LayoutDashboard },
        { id: "workspace-setup", title: "Setup", path: "/workspace/onboarding", icon: Sparkles },
        { id: "workspace-admin", title: "Organization", path: "/workspace/admin", icon: Settings },
      );
    }
    const groups: NavGroup[] = [{ id: "carbon", label: "Carbon Accounting", items: carbon }];
    if (ctx.showFinancingRegister || ctx.showPgt) {
      const sustainableItems: NavItem[] = [];
      if (ctx.showFinancingRegister) {
        sustainableItems.push({
          id: "financing-register",
          title: "Financing Register",
          path: "/financing-register",
          icon: Landmark,
        });
      }
      if (ctx.showPgt) {
        sustainableItems.push({
          id: "pgt-taxonomy",
          title: "Pakistan Green Taxonomy",
          path: "/pgt-taxonomy",
          icon: Leaf,
        });
      }
      groups.push({
        id: "sustainable-finance",
        label: "Sustainable Finance",
        items: sustainableItems,
      });
    }
    groups.push(
      {
        id: "esg",
        label: "ESG & Governance",
        items: [
          { id: "esg-management", title: "ESG Management", path: "/esg-management", icon: Layers },
          { id: "esg-assessment", title: "ESG Assessment", path: "/esg-health-check", icon: ClipboardCheck },
        ],
      },
      { id: "operations", label: "Projects & Operations", items: operations },
      { id: "reporting", label: "Reporting", items: reporting },
    );
    return groups.filter((group) => group.items.length > 0);
  }

  const carbon: NavItem[] = [];
  if (inventoryItem) carbon.push(inventoryItem);
  if (showPortfolio) {
    carbon.push({
      id: "portfolio",
      title: "Portfolio Carbon Accounting",
      path: "/dashboard",
      icon: Building2,
      section: "portfolio",
    });
  }

  const sustainableItems: NavItem[] = [];
  if (ctx.showFinancingRegister) {
    sustainableItems.push({
      id: "financing-register",
      title: "Financing Facility Register",
      path: "/financing-register",
      icon: Landmark,
    });
  }
  if (ctx.showPgt) {
    sustainableItems.push({
      id: "pgt-taxonomy",
      title: "Pakistan Green Taxonomy",
      path: "/pgt-taxonomy",
      icon: Leaf,
    });
  }
  if (showPortfolio) {
    sustainableItems.push({
      id: "climate-risk",
      title: "Climate Risk Analysis",
      path: "/scenario-building",
      icon: Shield,
    });
  }

  const groups: NavGroup[] = [
    {
      id: "overview",
      label: "Management Overview",
      items: [{ id: "overview", title: "Executive Dashboard", path: "/dashboard", icon: LayoutDashboard, section: "overview" }],
    },
    { id: "carbon", label: "Carbon Accounting", items: carbon },
  ];
  if (sustainableItems.length > 0) {
    groups.push({
      id: "sustainable-finance",
      label: "Sustainable Finance & Risk",
      items: sustainableItems,
    });
  }
  groups.push(
    {
      id: "esg",
      label: "ESG & Governance",
      items: [
        { id: "esg-management", title: "ESG Management", path: "/esg-management", icon: Layers },
        { id: "esg-assessment", title: "ESG Readiness Assessment", path: "/esg-health-check", icon: ClipboardCheck },
      ],
    },
    { id: "operations", label: "Projects & Operations", items: operations },
    { id: "reporting", label: "Reporting & Disclosures", items: reporting },
  );
  if (administration.length > 0) {
    groups.push({ id: "administration", label: "Administration", items: administration });
  }
  return groups.filter((group) => group.items.length > 0);
}

const EMISSION_ROUTES = [
  "/emission-calculator",
  "/emission-calculator-uk",
  "/emission-calculator-epa",
  "/emission-results",
  "/emission-history",
];

export function isEmissionRoute(pathname: string): boolean {
  return EMISSION_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}-`) || pathname.startsWith(`${route}/`));
}

export function isItemActive(item: NavItem, pathname: string, activeSection?: string): boolean {
  if (item.id === "portfolio") {
    return (pathname === "/dashboard" && activeSection === "portfolio") || pathname.startsWith("/bank-portfolio");
  }
  if (item.id === "projects") {
    return pathname === "/dashboard" && activeSection === "projects";
  }
  if (item.id === "overview") {
    return pathname === "/dashboard" && (!activeSection || activeSection === "overview");
  }
  if (item.id === "esg-management") return pathname.startsWith("/esg-management");
  if (item.id === "esg-assessment") {
    return pathname === "/esg-health-check" || pathname.startsWith("/esg-results");
  }
  if (item.id === "emissions") return isEmissionRoute(pathname);
  if (item.id === "asset-monitoring") return pathname.startsWith("/asset-monitoring");
  if (item.id === "supply-chain-intel") return pathname.startsWith("/supply-chain-intelligence");
  if (item.id === "operations") return pathname.startsWith("/workspace/operations");
  if (item.id === "workspace") return pathname === "/workspace";
  if (item.id === "workspace-setup") return pathname.startsWith("/workspace/onboarding");
  if (item.id === "workspace-admin") return pathname.startsWith("/workspace/admin");
  if (item.id === "financing-register") return pathname.startsWith("/financing-register");
  if (item.id === "pgt-taxonomy") return pathname.startsWith("/pgt-taxonomy");
  if (item.id === "climate-risk") {
    return pathname.startsWith("/scenario-building") || pathname.startsWith("/climate-risk-results");
  }
  if (item.id === "explore") return pathname.startsWith("/explore");
  if (item.id === "intelligence") return pathname.startsWith("/ai-advisor");
  if (item.path) return pathname === item.path;
  return false;
}

export function isChildActive(child: NavChild, pathname: string): boolean {
  return pathname === child.path;
}

function titleCaseSegment(segment: string): string {
  return segment
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function buildBreadcrumbs(
  pathname: string,
  activeSection?: string,
  userType = "corporate",
): { label: string; href?: string }[] {
  if (pathname === "/dashboard" || pathname === "/") {
    if (activeSection === "portfolio") {
      return [
        { label: "Executive Dashboard", href: "/dashboard" },
        { label: "Portfolio Carbon Accounting" },
      ];
    }
    if (activeSection === "projects") {
      return [
        { label: "Executive Dashboard", href: "/dashboard" },
        { label: "Project & Asset Register" },
      ];
    }
    return [{ label: "Executive Dashboard" }];
  }

  const banking = userType === "financial_institution";
  const groups = buildNavigation({
    userType,
    grantNavigation: true,
    grantedModules: [
      { code: "industrial_operations", status: "active", entitled: true },
      { code: "corporate_stationary", status: "active", entitled: true },
      { code: "pcaf_financed", status: "active", entitled: true },
    ],
  });
  for (const group of groups) {
    for (const item of group.items) {
      if (item.children?.some((child) => isChildActive(child, pathname)) || isItemActive(item, pathname, activeSection)) {
        const child = item.children?.find((entry) => isChildActive(entry, pathname));
        const crumbs = [{ label: group.label }, { label: item.title, href: item.path || undefined }];
        if (child) crumbs.push({ label: child.title });
        return crumbs;
      }
    }
  }

  if (pathname.startsWith("/financing-register")) {
    const tail =
      pathname === "/financing-register"
        ? "Register"
        : pathname.endsWith("/new")
          ? "New facility"
          : "Facility";
    return [
      { label: banking ? "Sustainable Finance & Risk" : "Sustainable Finance" },
      { label: banking ? "Financing Facility Register" : "Financing Register", href: "/financing-register" },
      { label: tail },
    ];
  }
  if (pathname.startsWith("/pgt-taxonomy")) {
    const tail =
      pathname === "/pgt-taxonomy"
        ? "Assessment Register"
        : pathname.startsWith("/pgt-taxonomy/portfolio")
          ? "Portfolio Analytics"
          : pathname.startsWith("/pgt-taxonomy/catalogue")
            ? "Activity Catalogue"
            : pathname.startsWith("/pgt-taxonomy/methodology")
              ? "Assessment Methodology"
              : pathname.endsWith("/new")
                ? "New Assessment"
                : "Assessment";
    return [
      { label: banking ? "Sustainable Finance & Risk" : "Sustainable Finance" },
      { label: "Pakistan Green Taxonomy", href: "/pgt-taxonomy" },
      { label: tail },
    ];
  }
  if (pathname.startsWith("/finance-emission")) {
    return [{ label: "Carbon Accounting" }, { label: banking ? "Portfolio Carbon Accounting" : "PCAF Accounting", href: "/bank-portfolio" }, { label: "Financed emissions" }];
  }
  if (pathname.startsWith("/scenario-building") || pathname.startsWith("/climate-risk-results")) {
    return [
      { label: banking ? "Sustainable Finance & Risk" : "Carbon Accounting" },
      { label: "Climate Risk Analysis", href: "/scenario-building" },
    ];
  }
  if (pathname.startsWith("/emission-results") || pathname.startsWith("/emission-history") || pathname.startsWith("/emission-calculator")) {
    return [{ label: "Carbon Accounting" }, { label: banking ? "Operational GHG Inventory" : "GHG Inventory" }];
  }

  const parts = pathname.split("/").filter(Boolean);
  return parts.map((part, index) => ({
    label: titleCaseSegment(part),
    href: index < parts.length - 1 ? `/${parts.slice(0, index + 1).join("/")}` : undefined,
  }));
}

export const GHG_CHILD_ICON: Record<string, NavIcon> = {
  "emissions-epa": Leaf,
  "emissions-uk": Building2,
};
