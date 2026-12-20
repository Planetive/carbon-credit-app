import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { readSelectedFacilityId } from "@/utils/browserTenant";
import type { LucideIcon } from "lucide-react";
import { 
  ArrowLeft, 
  ArrowRight, 
  ChevronDown, 
  ChevronRight,
  Factory,
  Zap,
  Thermometer,
  Flame,
  Truck,
  Car,
  Wind,
  Snowflake,
  Building2,
  HandCoins,
  X,
  Info,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useToast } from "@/hooks/use-toast";
import { EmissionData } from "@/components/emissions/shared/types";
import { loadEpaIpccResults, type EpaIpccResultsData } from "@/lib/epaIpccResults";
import { buildEpaSidebarDisplay } from "./epaSidebarTotals";
import { readSelectedReportingYear } from "@/features/emission-calculator/results/reportingYear";
import { useReportingYearSync } from "@/components/enterprise/ReportingPeriodControl";
import {
  CalculationWorkspace,
  CalculatorNavFrame,
  CategoryNavButton,
  GhgCalculatorLayout,
  ScopeNavButton,
} from "@/features/emission-calculator/workspace/GhgCalculatorWorkspace";
import { buildEpaInventorySummary } from "@/features/emission-calculator/workspace/inventorySummary";
import { Scope3CalculationBridge } from "@/features/emission-calculator/workspace/Scope3CalculationBridge";
import {
  blockEpaCompanySnapshot,
  blockEpaWizardHandoff,
} from "./epaCompanyHandoff";
import {
  loadCalculatorPreferences,
  saveCalculatorPreferences,
} from "@/integrations/supabase/calculatorPreferencesClient";
import { PurchasedHeatSteam } from "@/features/emission-calculator/scope2/components/PurchasedHeatSteam";
import ElectricityEmissions from "@/components/emissions/scope2/ElectricityEmissions";
import Scope3Section from "@/features/emission-calculator/scope3/Scope3Section";
import LCAQuestionnaire from "@/components/emissions/LCAQuestionnaire";
import { SourceScreeningPanel } from "@/features/emission-calculator/scope1/activity-based/components/SourceScreeningPanel";
import { StationaryCombustionSection } from "@/features/emission-calculator/scope1/activity-based/components/StationaryCombustionSection";
import { VehiclesMobileSection } from "@/features/emission-calculator/scope1/activity-based/components/VehiclesMobileSection";
import { LeaksReleasesSection } from "@/features/emission-calculator/scope1/activity-based/components/LeaksReleasesSection";
import { IndustrialOtherSection } from "@/features/emission-calculator/scope1/activity-based/components/IndustrialOtherSection";
import {
  DEFAULT_SCOPE1_SCREENING,
  type Scope1ScreeningState,
} from "@/features/emission-calculator/scope1/activity-based/types";
import {
  loadScope1Screening,
  loadScope1ScreeningResolved,
  saveScope1ScreeningResolved,
  inventoryHasUnresolvedSources,
  isScreeningFullyAnswered,
  markGroupCalculated,
} from "@/features/emission-calculator/scope1/activity-based/screeningStorage";
import { isGroupVisible } from "@/features/emission-calculator/scope1/activity-based/components/SourceScreeningPanel";
import type { Scope1ActivityGroupId } from "@/features/emission-calculator/scope1/activity-based/types";

/** Activity-based Scope 1 nav (methodology sheet names removed from user navigation). */
type Scope1GroupId = "activity";

type EpaSidebarCategory = {
  id: string;
  title: string;
  icon: LucideIcon;
  description: string;
  group?: Scope1GroupId | "upstream" | "downstream";
  comingSoon?: boolean;
};

const SCOPE1_NAV_GROUPS: { id: Scope1GroupId; label: string; headerClass: string }[] = [
  {
    id: "activity",
    label: "Direct emission sources",
    headerClass: "text-[#0F6E56]/90 hover:bg-[#EAF7F1]/50",
  },
];

const SCOPE1_CATEGORY_TO_ACTIVITY: Record<string, Scope1ActivityGroupId | null> = {
  scope1Screening: null,
  stationaryCombustion: "stationary",
  vehiclesMobile: "vehicles_mobile",
  leaksReleases: "leaks_releases",
  industrialOther: "industrial_other",
};

const EPA_SCOPE1_CATEGORIES: EpaSidebarCategory[] = [
  {
    id: "scope1Screening",
    title: "Emission Source Applicability",
    icon: Info,
    description: "Which Scope 1 sources apply to your organization",
    group: "activity",
  },
  {
    id: "stationaryCombustion",
    title: "Stationary Combustion",
    icon: Flame,
    description: "Fuel burned in generators, boilers, heaters, furnaces, and cooking equipment",
    group: "activity",
  },
  {
    id: "vehiclesMobile",
    title: "Mobile Combustion",
    icon: Car,
    description: "Fuel burned in company vehicles and mobile equipment",
    group: "activity",
  },
  {
    id: "leaksReleases",
    title: "Fugitive Emissions",
    icon: Snowflake,
    description: "GHGs from cooling equipment and other gas-containing systems",
    group: "activity",
  },
  {
    id: "industrialOther",
    title: "Industrial and Other Direct",
    icon: Factory,
    description: "Flaring, venting, process and other direct sources",
    group: "activity",
  },
];

const EmissionCalculatorEPA = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentOrganization, loading: organizationLoading } = useOrganization();
  const [reportingYear, setReportingYear] = useState(readSelectedReportingYear);
  useReportingYearSync(setReportingYear);
  const { toast } = useToast();
  const defaultManualCategory = "scope1Screening";

  const [activeScope, setActiveScope] = useState("scope1");
  const [activeCategory, setActiveCategory] = useState(defaultManualCategory);
  const [scope1Screening, setScope1Screening] =
    useState<Scope1ScreeningState>(DEFAULT_SCOPE1_SCREENING);
  const [resetKey, setResetKey] = useState(0);
  const [hasWizardContext, setHasWizardContext] = useState(false);
  const [wizardMode, setWizardMode] = useState<"finance" | "facilitated">("finance");
  const [companyContext, setCompanyContext] = useState<{
    counterpartyId: string;
    returnUrl: string;
    timestamp: number;
  } | null>(null);
  const [expandedScopes, setExpandedScopes] = useState<{ [key: string]: boolean }>({
    scope1: true,
    scope2: true,
    scope3: true,
  });
  const [scope3GroupsExpanded, setScope3GroupsExpanded] = useState<{ upstream: boolean; downstream: boolean }>({
    upstream: false,
    downstream: false,
  });
  const [scope1GroupsExpanded, setScope1GroupsExpanded] = useState<Record<Scope1GroupId, boolean>>({
    activity: true,
  });
  const [initialQuestionnaireCompleted, setInitialQuestionnaireCompleted] = useState(false);
  const [calculationMode, setCalculationMode] = useState<"lca" | "manual" | null>(null);
  const [showSwitchToLCADialog, setShowSwitchToLCADialog] = useState(false);
  const [loadingPreferences, setLoadingPreferences] = useState(true);
  const [emissionData, setEmissionData] = useState<EmissionData>({
    scope1: {
      fuel: [],
      refrigerant: [],
      passengerVehicle: [],
      deliveryVehicle: [],
    },
    scope2: [],
    scope3: [],
  });
  const [mobileFuelRows, setMobileFuelRows] = useState<Array<{ emissions?: number }>>([]);
  const [onRoadGasolineRows, setOnRoadGasolineRows] = useState<Array<{ emissions?: number }>>([]);
  const [onRoadDieselAltFuelRows, setOnRoadDieselAltFuelRows] = useState<Array<{ emissions?: number }>>([]);
  const [nonRoadVehicleRows, setNonRoadVehicleRows] = useState<Array<{ emissions?: number }>>([]);
  const [scope1HeatSteamRows, setScope1HeatSteamRows] = useState<Array<{ emissions?: number }>>([]);
  const [ipccScope1Totals, setIpccScope1Totals] = useState<Record<string, number>>({});
  const [companyInventoryNotice, setCompanyInventoryNotice] = useState<string | null>(null);
  const [reportResults, setReportResults] = useState<EpaIpccResultsData | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    // Instant local cache, then merge DB answers once available.
    setScope1Screening(loadScope1Screening(user.id));
    void loadScope1ScreeningResolved(user.id, companyContext?.counterpartyId).then(
      setScope1Screening
    );
  }, [user?.id, companyContext?.counterpartyId]);

  const sidebarDisplay = buildEpaSidebarDisplay(reportResults, reportError);

  const markScope1ScreeningCalculated = (groupId: Scope1ActivityGroupId) => {
    setScope1Screening((prev) => {
      const next = markGroupCalculated(prev, groupId);
      if (next === prev) return prev;
      if (user?.id) {
        saveScope1ScreeningResolved(user.id, next, companyContext?.counterpartyId);
      }
      return next;
    });
  };

  // Handlers for Scope 1 fuel and Scope 2 electricity
  const handleFuelDataChange = (data: any[]) => {
    setEmissionData((prev) => ({
      ...prev,
      scope1: { ...prev.scope1, fuel: data },
    }));
    if (data.some((r) => (r.emissions || 0) > 0)) {
      markScope1ScreeningCalculated("stationary");
    }
  };

  const handleElectricityDataChange = (total: number) => {
    setEmissionData((prev) => {
      const existing = (prev.scope2 as any[]).find((item: any) => item.id === "electricity-total");
      if (existing && Number(existing.emissions) === Number(total)) return prev;
      return {
        ...prev,
        scope2: [
          ...(prev.scope2 as any[]).filter((item: any) => item.id !== "electricity-total"),
          { id: "electricity-total", emissions: total },
        ] as any,
      };
    });
  };

  const handleMobileFuelDataChange = (rows: Array<{ emissions?: number }>) => {
    const liveTotal = rows.reduce((s, r) => s + (r.emissions || 0), 0);
    // Unified vehicles form reports one assembled activity total. When live input exists,
    // park it in mobileFuelRows and clear sheet buckets so sidebar does not double-count.
    setMobileFuelRows(rows);
    if (liveTotal > 0) {
      setOnRoadGasolineRows([]);
      setOnRoadDieselAltFuelRows([]);
      setNonRoadVehicleRows([]);
      markScope1ScreeningCalculated("vehicles_mobile");
    }
  };

  const handleOnRoadGasolineDataChange = (rows: Array<{ emissions?: number }>) => {
    setOnRoadGasolineRows(rows);
  };

  const handleOnRoadDieselAltFuelDataChange = (rows: Array<{ emissions?: number }>) => {
    setOnRoadDieselAltFuelRows(rows);
  };

  const handleNonRoadVehicleDataChange = (rows: Array<{ emissions?: number }>) => {
    setNonRoadVehicleRows(rows);
  };

  const handleScope1HeatSteamDataChange = (data: Array<{ emissions?: number }>) => {
    setScope1HeatSteamRows(data);
  };

  const handleRefrigerantDataChange = (data: Array<{ emissions?: number }>) => {
    setEmissionData((prev) => ({
      ...prev,
      scope1: {
        ...prev.scope1,
        refrigerant: data.map((row, index) => ({
          id: prev.scope1.refrigerant[index]?.id ?? `uk-refrigerant-${index}`,
          emissions: row.emissions,
          isExisting: prev.scope1.refrigerant[index]?.isExisting,
        })),
      },
    }));
    if (data.some((r) => (r.emissions || 0) > 0)) {
      markScope1ScreeningCalculated("leaks_releases");
    }
  };

  const handleHeatSteamTotalChange = (total: number) => {
    setEmissionData((prev) => {
      const existing = (prev.scope2 as any[]).find((item: any) => item.id === "heat-total");
      if (existing && Number(existing.emissions) === Number(total)) return prev;
      return {
        ...prev,
        scope2: [
          ...(prev.scope2 as any[]).filter((item: any) => item.id !== "heat-total"),
          { id: "heat-total", emissions: total },
        ] as any,
      };
    });
  };

  /**
   * Re-read entry tables and push Scope 1/2 into sidebar cards.
   * Call after delete/save so totals stay live without a full page reload.
   * No schema change required — activity groups are a UI map over existing tables.
   */
  const refreshSummaryFromDb = useCallback(
    async (opts?: { seedScope3IfEmpty?: boolean }) => {
      if (!user?.id || organizationLoading) return;
      if (!currentOrganization?.id) {
        setReportResults(null);
        setReportError("An organization is required before emissions can be shown.");
        return;
      }

      try {
        const results = await loadEpaIpccResults(user.id, {
          organizationId: currentOrganization.id,
          counterpartyId: companyContext?.counterpartyId,
          reportingYear,
          facilityId: readSelectedFacilityId(),
        });
        setReportResults(results);
        setReportError(null);
        const electricityTotal = Number(
          (results.scope2.find((r) => r.key === "electricity")?.value ?? 0).toFixed(6)
        );
        const heatVerified = results.heatSteamVerified;
        const heatTotal = Number(
          (heatVerified
            ? heatVerified.status === "unavailable"
              ? 0
              : heatVerified.totalKgCo2e
            : (results.scope2.find((r) => r.key === "heatsteam")?.value ?? 0)
          ).toFixed(6)
        );
        const refrigerantTotal = Number(
          (results.scope1.find((r) => r.key === "uk_refrigerant")?.value ?? 0).toFixed(6)
        );
        const fuelTotal = Number(
          (results.scope1.find((r) => r.key === "fuel")?.value ?? 0).toFixed(6)
        );
        const heatSteamS1 = Number(
          (results.scope1.find((r) => r.key === "heatsteam")?.value ?? 0).toFixed(6)
        );
        const mobileTotal = Number(
          (results.scope1.find((r) => r.key === "mobile")?.value ?? 0).toFixed(6)
        );
        const onRoadGas = Number(
          (results.scope1.find((r) => r.key === "onroad_gas")?.value ?? 0).toFixed(6)
        );
        const onRoadDiesel = Number(
          (results.scope1.find((r) => r.key === "onroad_diesel")?.value ?? 0).toFixed(6)
        );
        const nonRoad = Number(
          (results.scope1.find((r) => r.key === "nonroad")?.value ?? 0).toFixed(6)
        );
        const kg = (key: string) =>
          Number((results.scope1.find((r) => r.key === key)?.value ?? 0).toFixed(6));

        setMobileFuelRows(mobileTotal > 0 ? [{ emissions: mobileTotal }] : []);
        setOnRoadGasolineRows(onRoadGas > 0 ? [{ emissions: onRoadGas }] : []);
        setOnRoadDieselAltFuelRows(onRoadDiesel > 0 ? [{ emissions: onRoadDiesel }] : []);
        setNonRoadVehicleRows(nonRoad > 0 ? [{ emissions: nonRoad }] : []);
        setScope1HeatSteamRows(heatSteamS1 > 0 ? [{ emissions: heatSteamS1 }] : []);
        setIpccScope1Totals({
          flaring: kg("flaring"),
          venting: kg("venting"),
          vehicularCarbonFootprints: kg("vehicular"),
          kitchenFootprints: kg("kitchen"),
          powerFuelConsumption: kg("power"),
          heatingFootprints: kg("heating"),
        });

        const scope3CategoryByKey: Record<string, string> = {
          purchased_goods: "purchased_goods_services",
          capital_goods: "capital_goods",
          fuel_energy: "fuel_energy_activities",
          upstream_transport: "upstream_transportation",
          waste: "waste_generated",
          business_travel: "business_travel",
          employee_commuting: "employee_commuting",
          investments: "investments",
          facilitated: "facilitated_emissions",
          downstream_transport: "downstream_transportation",
          end_of_life: "end_of_life_treatment",
          processing_sold: "processing_use_of_sold_products",
          use_of_sold: "processing_use_of_sold_products",
        };

        const hydratedScope3 = results.scope3
          .filter((r) => r.value > 0)
          .map((r) => ({
            id: `scope3-${r.key}`,
            category: scope3CategoryByKey[r.key] ?? r.key,
            emissions: r.value,
          })) as any[];

        setEmissionData((prev) => ({
          ...prev,
          scope1: {
            ...prev.scope1,
            // Always mirror DB (including zero after full delete).
            fuel:
              fuelTotal > 0
                ? [{ id: "fuel-hydrated", emissions: fuelTotal, isExisting: true } as any]
                : [],
            refrigerant:
              refrigerantTotal > 0
                ? [
                    {
                      id: "uk-refrigerant-hydrated",
                      emissions: refrigerantTotal,
                      isExisting: true,
                    } as any,
                  ]
                : [],
          },
          scope2: [
            ...prev.scope2.filter(
              (item: any) => item.id !== "electricity-total" && item.id !== "heat-total"
            ),
            { id: "electricity-total", emissions: electricityTotal },
            { id: "heat-total", emissions: heatTotal },
          ] as any,
          scope3:
            opts?.seedScope3IfEmpty && prev.scope3.length === 0
              ? hydratedScope3
              : prev.scope3,
        }));
      } catch (e) {
        console.warn("Failed to refresh EPA summary totals:", e);
        setReportResults(null);
        setReportError(
          e instanceof Error && e.message
            ? e.message
            : "EPA totals could not be loaded. This is not a zero inventory."
        );
      }
    },
    [user?.id, companyContext, organizationLoading, currentOrganization?.id, reportingYear]
  );

  // Initial hydrate so Scope cards show saved totals immediately.
  useEffect(() => {
    if (!user?.id || organizationLoading) return;
    void refreshSummaryFromDb({ seedScope3IfEmpty: true });
  }, [user?.id, organizationLoading, refreshSummaryFromDb]);

  // Session totals are kilograms and are not a complete company inventory.
  // Do not write them to company_emissions. Stationary activity saves are separate.
  const refuseCompanyInventorySave = () => {
    const decision = blockEpaCompanySnapshot();
    setCompanyInventoryNotice(decision.message);
    toast({
      title: "Company inventory not saved",
      description: decision.message,
    });
    return decision;
  };

  // Load LCA preferences
  useEffect(() => {
    const loadLCAPreferences = async () => {
      if (!user) {
        setLoadingPreferences(false);
        return;
      }

      try {
        const data = await loadCalculatorPreferences(user.id);
        if (data?.initial_questionnaire_completed) {
          setInitialQuestionnaireCompleted(true);
          if (data.calculation_mode === "lca" || data.calculation_mode === "manual") {
            setCalculationMode(data.calculation_mode);
          } else {
            setCalculationMode(data.has_lca_data ? "lca" : "manual");
          }
        }
      } catch (error) {
        console.error("Error loading LCA preferences (EPA):", error);
      } finally {
        setLoadingPreferences(false);
      }
    };

    loadLCAPreferences();
  }, [user]);

  // Save LCA preferences
  const saveLCAPreferences = async (hasLCA: boolean, mode: "lca" | "manual") => {
    if (!user) return;

    try {
      await saveCalculatorPreferences(user.id, {
        has_lca_data: hasLCA,
        calculation_mode: mode,
        initial_questionnaire_completed: true,
      });
    } catch (error) {
      console.error("Error saving LCA preferences (EPA):", error);
      toast({
        title: "Error",
        description: "Failed to save preferences. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Detect wizard context
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromWizard = params.get("from") === "wizard";
      const modeParam = params.get("mode");
      const counterpartyId = params.get("counterpartyId");
      const saved = sessionStorage.getItem("esgWizardState");

      if (fromWizard && saved) {
        const parsed = JSON.parse(saved);
        const recentEnough = typeof parsed?.ts === "number" ? Date.now() - parsed.ts < 1000 * 60 * 30 : true;
        if (recentEnough) {
          setHasWizardContext(true);
          if (modeParam === "finance" || modeParam === "facilitated") {
            setWizardMode(modeParam);
          } else if (parsed?.mode) {
            setWizardMode(parsed.mode);
          }

          resetCalculatorState();

          const resolvedCounterpartyId =
            counterpartyId || parsed?.counterpartyId || parsed?.formData?.counterpartyId;
          if (resolvedCounterpartyId) {
            setCompanyContext({
              counterpartyId: resolvedCounterpartyId,
              returnUrl: "/finance-emission",
              timestamp: Date.now(),
            });
          }
        } else {
          setHasWizardContext(false);
          resetCalculatorState();
        }
      } else {
        setHasWizardContext(false);
        resetCalculatorState();
      }
    } catch {
      setHasWizardContext(false);
      resetCalculatorState();
    }
  }, []);

  // Detect company context (same logic as main calculator)
  useEffect(() => {
    try {
      const companyContextData = sessionStorage.getItem("companyEmissionsContext");
      if (companyContextData) {
        const parsed = JSON.parse(companyContextData);
        const recentEnough = Date.now() - parsed.timestamp < 1000 * 60 * 30;
        if (recentEnough) {
          setCompanyContext(parsed);
        } else {
          sessionStorage.removeItem("companyEmissionsContext");
          resetCalculatorState();
        }
      } else {
        const urlParams = new URLSearchParams(window.location.search);
        const fromWizard = urlParams.get("from") === "wizard";
        const counterpartyId = urlParams.get("counterpartyId");
        if (fromWizard) {
          // Wizard flow context is handled by the wizard-context effect.
          return;
        }

        if (counterpartyId && !fromWizard) {
          setCompanyContext({
            counterpartyId,
            returnUrl: "/bank-portfolio",
            timestamp: Date.now(),
          });
        } else if (!counterpartyId) {
          resetCalculatorState();
          setCompanyContext(null);
        }
      }
    } catch (error) {
      console.error("Error parsing company context (EPA):", error);
      resetCalculatorState();
    }
  }, []);

  const resetCalculatorState = () => {
    const blankEmissionData: EmissionData = {
      scope1: {
        fuel: [],
        refrigerant: [],
        passengerVehicle: [],
        deliveryVehicle: [],
      },
      scope2: [],
      scope3: [],
    };

    setEmissionData(blankEmissionData);
    setIpccScope1Totals({});
    setActiveScope("scope1");
    setActiveCategory(defaultManualCategory);
    setResetKey((prev) => prev + 1);

    toast({
      title: "Calculator Reset",
      description: "Starting with fresh EPA calculations",
    });
  };

  const handleIpccScope1TotalChange = (categoryId: string, totalMeT: number) => {
    setIpccScope1Totals((prev) => {
      if (prev[categoryId] === totalMeT) return prev;
      return { ...prev, [categoryId]: totalMeT };
    });
    if (
      (categoryId === "flaring" || categoryId === "venting") &&
      totalMeT > 0
    ) {
      markScope1ScreeningCalculated("industrial_other");
    }
  };

  const expandScope1GroupForCategory = (categoryId: string) => {
    const group = EPA_SCOPE1_CATEGORIES.find((c) => c.id === categoryId)?.group;
    if (group && group !== "upstream" && group !== "downstream") {
      setScope1GroupsExpanded((prev) => ({ ...prev, [group]: true }));
    }
  };

  const sidebarItems = [
    {
      id: "scope1",
      title: "Scope 1",
      icon: Factory,
      description: "Direct emissions by activity source (stationary, vehicles, leaks, industrial)",
      categories: EPA_SCOPE1_CATEGORIES,
    },
    {
      id: "scope2",
      title: "Scope 2",
      icon: Zap,
      description: "Indirect emissions from purchased energy",
      categories: [
        { id: "electricity", title: "Electricity", icon: Zap, description: "Purchased electricity consumption" },
        { id: "heatSteam", title: "Heat & Steam", icon: Thermometer, description: "Purchased Heat and Steam" },
      ],
    },
    {
      id: "scope3",
      title: "Scope 3",
      icon: Factory,
      description: "Value chain emissions (same as main calculator)",
      categories: [
        { id: "purchasedGoods", title: "Purchased Goods & Services", icon: Truck, description: "Upstream purchased goods and services", group: "upstream" },
        { id: "capitalGoods", title: "Capital Goods", icon: Factory, description: "Purchased capital goods and equipment", group: "upstream" },
        { id: "fuelEnergyActivities", title: "Fuel & Energy Related Activities", icon: Flame, description: "Upstream fuel and energy related activities", group: "upstream" },
        { id: "upstreamTransportation", title: "Upstream Transportation", icon: Truck, description: "Transport of fuels/materials before processing", group: "upstream" },
        { id: "wasteGenerated", title: "Waste Generated", icon: Factory, description: "Waste generated in operations", group: "upstream" },
        { id: "businessTravel", title: "Business Travel", icon: Truck, description: "Employee business travel", group: "upstream" },
        { id: "employeeCommuting", title: "Employee Commuting", icon: Truck, description: "Daily commute to workplace", group: "upstream" },
        { id: "upstreamLeasedAssets", title: "Upstream Leased Assets", icon: Building2, description: "Leased assets upstream of operations", group: "upstream" },
        { id: "investments", title: "Investments", icon: Building2, description: "Category 15: equity stakes and financed emissions", group: "downstream" },
        { id: "downstreamTransportation", title: "Downstream Transportation", icon: Truck, description: "Distribution of sold products", group: "downstream" },
        {
          id: "processingUseOfSoldProducts",
          title: "Processing / Use of Sold Products",
          icon: Factory,
          description: "Processing by third parties and use-phase emissions",
          group: "downstream",
        },
        { id: "endOfLifeTreatment", title: "End-of-Life Treatment", icon: Factory, description: "End-of-life processing and disposal", group: "downstream" },
        { id: "downstreamLeasedAssets", title: "Downstream Leased Assets", icon: Building2, description: "Leased assets downstream (tenants)", group: "downstream" },
        { id: "franchises", title: "Franchises", icon: Building2, description: "Franchise operations", group: "downstream" },
        {
          id: "facilitatedEmissions",
          title: "Facilitated emissions",
          icon: HandCoins,
          description: "Underwriting, advisory, or other facilitated emissions",
          group: "downstream",
        },
      ],
    },
  ];

  const toggleScope = (scopeId: string) => {
    setExpandedScopes((prev) => ({
      ...prev,
      [scopeId]: !prev[scopeId],
    }));
  };

  const handleCategoryClick = (scopeId: string, categoryId: string) => {
    const category = EPA_SCOPE1_CATEGORIES.find((c) => c.id === categoryId);
    if (category?.comingSoon) {
      toast({
        title: "Coming soon",
        description: `${category.title} calculators will be available in a future release.`,
      });
    }
    setActiveScope(scopeId);
    setActiveCategory(categoryId);
    if (scopeId === "scope1") {
      expandScope1GroupForCategory(categoryId);
    }
  };

  const getNextCategory = (
    currentScope: string,
    currentCategory: string,
  ): { scope: string; category: string } | null => {
    const currentScopeItem = sidebarItems.find((s) => s.id === currentScope);
    if (!currentScopeItem) return null;

    const currentIndex = currentScopeItem.categories.findIndex((c) => c.id === currentCategory);

    if (currentIndex >= 0 && currentIndex < currentScopeItem.categories.length - 1) {
      return {
        scope: currentScope,
        category: currentScopeItem.categories[currentIndex + 1].id,
      };
    }

    const currentScopeIndex = sidebarItems.findIndex((s) => s.id === currentScope);
    if (currentScopeIndex >= 0 && currentScopeIndex < sidebarItems.length - 1) {
      const nextScope = sidebarItems[currentScopeIndex + 1];
      if (nextScope.categories.length > 0) {
        return {
          scope: nextScope.id,
          category: nextScope.categories[0].id,
        };
      }
    }

    return null;
  };

  const navigateToNextCategory = () => {
    const next = getNextCategory(activeScope, activeCategory);
    if (next) {
      setActiveScope(next.scope);
      setActiveCategory(next.category);

      if (!expandedScopes[next.scope]) {
        setExpandedScopes((prev) => ({ ...prev, [next.scope]: true }));
      }

      if (next.scope === "scope1") {
        expandScope1GroupForCategory(next.category);
      }

      setTimeout(() => {
        const contentArea = document.querySelector("[data-content-area]") as HTMLElement | null;
        if (contentArea) {
          contentArea.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }, 100);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#EAF7F1] via-[#EDF8F3] to-[#F0F9F6] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Authentication Required</h2>
          <p className="text-gray-600 mb-6">Please log in to access the EPA emission calculator.</p>
          <Button onClick={() => navigate("/login")} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  if (loadingPreferences) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1D9E75] mx-auto mb-4" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!initialQuestionnaireCompleted) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-5xl mx-auto p-6">
          <Card className="bg-white/90 backdrop-blur-sm border border-gray-200/50 shadow-xl rounded-2xl">
            <CardContent className="p-4 sm:p-6">
              <LCAQuestionnaire
                emissionData={emissionData}
                setEmissionData={setEmissionData}
                showInitialQuestion={true}
                showHeader={false}
                onSwitchToManual={() => {
                  setInitialQuestionnaireCompleted(true);
                  setCalculationMode("manual");
                  setActiveScope("scope1");
                  setActiveCategory(defaultManualCategory);
                  saveLCAPreferences(false, "manual");
                }}
                onInitialAnswer={(hasLCA) => {
                  setInitialQuestionnaireCompleted(true);
                  const mode = hasLCA ? "lca" : "manual";
                  setCalculationMode(mode);
                  if (!hasLCA) {
                    setActiveScope("scope1");
                    setActiveCategory(defaultManualCategory);
                  }
                  saveLCAPreferences(hasLCA, mode);
                }}
                onComplete={() => {
                  // no-op
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const handleSwitchToManual = () => {
    setCalculationMode("manual");
    setActiveScope("scope1");
    setActiveCategory(defaultManualCategory);
    saveLCAPreferences(false, "manual");
  };

  const handleSwitchToLCA = () => {
    setEmissionData({
      scope1: {
        fuel: [],
        refrigerant: [],
        passengerVehicle: [],
        deliveryVehicle: [],
      },
      scope2: [],
      scope3: [],
    });
    setCalculationMode("lca");
    setShowSwitchToLCADialog(false);
    saveLCAPreferences(true, "lca");
  };

  const inventorySummary = buildEpaInventorySummary(sidebarDisplay);
  const activeScopeItem = sidebarItems.find((scope) => scope.id === activeScope);
  const activeCategoryItem = activeScopeItem?.categories.find((category) => category.id === activeCategory);
  const workspaceTitle =
    calculationMode === "lca"
      ? "LCA Input"
      : activeCategoryItem
        ? `${activeScopeItem?.title} · ${activeCategoryItem.title}`
        : "Select a category";
  const workspaceDescription =
    calculationMode === "lca"
      ? "Enter emissions directly from lifecycle assessment studies."
      : activeCategoryItem?.description || "Choose a category from the inventory navigation.";
  const wideForm =
    activeScope === "scope3" ||
    activeCategory === "stationaryCombustion" ||
    activeCategory === "vehiclesMobile";

  return (
    <GhgCalculatorLayout
      nav={
        calculationMode !== "lca" ? (
          <CalculatorNavFrame
            title="EPA"
            onBack={() => navigate("/dashboard")}
            onResults={() => navigate("/emission-results-calculator")}
          >
            <div className="space-y-1">
              {sidebarItems.map((scope) => (
                <div key={scope.id}>
                  <ScopeNavButton
                    title={scope.title}
                    icon={scope.icon}
                    active={activeScope === scope.id}
                    expanded={Boolean(expandedScopes[scope.id])}
                    onClick={() => toggleScope(scope.id)}
                  />
                  {expandedScopes[scope.id] ? (
                    <div className="ml-2 mt-1 space-y-0.5 border-l border-slate-200 pl-1">
                      {scope.id === "scope1" ? (
                        SCOPE1_NAV_GROUPS.map((group) => {
                          const groupCategories = scope.categories.filter((c) => {
                            if ((c as EpaSidebarCategory).group !== group.id) return false;
                            const activityId = SCOPE1_CATEGORY_TO_ACTIVITY[c.id];
                            if (activityId == null) return true;
                            return isGroupVisible(scope1Screening, activityId);
                          });
                          if (groupCategories.length === 0) return null;
                          return (
                            <div key={group.id}>
                              <button
                                type="button"
                                onClick={() =>
                                  setScope1GroupsExpanded((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                                }
                                className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
                              >
                                <span>{group.label}</span>
                                {scope1GroupsExpanded[group.id] ? "–" : "+"}
                              </button>
                              {scope1GroupsExpanded[group.id]
                                ? groupCategories.map((category) => (
                                    <CategoryNavButton
                                      key={category.id}
                                      title={category.title}
                                      icon={category.icon}
                                      active={activeScope === scope.id && activeCategory === category.id}
                                      onClick={() => handleCategoryClick(scope.id, category.id)}
                                    />
                                  ))
                                : null}
                            </div>
                          );
                        })
                      ) : scope.id === "scope2" ? (
                        scope.categories.map((category) => (
                          <CategoryNavButton
                            key={category.id}
                            title={category.title}
                            icon={category.icon}
                            active={activeScope === scope.id && activeCategory === category.id}
                            onClick={() => handleCategoryClick(scope.id, category.id)}
                          />
                        ))
                      ) : (
                        <div className="space-y-1">
                          {(["upstream", "downstream"] as const).map((group) => (
                            <div key={group}>
                              <button
                                type="button"
                                onClick={() =>
                                  setScope3GroupsExpanded((prev) => ({ ...prev, [group]: !prev[group] }))
                                }
                                className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
                              >
                                <span>{group === "upstream" ? "Upstream" : "Downstream"}</span>
                                {scope3GroupsExpanded[group] ? "–" : "+"}
                              </button>
                              {scope3GroupsExpanded[group]
                                ? scope.categories
                                    .filter((c: { group?: string }) => c.group === group)
                                    .map((category) => (
                                      <CategoryNavButton
                                        key={category.id}
                                        title={category.title}
                                        icon={category.icon}
                                        active={activeScope === scope.id && activeCategory === category.id}
                                        onClick={() => handleCategoryClick(scope.id, category.id)}
                                      />
                                    ))
                                : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </CalculatorNavFrame>
        ) : null
      }
    >
      <CalculationWorkspace
        categoryKey={`${activeScope}:${activeCategory}:${calculationMode}:${resetKey}`}
        summary={inventorySummary}
        title={workspaceTitle}
        description={workspaceDescription}
        wideForm={wideForm}
        toolbar={
          <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-1">
            <span className="text-xs font-medium text-slate-600">Manual</span>
            <Switch
              checked={calculationMode === "lca"}
              onCheckedChange={(checked) => {
                if (checked) setShowSwitchToLCADialog(true);
                else handleSwitchToManual();
              }}
            />
            <span className="text-xs font-medium text-slate-600">LCA</span>
          </div>
        }
      >
        <AlertDialog open={showSwitchToLCADialog} onOpenChange={setShowSwitchToLCADialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {calculationMode === "lca" ? "Switch to Manual Calculation?" : "Switch to LCA Input?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {calculationMode === "lca"
                  ? "Switching to manual calculation will clear all your current LCA data. This action cannot be undone. Are you sure you want to continue?"
                  : "Switching to LCA input will clear all your current manual calculation data. This action cannot be undone. Are you sure you want to continue?"}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (calculationMode === "lca") handleSwitchToManual();
                  else handleSwitchToLCA();
                  setShowSwitchToLCADialog(false);
                }}
                className="bg-red-600 hover:bg-red-700"
              >
                Yes, Switch and Clear Data
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {calculationMode === "lca" ? (
          <LCAQuestionnaire
            emissionData={emissionData}
            setEmissionData={setEmissionData}
            showInitialQuestion={false}
            showHeader={false}
            onSwitchToManual={() => setShowSwitchToLCADialog(true)}
            onComplete={() => {}}
          />
        ) : null}

        <div data-content-area>
          {calculationMode === "manual" && (
            <>
              {activeScope === "scope1" &&
                isScreeningFullyAnswered(scope1Screening) &&
                inventoryHasUnresolvedSources(scope1Screening) &&
                activeCategory !== "scope1Screening" && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-100 bg-amber-50/50 px-3.5 py-2 text-xs text-amber-900/90">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    Some sources you marked Yes still need numbers — missing data isn’t treated as
                    zero.
                  </div>
                )}

              {activeScope === "scope1" && activeCategory === "scope1Screening" && (
                <div className="w-full" key={`scope1-screening-${resetKey}`}>
                                                            <SourceScreeningPanel
                        screening={scope1Screening}
                        onChange={(next) => {
                          setScope1Screening(next);
                          if (user?.id) {
                            saveScope1ScreeningResolved(
                              user.id,
                              next,
                              companyContext?.counterpartyId
                            );
                          }
                        }}
                        onContinue={(nextId) => {
                          setActiveCategory(nextId || "scope1Screening");
                        }}
                      />
                                                      </div>
              )}

              {activeScope === "scope1" &&
                isScreeningFullyAnswered(scope1Screening) &&
                activeCategory === "stationaryCombustion" &&
                isGroupVisible(scope1Screening, "stationary") && (
                <div className="w-full" key={`stationary-${resetKey}`}>
                                                            <StationaryCombustionSection
                        onDataChange={handleFuelDataChange}
                        companyContext={!!companyContext}
                        counterpartyId={companyContext?.counterpartyId}
                        reportingYear={reportingYear}
                        onSaveAndNext={navigateToNextCategory}
                        onInventoryChanged={() => void refreshSummaryFromDb()}
                        onSaved={() => void refreshSummaryFromDb()}
                      />
                                                      </div>
              )}

              {activeScope === "scope1" &&
                isScreeningFullyAnswered(scope1Screening) &&
                activeCategory === "vehiclesMobile" &&
                isGroupVisible(scope1Screening, "vehicles_mobile") && (
                <div className="w-full" key={`vehicles-${resetKey}`}>
                                                            <VehiclesMobileSection
                        onDataChange={(kg) =>
                          handleMobileFuelDataChange([{ emissions: kg }])
                        }
                        counterpartyId={companyContext?.counterpartyId}
                        reportingYear={reportingYear}
                        onSaveAndNext={navigateToNextCategory}
                        onInventoryChanged={() => void refreshSummaryFromDb()}
                      />
                                                      </div>
              )}

              {activeScope === "scope1" &&
                isScreeningFullyAnswered(scope1Screening) &&
                activeCategory === "leaksReleases" &&
                isGroupVisible(scope1Screening, "leaks_releases") && (
                <div className="w-full" key={`leaks-${resetKey}`}>
                                                            <LeaksReleasesSection
                        onDataChange={handleRefrigerantDataChange}
                        onSaveAndNext={navigateToNextCategory}
                        onInventoryChanged={() => void refreshSummaryFromDb()}
                        counterpartyId={companyContext?.counterpartyId}
                        reportingYear={reportingYear}
                      />
                                                      </div>
              )}

              {activeScope === "scope1" &&
                isScreeningFullyAnswered(scope1Screening) &&
                activeCategory === "industrialOther" &&
                isGroupVisible(scope1Screening, "industrial_other") && (
                <div className="w-full" key={`industrial-${resetKey}`}>
                                                            <IndustrialOtherSection
                        onScope1CategoryTotalChange={handleIpccScope1TotalChange}
                        onInventoryChanged={() => void refreshSummaryFromDb()}
                      />
                                                      </div>
              )}

              {/* Scope 2 – Heat & Steam (EPA Standard) — purchased energy only */}
              {activeScope === "scope2" && activeCategory === "heatSteam" && (
                <div className="w-full" key={`heat-steam-${resetKey}`}>
                                                            <PurchasedHeatSteam
                        onTotalChange={handleHeatSteamTotalChange}
                        onSaveAndNext={navigateToNextCategory}
                        counterpartyId={companyContext?.counterpartyId}
                        reportingYear={reportingYear}
                        onInventoryChanged={() => void refreshSummaryFromDb()}
                      />
                                                      </div>
              )}

              {/* Scope 2 – Electricity */}
              {activeScope === "scope2" && activeCategory === "electricity" && (
                <div className="w-full" key={`electricity-${resetKey}`}>
                                                            <ElectricityEmissions
                        onTotalChange={handleElectricityDataChange}
                        onSaveAndNext={navigateToNextCategory}
                        companyContext={!!companyContext}
                        counterpartyId={companyContext?.counterpartyId}
                        authoritativeInventory
                        reportingYear={reportingYear}
                        onInventoryChanged={() => void refreshSummaryFromDb()}
                      />
                                                      </div>
              )}

              {/* Scope 3 – unchanged */}
              {activeScope === "scope3" && (
                <div className="w-full" key={`scope3-${resetKey}`}>
                                                            <Scope3Section
                        activeCategory={activeCategory}
                        emissionData={emissionData}
                        setEmissionData={setEmissionData}
                        onSaveAndNext={navigateToNextCategory}
                        companyContext={!!companyContext}
                        counterpartyId={companyContext?.counterpartyId}
                        framework="epa"
                        onInventoryChanged={() => void refreshSummaryFromDb()}
                      />
                                                      </div>
              )}
            </>
          )}
          {activeScope === "scope3" ? (
            <Scope3CalculationBridge activeCategory={activeCategory} emissionData={emissionData} />
          ) : null}
        </div>
      </CalculationWorkspace>

        {/* Bottom-right continue button (wizard/company flow) */}
        {(hasWizardContext || companyContext) && (
          <div className="fixed right-6 bottom-6 z-40 max-w-sm">
            {companyInventoryNotice ? (
              <p className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950 shadow">
                {companyInventoryNotice}
              </p>
            ) : null}
            <Button
              className="bg-[#1D9E75] hover:bg-[#22B87E] text-white shadow-lg px-5 py-2 rounded-lg"
              onClick={() => {
                refuseCompanyInventorySave();
                if (!hasWizardContext) return;
                try {
                  const saved = sessionStorage.getItem("esgWizardState");
                  const parsed = saved ? JSON.parse(saved) : {};
                  const blocked = blockEpaWizardHandoff({
                    ...parsed,
                    mode: wizardMode || parsed.mode,
                    counterpartyId:
                      companyContext?.counterpartyId ||
                      parsed.counterpartyId ||
                      parsed.formData?.counterpartyId,
                    resumeAtCalculation: parsed.resumeAtCalculation === true,
                    formData: {
                      ...(parsed.formData || {}),
                      counterpartyId:
                        companyContext?.counterpartyId ||
                        parsed.counterpartyId ||
                        parsed.formData?.counterpartyId,
                    },
                    ts: Date.now(),
                  });
                  sessionStorage.setItem("esgWizardState", JSON.stringify(blocked));
                } catch (error) {
                  console.error("Error blocking EPA wizard handoff:", error);
                }
              }}
            >
              {companyContext
                ? "Save & Return"
                : wizardMode === "finance"
                  ? "Continue to Finance Emission"
                  : "Continue to Facilitated Emission"}
            </Button>
          </div>
        )}
    </GhgCalculatorLayout>
  );
};

export default EmissionCalculatorEPA;
