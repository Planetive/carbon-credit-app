import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ArrowLeft, 
  ArrowRight, 
  ChevronDown, 
  ChevronRight,
  Factory,
  Zap,
  Thermometer,
  Flame,
  Snowflake,
  Car,
  Truck,
  Plus,
  Save,
  Trash2,
  Settings,
  Info,
  Building2,
  HandCoins,
  X,
  CheckCircle2
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { EmissionData, ScopeTotals } from "@/components/emissions/shared/types";
import {
  loadCalculatorPreferences,
  saveCalculatorPreferences,
} from "@/integrations/supabase/calculatorPreferencesClient";
import FuelEmissions from "@/components/emissions/scope1/FuelEmissions";
import RefrigerantEmissions from "@/components/emissions/scope1/RefrigerantEmissions";
import PassengerVehicleEmissions from "@/components/emissions/scope1/PassengerVehicleEmissions";
import DeliveryVehicleEmissions from "@/components/emissions/scope1/DeliveryVehicleEmissions";
import { UkPurchasedElectricity } from "@/features/emission-calculator/scope2/components/UkPurchasedElectricity";
import { UkPurchasedHeatSteam } from "@/features/emission-calculator/scope2/components/UkPurchasedHeatSteam";
import Scope3Section from "@/features/emission-calculator/scope3/Scope3Section";
import LCAQuestionnaire from "@/components/emissions/LCAQuestionnaire";
import {
  CalculationWorkspace,
  CalculatorNavFrame,
  CategoryNavButton,
  GhgCalculatorLayout,
  ScopeNavButton,
} from "@/features/emission-calculator/workspace/GhgCalculatorWorkspace";
import { buildUkInventorySummary } from "@/features/emission-calculator/workspace/inventorySummary";
import { Scope3CalculationBridge } from "@/features/emission-calculator/workspace/Scope3CalculationBridge";

const UKCalculatorScreen = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeScope, setActiveScope] = useState("scope1");
  const [activeCategory, setActiveCategory] = useState("fuel");
  const [resetKey, setResetKey] = useState(0);
  const [hasWizardContext, setHasWizardContext] = useState(false);
  const [wizardMode, setWizardMode] = useState<'finance' | 'facilitated'>('finance');
  const [companyContext, setCompanyContext] = useState<{
    counterpartyId: string;
    returnUrl: string;
    timestamp: number;
  } | null>(null);
  const [expandedScopes, setExpandedScopes] = useState<{[key: string]: boolean}>({
    scope1: true,
    scope2: true,
    scope3: true
  });
  const [scope3GroupsExpanded, setScope3GroupsExpanded] = useState<{ upstream: boolean; downstream: boolean }>({ upstream: false, downstream: false });
  const [initialQuestionnaireCompleted, setInitialQuestionnaireCompleted] = useState(false);
  const [calculationMode, setCalculationMode] = useState<'lca' | 'manual' | null>(null);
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
  const hasRestoredDraftRef = useRef(false);

  // Calculate totals - handle both LCA and manual modes
  const scopeTotals: ScopeTotals = {
    scope1: calculationMode === 'lca' 
      ? (emissionData.scope3.find(r => r.category === 'lca_scope1')?.emissions || 0)
      : emissionData.scope1.fuel.reduce((sum, r) => sum + (r.emissions || 0), 0) +
        emissionData.scope1.refrigerant.reduce((sum, r) => sum + (r.emissions || 0), 0) +
        emissionData.scope1.passengerVehicle.reduce((sum, r) => sum + (r.emissions || 0), 0) +
        emissionData.scope1.deliveryVehicle.reduce((sum, r) => sum + (r.emissions || 0), 0),
    scope2: calculationMode === 'lca'
      ? (emissionData.scope3.find(r => r.category === 'lca_scope2')?.emissions || 0)
      : emissionData.scope2.reduce((sum, r) => sum + (r.emissions || 0), 0),
    scope3: calculationMode === 'lca'
      ? (emissionData.scope3.find(r => r.category === 'lca_upstream')?.emissions || 0) +
        (emissionData.scope3.find(r => r.category === 'lca_downstream')?.emissions || 0)
      : emissionData.scope3.filter(r => !r.category?.startsWith('lca_')).reduce((sum, r) => sum + (r.emissions || 0), 0),
    total: 0,
  };
  scopeTotals.total = scopeTotals.scope1 + scopeTotals.scope2 + scopeTotals.scope3;

  // Handle individual category data changes
  const handleFuelDataChange = (data: any[]) => {
    setEmissionData(prev => ({
      ...prev,
      scope1: { ...prev.scope1, fuel: data },
    }));
  };

  const handleRefrigerantDataChange = (data: any[]) => {
    setEmissionData(prev => ({
      ...prev,
      scope1: { ...prev.scope1, refrigerant: data },
    }));
  };

  const handlePassengerVehicleDataChange = (data: any[]) => {
    setEmissionData(prev => ({
      ...prev,
      scope1: { ...prev.scope1, passengerVehicle: data },
    }));
  };

  const handleDeliveryVehicleDataChange = (data: any[]) => {
    setEmissionData(prev => ({
      ...prev,
      scope1: { ...prev.scope1, deliveryVehicle: data },
    }));
  };

  const handleElectricityDataChange = (total: number) => {
    setEmissionData((prev) => {
      const existing = (prev.scope2 as any[])?.[0];
      if (existing?.id === "electricity-total" && Number(existing.emissions) === Number(total) && prev.scope2.length === 1) {
        return prev;
      }
      return {
        ...prev,
        scope2: [{ id: "electricity-total", emissions: total }] as any,
      };
    });
  };

  const handleHeatSteamDataChange = (total: number) => {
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

  // Scope 3: Purchased Goods & Services - simple frontend data capture
  const addPurchasedGoodsEntry = (entry: {
    supplierName: string;
    materialTonnes: number;
    transportMethod: string;
    supplierScore?: number;
  }) => {
    setEmissionData(prev => ({
      ...prev,
      scope3: [
        ...prev.scope3,
        {
          id: `pgs-${Date.now()}`,
          category: 'purchased_goods_services',
          activity: `${entry.supplierName} | ${entry.transportMethod}`,
          unit: 'tonnes',
          quantity: entry.materialTonnes,
          emissions: 0
        }
      ]
    }));
  };

  const removeScope3Row = (rowId: string) => {
    setEmissionData(prev => ({
      ...prev,
      scope3: prev.scope3.filter(r => r.id !== rowId)
    }));
  };

  // Scope 3: Capital Goods - simple frontend data capture
  const addCapitalGoodsEntry = (entry: {
    equipmentSpecs: string;
    country: string;
    materials: string;
    lcaAvailable: string; // 'yes' | 'no'
  }) => {
    setEmissionData(prev => ({
      ...prev,
      scope3: [
        ...prev.scope3,
        {
          id: `capg-${Date.now()}`,
          category: 'capital_goods',
          activity: `${entry.equipmentSpecs} | ${entry.country}`,
          unit: 'item',
          quantity: 1,
          emissions: 0
        }
      ]
    }));
  };

  // Save company emissions to database
  const saveCompanyEmissions = async (scopeTotals: ScopeTotals) => {
    if (!companyContext) return;

    try {
      const { PortfolioClient } = await import('@/integrations/supabase/portfolioClient');
      
      await PortfolioClient.upsertCompanyEmissions({
        counterparty_id: companyContext.counterpartyId,
        is_bank_emissions: false,
        scope1_emissions: scopeTotals.scope1,
        scope2_emissions: scopeTotals.scope2,
        scope3_emissions: scopeTotals.scope3,
        calculation_source: 'emission_calculator',
        notes: 'Calculated using emission calculator'
      });

      console.log('Company emissions saved successfully:', {
        counterpartyId: companyContext.counterpartyId,
        scope1: scopeTotals.scope1,
        scope2: scopeTotals.scope2,
        scope3: scopeTotals.scope3
      });

      // Clear company context
      sessionStorage.removeItem('companyEmissionsContext');
      // Clear any stale calculator draft now that data is saved
      try {
        sessionStorage.removeItem('emissionCalculatorDraft');
      } catch {}
      
      // Navigate back to finance form with counterpartyId using React Router
      const returnUrl = `${companyContext.returnUrl}?counterpartyId=${companyContext.counterpartyId}`;
      navigate(returnUrl);
      
    } catch (error) {
      console.error('Error saving company emissions:', error);
      toast({
        title: "Error",
        description: "Failed to save company emissions. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Load LCA preferences from database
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
        console.error('Error loading LCA preferences:', error);
      } finally {
        setLoadingPreferences(false);
      }
    };

    loadLCAPreferences();
  }, [user]);

  // Save LCA preferences to database
  const saveLCAPreferences = async (hasLCA: boolean, mode: 'lca' | 'manual') => {
    if (!user) return;

    try {
      await saveCalculatorPreferences(user.id, {
        has_lca_data: hasLCA,
        calculation_mode: mode,
        initial_questionnaire_completed: true,
      });
    } catch (error) {
      console.error('Error saving LCA preferences:', error);
      toast({
        title: "Error",
        description: "Failed to save preferences. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Detect if we arrived from the questionnaire wizard
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromWizard = params.get('from') === 'wizard';
      const modeParam = params.get('mode');
      const counterpartyId = params.get('counterpartyId');
      const saved = sessionStorage.getItem('esgWizardState');
      
      if (fromWizard && saved) {
        const parsed = JSON.parse(saved);
        const recentEnough = typeof parsed?.ts === 'number' ? (Date.now() - parsed.ts) < 1000 * 60 * 30 : true; // 30 min window
        if (recentEnough) {
          setHasWizardContext(true);
          if (modeParam === 'finance' || modeParam === 'facilitated') {
            setWizardMode(modeParam);
          } else if (parsed?.mode) {
            setWizardMode(parsed.mode);
          }
          
          // Reset calculator when coming from wizard
          resetCalculatorState();
          
          // If we have a counterpartyId from the URL, set it as company context
          if (counterpartyId) {
            console.log('Setting company context from URL:', { counterpartyId, returnUrl: '/finance-emission' });
            setCompanyContext({
              counterpartyId,
              returnUrl: '/finance-emission',
              timestamp: Date.now()
            });
          }
        } else {
          setHasWizardContext(false);
          // Reset calculator when wizard context expires
          resetCalculatorState();
        }
      } else {
        setHasWizardContext(false);
        // Reset calculator when no wizard context
        resetCalculatorState();
      }
    } catch {
      setHasWizardContext(false);
      // Reset calculator on error
      resetCalculatorState();
    }
  }, []);

  // Detect company context for editing company emissions
  useEffect(() => {
    try {
      const companyContextData = sessionStorage.getItem('companyEmissionsContext');
      if (companyContextData) {
        const parsed = JSON.parse(companyContextData);
        const recentEnough = (Date.now() - parsed.timestamp) < 1000 * 60 * 30; // 30 min window
        if (recentEnough) {
          setCompanyContext(parsed);
          console.log('Company context detected:', parsed);
          
          // Load existing company emission data if available
          loadExistingCompanyEmissions(parsed.counterpartyId);
        } else {
          sessionStorage.removeItem('companyEmissionsContext');
          // Reset calculator when context expires
          resetCalculatorState();
        }
      } else {
        // Check URL parameters for company context (but don't override if coming from wizard)
        const urlParams = new URLSearchParams(window.location.search);
        const fromWizard = urlParams.get('from') === 'wizard';
        const counterpartyId = urlParams.get('counterpartyId');
        
        // Only set company context if not coming from wizard (wizard already sets it correctly)
        if (counterpartyId && !fromWizard) {
          setCompanyContext({
            counterpartyId,
            returnUrl: '/bank-portfolio',
            timestamp: Date.now()
          });
          console.log('Company context from URL:', counterpartyId);
          loadExistingCompanyEmissions(counterpartyId);
        } else if (!counterpartyId) {
          // No company context - reset calculator for individual use
          console.log('No company context - resetting for individual use');
          resetCalculatorState();
          setCompanyContext(null);
        }
        // If fromWizard is true, the first useEffect already set companyContext correctly
      }
    } catch (error) {
      console.error('Error parsing company context:', error);
      // Reset calculator on error
      resetCalculatorState();
    }
  }, []);

  // Restore unsaved calculator draft from sessionStorage when not in wizard/company context
  useEffect(() => {
    // Only attempt restore once per component mount
    if (hasRestoredDraftRef.current) return;

    try {
      // Only restore draft for individual calculator use (no wizard/company context)
      if (hasWizardContext || companyContext) return;

      const raw = sessionStorage.getItem('emissionCalculatorDraft');
      if (!raw) return;

      const parsed = JSON.parse(raw);

      // Optional: 24h freshness window
      const recentEnough = typeof parsed?.ts === 'number'
        ? (Date.now() - parsed.ts) < 1000 * 60 * 60 * 24
        : true;

      if (!recentEnough) {
        sessionStorage.removeItem('emissionCalculatorDraft');
        return;
      }

      if (parsed.emissionData) {
        setEmissionData(parsed.emissionData);
      }
      if (parsed.activeScope) {
        setActiveScope(parsed.activeScope);
      }
      if (parsed.activeCategory) {
        setActiveCategory(parsed.activeCategory);
      }
      if (parsed.calculationMode === 'lca' || parsed.calculationMode === 'manual') {
        setCalculationMode(parsed.calculationMode);
      }
    } catch (error) {
      console.warn('Failed to restore emission calculator draft from sessionStorage:', error);
    } finally {
      hasRestoredDraftRef.current = true;
    }
  }, [hasWizardContext, companyContext]);

  // Persist calculator draft to sessionStorage so it survives refreshes / tab discards
  useEffect(() => {
    // Don't persist until we've had a chance to restore any existing draft
    if (!hasRestoredDraftRef.current) return;
    // Don't persist when calculator is in wizard/company-driven flows
    if (hasWizardContext || companyContext) return;

    try {
      const payload = {
        emissionData,
        activeScope,
        activeCategory,
        calculationMode,
        ts: Date.now(),
      };
      sessionStorage.setItem('emissionCalculatorDraft', JSON.stringify(payload));
    } catch (error) {
      console.warn('Failed to persist emission calculator draft to sessionStorage:', error);
    }
  }, [emissionData, activeScope, activeCategory, calculationMode, hasWizardContext, companyContext]);

  // Load existing company emission data
  const loadExistingCompanyEmissions = async (counterpartyId: string) => {
    try {
      const { PortfolioClient } = await import('@/integrations/supabase/portfolioClient');
      const existingEmissions = await PortfolioClient.getCompanyEmissions(counterpartyId, false);
      
      // Always reset calculator state first, regardless of existing data
      resetCalculatorState();
      
      if (existingEmissions) {
        console.log('Loading existing company emissions:', existingEmissions);
        
        // Show existing data notification
        if (existingEmissions.scope1_emissions > 0 || existingEmissions.scope2_emissions > 0 || existingEmissions.scope3_emissions > 0) {
          toast({
            title: "Existing Data Found",
            description: `This company has existing emissions: Scope 1: ${existingEmissions.scope1_emissions}, Scope 2: ${existingEmissions.scope2_emissions}, Scope 3: ${existingEmissions.scope3_emissions}`,
          });
        }
      } else {
        console.log('No existing emissions found for company:', counterpartyId);
        // Show fresh start notification
        toast({
          title: "Fresh Start",
          description: "No existing emissions found. Starting with blank calculator.",
        });
      }
    } catch (error) {
      console.error('Error loading existing company emissions:', error);
      // Reset calculator to blank state on error
      resetCalculatorState();
      toast({
        title: "Error",
        description: "Could not load existing emissions. Starting with blank calculator.",
        variant: "destructive"
      });
    }
  };

  // Reset calculator state to blank
  const resetCalculatorState = () => {
    console.log('Resetting calculator state for new company');
    
    // Force a complete reset of all emission data
    const blankEmissionData = {
      scope1: {
        fuel: [],
        refrigerant: [],
        passengerVehicle: [],
        deliveryVehicle: [],
      },
      scope2: [],
      scope3: [],
    };
    
    // Reset all state variables
    setEmissionData(blankEmissionData);
    setActiveScope("scope1");
    setActiveCategory("fuel");
    setResetKey(prev => prev + 1); // Force re-render of all components
    
    // Show reset notification
    toast({
      title: "Calculator Reset",
      description: "Starting with fresh calculations",
    });
  };

  // Sidebar navigation structure
  const sidebarItems = [
    {
      id: 'scope1',
      title: 'Scope 1',
      icon: Factory,
      description: 'Direct emissions from owned or controlled sources',
      categories: [
        { id: 'fuel', title: 'Stationary Combustion', icon: Flame, description: 'Stationary combustion fuels' },
        { id: 'refrigerant', title: 'Fugitive Emissions', icon: Snowflake, description: 'Fugitive emissions from refrigerants' },
        { id: 'passengerVehicle', title: 'Mobile Combustion — Passenger', icon: Car, description: 'Company passenger vehicles' },
        { id: 'deliveryVehicle', title: 'Mobile Combustion — Delivery', icon: Truck, description: 'Company delivery vehicles' }
      ]
    },
    {
      id: 'scope2',
      title: 'Scope 2',
      icon: Zap,
      description: 'Indirect emissions from purchased energy',
      categories: [
        { id: 'electricity', title: 'Electricity', icon: Zap, description: 'Purchased electricity consumption' },
        { id: 'heat', title: 'Heat & Steam', icon: Thermometer, description: 'Purchased heat and steam' }
      ]
    },
    {
      id: 'scope3',
      title: 'Scope 3',
      icon: Factory,
      description: 'Value chain emissions',
      categories: [
        // Upstream emissions (1-8)
        { id: 'purchasedGoods', title: 'Purchased Goods & Services', icon: Truck, description: 'Upstream purchased goods and services', group: 'upstream' },
        { id: 'capitalGoods', title: 'Capital Goods', icon: Factory, description: 'Purchased capital goods and equipment', group: 'upstream' },
        { id: 'fuelEnergyActivities', title: 'Fuel & Energy Related Activities', icon: Flame, description: 'Upstream fuel and energy related activities', group: 'upstream' },
        { id: 'upstreamTransportation', title: 'Upstream Transportation', icon: Truck, description: 'Transport of fuels/materials before processing', group: 'upstream' },
        { id: 'wasteGenerated', title: 'Waste Generated', icon: Factory, description: 'Waste generated in operations', group: 'upstream' },
        { id: 'businessTravel', title: 'Business Travel', icon: Car, description: 'Employee business travel', group: 'upstream' },
        { id: 'employeeCommuting', title: 'Employee Commuting', icon: Car, description: 'Daily commute to workplace', group: 'upstream' },
        { id: 'upstreamLeasedAssets', title: 'Upstream Leased Assets', icon: Building2, description: 'Leased assets upstream of operations', group: 'upstream' },
        // Downstream emissions (9-15)
        { id: 'investments', title: 'Investments', icon: Building2, description: 'Category 15: equity stakes and financed emissions', group: 'downstream' },
        { id: 'downstreamTransportation', title: 'Downstream Transportation', icon: Truck, description: 'Distribution of sold products', group: 'downstream' },
        {
          id: 'processingUseOfSoldProducts',
          title: 'Processing / Use of Sold Products',
          icon: Factory,
          description: 'Processing by third parties and use-phase emissions',
          group: 'downstream',
        },
        { id: 'endOfLifeTreatment', title: 'End-of-Life Treatment', icon: Factory, description: 'End-of-life processing and disposal', group: 'downstream' },
        { id: 'downstreamLeasedAssets', title: 'Downstream Leased Assets', icon: Building2, description: 'Leased assets downstream (tenants)', group: 'downstream' },
        { id: 'franchises', title: 'Franchises', icon: Building2, description: 'Franchise operations', group: 'downstream' },
        {
          id: 'facilitatedEmissions',
          title: 'Facilitated emissions',
          icon: HandCoins,
          description: 'Underwriting, advisory, or other facilitated emissions',
          group: 'downstream',
        },
      ]
    }
  ];

  const toggleScope = (scopeId: string) => {
    setExpandedScopes(prev => ({
      ...prev,
      [scopeId]: !prev[scopeId]
    }));
  };

  const handleCategoryClick = (scopeId: string, categoryId: string) => {
    setActiveScope(scopeId);
    setActiveCategory(categoryId);
  };

  // Function to get the next category in sequence
  const getNextCategory = (currentScope: string, currentCategory: string): { scope: string; category: string } | null => {
    const currentScopeItem = sidebarItems.find(s => s.id === currentScope);
    if (!currentScopeItem) return null;

    const currentIndex = currentScopeItem.categories.findIndex(c => c.id === currentCategory);
    
    // If there's a next category in the same scope
    if (currentIndex >= 0 && currentIndex < currentScopeItem.categories.length - 1) {
      return {
        scope: currentScope,
        category: currentScopeItem.categories[currentIndex + 1].id
      };
    }
    
    // Otherwise, move to the next scope's first category
    const currentScopeIndex = sidebarItems.findIndex(s => s.id === currentScope);
    if (currentScopeIndex >= 0 && currentScopeIndex < sidebarItems.length - 1) {
      const nextScope = sidebarItems[currentScopeIndex + 1];
      if (nextScope.categories.length > 0) {
        return {
          scope: nextScope.id,
          category: nextScope.categories[0].id
        };
      }
    }
    
    return null; // No next category
  };

  // Function to navigate to next category and scroll to top
  const navigateToNextCategory = () => {
    const next = getNextCategory(activeScope, activeCategory);
    if (next) {
      setActiveScope(next.scope);
      setActiveCategory(next.category);
      
      // Expand the scope if it's collapsed
      if (!expandedScopes[next.scope]) {
        setExpandedScopes(prev => ({ ...prev, [next.scope]: true }));
      }
      
      // Scroll to top of the content area
      setTimeout(() => {
        const contentArea = document.querySelector('[data-content-area]') as HTMLElement;
        if (contentArea) {
          contentArea.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#EAF7F1] via-[#EDF8F3] to-[#F0F9F6] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Authentication Required</h2>
          <p className="text-gray-600 mb-6">Please log in to access the emission calculator.</p>
          <Button onClick={() => navigate('/login')} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  const restrictedEmissionEmails = ["asghar.hayat@marienergies.com.pk"];
  const isEmissionRestrictedUser = user.email
    ? restrictedEmissionEmails.includes(user.email.toLowerCase())
    : false;

  if (isEmissionRestrictedUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center px-4">
        <Card className="w-full max-w-xl bg-white/90 backdrop-blur-sm border border-red-200/60 shadow-xl rounded-2xl">
          <CardContent className="p-8">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center border border-red-100 mb-2">
                <Factory className="h-8 w-8 text-red-500" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">
                Emission calculator access restricted
              </h2>
              <p className="text-sm text-red-700 max-w-md">
                You do not currently have access to the emission calculator modules (UK, EPA, or IPCC) in this account.
              </p>
              <p className="text-sm text-gray-600 max-w-md">
                Please contact your administrator if you believe you should have access to this part of the platform.
              </p>
              <Button
                className="mt-4 bg-[#1D9E75] hover:bg-[#22B87E] text-white"
                onClick={() => navigate("/dashboard")}
              >
                Back to Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show loading state while preferences are being loaded
  if (loadingPreferences) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1D9E75] mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Show initial questionnaire if not completed
  if (!initialQuestionnaireCompleted) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-5xl mx-auto p-6">
              <Card className="bg-white/90 backdrop-blur-sm border border-gray-200/50 shadow-xl rounded-2xl">
                <CardContent className="p-8">
              <LCAQuestionnaire
                emissionData={emissionData}
                setEmissionData={setEmissionData}
                showInitialQuestion={true}
                showHeader={false}
                onSwitchToManual={() => {
                  setInitialQuestionnaireCompleted(true);
                  setCalculationMode('manual');
                  setActiveScope('scope1');
                  setActiveCategory('fuel');
                  // Save preference to database
                  saveLCAPreferences(false, 'manual');
                }}
                onInitialAnswer={(hasLCA) => {
                  setInitialQuestionnaireCompleted(true);
                  const mode = hasLCA ? 'lca' : 'manual';
                  setCalculationMode(mode);
                  if (!hasLCA) {
                    // Auto-select first category for manual mode
                    setActiveScope('scope1');
                    setActiveCategory('fuel');
                  }
                  // Save preference to database
                  saveLCAPreferences(hasLCA, mode);
                }}
                onComplete={() => {
                  // Questionnaire completed
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Handle mode switching
  const handleSwitchToManual = () => {
    setCalculationMode('manual');
    setActiveScope('scope1');
    setActiveCategory('fuel');
    // Save preference to database
    saveLCAPreferences(false, 'manual');
  };

  const handleSwitchToLCA = () => {
    // Clear all manual data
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
    setCalculationMode('lca');
    setShowSwitchToLCADialog(false);
    // Save preference to database
    saveLCAPreferences(true, 'lca');
  };

  const scope1Rows = [
    ...emissionData.scope1.fuel,
    ...emissionData.scope1.refrigerant,
    ...emissionData.scope1.passengerVehicle,
    ...emissionData.scope1.deliveryVehicle,
  ];
  const inventorySummary = buildUkInventorySummary({
    scope1Kg: scopeTotals.scope1,
    scope2Kg: scopeTotals.scope2,
    scope3Kg: scopeTotals.scope3,
    scope1Recorded: scope1Rows.some((row) => row.isExisting || typeof row.emissions === "number"),
    scope2Recorded: (emissionData.scope2 as Array<{ emissions?: number }>).some(
      (row) => typeof row.emissions === "number"
    ),
    scope3Recorded: emissionData.scope3.some(
      (row) => !row.category?.startsWith("lca_") && typeof row.emissions === "number"
    ),
  });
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
    activeCategory === "fuel" ||
    activeCategory === "passengerVehicle" ||
    activeCategory === "deliveryVehicle";

  return (
    <GhgCalculatorLayout
      nav={
        calculationMode !== "lca" ? (
          <CalculatorNavFrame
            title="DEFRA"
            onBack={() => navigate("/dashboard")}
            onResults={() => navigate("/emission-results")}
          >
            {companyContext ? (
              <div className="mb-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-2 text-xs text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">Company calculation</span>
                  <button
                    type="button"
                    className="text-slate-500 hover:text-slate-800"
                    onClick={() => {
                      sessionStorage.removeItem("companyEmissionsContext");
                      setCompanyContext(null);
                      resetCalculatorState();
                    }}
                  >
                    Clear
                  </button>
                </div>
                <p className="mt-1 truncate font-mono">{companyContext.counterpartyId}</p>
              </div>
            ) : null}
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
                      {scope.id !== "scope3"
                        ? scope.categories.map((category) => (
                            <CategoryNavButton
                              key={category.id}
                              title={category.title}
                              icon={category.icon}
                              active={activeScope === scope.id && activeCategory === category.id}
                              onClick={() => handleCategoryClick(scope.id, category.id)}
                            />
                          ))
                        : (["upstream", "downstream"] as const).map((group) => (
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
                                    .filter((category: { group?: string }) => category.group === group)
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
          {calculationMode === 'manual' && (
            <>
          {activeScope === 'scope1' && activeCategory === 'fuel' && (
            <div className="w-full" key={`fuel-${resetKey}`}>
                                                <FuelEmissions
                    onDataChange={handleFuelDataChange}
                    companyContext={!!companyContext}
                    counterpartyId={companyContext?.counterpartyId}
                    onSaveAndNext={navigateToNextCategory}
                    factorMode="uk_supabase"
                  />
                                          </div>
          )}

          {activeScope === 'scope1' && activeCategory === 'refrigerant' && (
            <div className="w-full" key={`refrigerant-${resetKey}`}>
                                                <RefrigerantEmissions
                    onDataChange={handleRefrigerantDataChange}
                    companyContext={!!companyContext}
                    onSaveAndNext={navigateToNextCategory}
                  />
                                          </div>
          )}

          {activeScope === 'scope1' && activeCategory === 'passengerVehicle' && (
            <div className="w-full" key={`passenger-${resetKey}`}>
                                                <PassengerVehicleEmissions onDataChange={handlePassengerVehicleDataChange} companyContext={!!companyContext} onSaveAndNext={navigateToNextCategory} />
                                          </div>
          )}

          {activeScope === 'scope1' && activeCategory === 'deliveryVehicle' && (
            <div className="w-full" key={`delivery-${resetKey}`}>
                                                <DeliveryVehicleEmissions onDataChange={handleDeliveryVehicleDataChange} companyContext={!!companyContext} onSaveAndNext={navigateToNextCategory} />
                                          </div>
          )}

          {activeScope === 'scope2' && activeCategory === 'electricity' && (
            <div className="w-full" key={`electricity-${resetKey}`}>
                                                <UkPurchasedElectricity
                    counterpartyId={companyContext?.counterpartyId}
                    onTotalChange={handleElectricityDataChange}
                    onSaveAndNext={navigateToNextCategory}
                  />
                                          </div>
          )}

          {activeScope === 'scope2' && activeCategory === 'heat' && (
            <div className="w-full" key={`heat-${resetKey}`}>
                                                <UkPurchasedHeatSteam
                    counterpartyId={companyContext?.counterpartyId}
                    onTotalChange={handleHeatSteamDataChange}
                    onSaveAndNext={navigateToNextCategory}
                  />
                                          </div>
          )}

          {activeScope === 'scope3' && (
            <div className="w-full" key={`scope3-${resetKey}`}>
                                                    {activeCategory === 'purchasedGoods' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'capitalGoods' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'fuelEnergyActivities' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'upstreamTransportation' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'wasteGenerated' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'businessTravel' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'employeeCommuting' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'upstreamLeasedAssets' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'investments' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'downstreamTransportation' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'processingUseOfSoldProducts' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'endOfLifeTreatment' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'downstreamLeasedAssets' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === 'franchises' && (
                        <Scope3Section 
                          activeCategory={activeCategory} 
                          emissionData={emissionData} 
                          setEmissionData={setEmissionData} 
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}

                      {activeCategory === "facilitatedEmissions" && (
                        <Scope3Section
                          activeCategory={activeCategory}
                          emissionData={emissionData}
                          setEmissionData={setEmissionData}
                          onSaveAndNext={navigateToNextCategory}
                          companyContext={!!companyContext}
                          counterpartyId={companyContext?.counterpartyId}
                        />
                      )}
                                          </div>
          )}
            </>
          )}

          {calculationMode === 'manual' && !activeScope && (
            <div className="max-w-4xl">
                                                <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Factory className="h-8 w-8 text-gray-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Select a Category</h3>
                    <p className="text-gray-600 mb-6">
                      Choose a category from the sidebar to start calculating your organization's emissions.
                    </p>
                  </div>
                                          </div>
          )}
          {activeScope === "scope3" ? (
            <Scope3CalculationBridge activeCategory={activeCategory} emissionData={emissionData} />
          ) : null}
        </div>
      </CalculationWorkspace>

        {/* Bottom-right Continue button (only when coming from wizard or company context) */}
        {(hasWizardContext || companyContext) && (
          <div className="fixed right-6 bottom-6 z-40">
            <Button
              className="bg-[#1D9E75] hover:bg-[#22B87E] text-white shadow-lg px-5 py-2 rounded-lg"
              onClick={async () => {
                try {
                  // Prioritize wizard context - if coming from wizard, always return to finance-emission form
                  if (hasWizardContext) {
                    // Save company emissions if companyContext exists
                    if (companyContext) {
                      await saveCompanyEmissions(scopeTotals);
                    }
                    
                    // Original wizard flow - navigate back to finance emission form at calculation step
                    const saved = sessionStorage.getItem('esgWizardState');
                    const parsed = saved ? JSON.parse(saved) : {};
                    
                    // Pass emission data from calculator to the form
                    const totalEmissions = scopeTotals.total;
                    
                    // Auto-calculate verified/unverified emissions based on verification status
                    let verified_emissions = 0;
                    let unverified_emissions = 0;
                    const verificationStatus = parsed.formData?.verificationStatus || '';
                    if (verificationStatus === 'verified') {
                      verified_emissions = totalEmissions;
                      unverified_emissions = 0;
                    } else if (verificationStatus === 'unverified') {
                      unverified_emissions = totalEmissions;
                      verified_emissions = 0;
                    }
                    
                    const updatedState = {
                      ...parsed,
                      resumeAtCalculation: true, // Flag to resume at emission-calculation step
                      // Pass emission data to pre-fill the form
                      scope1Emissions: scopeTotals.scope1,
                      scope2Emissions: scopeTotals.scope2,
                      scope3Emissions: scopeTotals.scope3,
                      verified_emissions,
                      unverified_emissions,
                      totalEmissions: totalEmissions
                    };
                    
                    sessionStorage.setItem('esgWizardState', JSON.stringify(updatedState));
                    console.log('Navigating back to finance-emission with resumeAtCalculation flag');
                    navigate('/finance-emission', { state: { mode: wizardMode } });
                  } else if (companyContext) {
                    // Not from wizard, but has company context (e.g., editing from CompanyDetail)
                    await saveCompanyEmissions(scopeTotals);
                    navigate(companyContext.returnUrl);
                  }
                } catch (error) {
                  console.error('Error saving state:', error);
                  if (hasWizardContext) {
                    navigate('/finance-emission', { state: { mode: wizardMode } });
                  } else if (companyContext) {
                    navigate(companyContext.returnUrl);
                  } else {
                    navigate('/emission-calculator');
                  }
                }
              }}
            >
              {companyContext ? 'Save & Return' : (wizardMode === 'finance' ? 'Continue to Finance Emission' : 'Continue to Facilitated Emission')}
            </Button>
          </div>
        )}
    </GhgCalculatorLayout>
  );
};

export default UKCalculatorScreen;
