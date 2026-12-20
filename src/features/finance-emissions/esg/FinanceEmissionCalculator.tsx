import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Calculator, TrendingUp, Info, Building2, Users, Check, ChevronsUpDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { listFinancedEmissions } from "@/api/financed";
import { isSspLoanType, isUopLoanType } from "../config/loanTypeOptions";
import { UOP_REPORTABLE_BLOCKED_MESSAGE } from "../uop/reportableGuard";
import { SSP_REPORTABLE_BLOCKED_MESSAGE } from "../ssp/reportableGuard";
import { executePcafCalculation } from "../utils/executePcafCalculation";
import {
  PcafAuthorityError,
  financeWizardInputSignature,
  pcafCompanyTypeFromStructure,
} from "../utils/pcafAuthority";
import { FinancedScopeBreakdownPanel } from "../components/FinancedScopeBreakdownPanel";
import {
  questionnaireScopePayload,
  sumReportedScopes,
  type FinancedScopeBreakdown,
} from "../utils/financedScopeBreakdown";
import { ALL_FORMULAS, getFormulasByCategory } from '../config/corporateBondAndBusinessLoanFormulaConfigs';
import { PROJECT_FINANCE_FORMULAS } from '../config/projectFinanceFormulaConfigs';
import { MORTGAGE_FORMULAS } from '../config/mortgageFormulaConfigs';
import { SOVEREIGN_DEBT_FORMULAS } from '../config/sovereignDebtFormulaConfigs';
import { MOTOR_VEHICLE_LOAN_FORMULAS } from '../config/motorVehicleLoanFormulaConfigs';
import { COMMERCIAL_REAL_ESTATE_FORMULAS } from '../config/commercialRealEstateFormulaConfigs';
import { MortgageForm, Property } from '../forms/MortgageForm';
import { MortgageFinancialForm } from '../forms/MortgageFinancialForm';
import { SovereignDebtForm } from '../forms/SovereignDebtForm';
import { SovereignDebtFinancialForm } from '../forms/SovereignDebtFinancialForm';
import { MotorVehicleLoanForm } from '../forms/MotorVehicleLoanForm';
import { MotorVehicleLoanFinancialForm } from '../forms/MotorVehicleLoanFinancialForm';
import { CommercialRealEstatePropertiesForm, CommercialRealEstateProperty as CREProperty } from '../forms/CommercialRealEstatePropertiesForm';
import { CommercialRealEstateForm } from '../forms/CommercialRealEstateForm';
import { CommercialRealEstateFinancialForm } from '../forms/CommercialRealEstateFinancialForm';
import { FacilitatedEmissionForm } from '../forms/FacilitatedEmissionForm';
import EnergyEmissionInputs from '../forms/EnergyEmissionInputs';
import SectorProxyInputs from '../forms/SectorProxyInputs';
import { tryLoadFactorSheetViaApi } from "@/api/factorDualRead";
import { smartConvertUnit } from '../utils/unitConversions';
import { formatNumberWithCommas, parseFormattedNumber, handleFormattedNumberChange } from '../utils/numberFormatting';
import { FormattedNumberInput } from "@/components/shared/finance/FormattedNumberInput";
import { ReportingPeriodControl } from "@/components/enterprise/ReportingPeriodControl";
import { readSelectedReportingYear } from "@/features/emission-calculator/results/reportingYear";
import { PcafFinancingPositionPanel } from "../financing/PcafFinancingPositionPanel";
import {
  bindingFields,
  outstandingNumber,
  type PcafBindingSelection,
} from "../financing/pcafFinancingBinding";
import { FieldTooltip } from "@/components/shared/finance/FieldTooltip";
import { ComputedBox, FIELD_INPUT, FieldGrid, FormField, InputSection } from "../forms/InputLayout";
import { methodDisplayLabel } from "../utils/methodDisplayLabels";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { CalculationStepDto, EmissionResultRow, FinanceFormValue, FinanceMode } from "../types/contracts";
import { supabase } from "@/integrations/supabase/client";
import {
  clonePropertyList,
  ensureFinancingInstanceId,
  extractFinancingInstanceId,
  identityFieldsForSave,
} from "@/utils/financedExposureIdentity";

function recordedOutstanding(value: unknown): number | null {
  if (value == null || value === "") return null;
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) ? amount : null;
}

function outstandingFinancingMessage(value: unknown): string | null {
  const amount = recordedOutstanding(value);
  if (amount == null) return "Outstanding financing is missing.";
  if (amount <= 0) return "Outstanding financing must be greater than 0.";
  return null;
}

/** Map persisted financed-emissions inputs back into calculator form fields. */
function formDataFromSavedInputs(inputs: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const src = inputs || {};
  const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  return {
    outstandingLoan: recordedOutstanding(src.outstandingLoan ?? src.outstanding_amount),
    sharePrice: num(src.sharePrice ?? src.share_price),
    outstandingShares: num(src.outstandingShares ?? src.outstanding_shares),
    totalDebt: num(src.totalDebt ?? src.total_debt),
    minorityInterest: num(src.minorityInterest ?? src.minority_interest),
    preferredStock: num(src.preferredStock ?? src.preferred_stock),
    totalEquity: num(src.totalEquity ?? src.total_equity),
    totalProjectEquity: num(src.totalProjectEquity ?? src.total_project_equity),
    totalProjectDebt: num(src.totalProjectDebt ?? src.total_project_debt),
    energy_consumption: num(src.energy_consumption ?? src.energyConsumption),
    emission_factor: num(src.emission_factor ?? src.emissionFactor),
    average_emission_factor: num(src.average_emission_factor ?? src.averageEmissionFactor),
    floor_area: num(src.floor_area ?? src.floorArea),
    estimated_energy_consumption_from_labels: num(
      src.estimated_energy_consumption_from_labels ?? src.estimatedEnergyConsumptionFromLabels
    ),
    estimated_energy_consumption_from_statistics: num(
      src.estimated_energy_consumption_from_statistics ?? src.estimatedEnergyConsumptionFromStatistics
    ),
    number_of_buildings: num(src.number_of_buildings ?? src.numberOfBuildings),
    factor_grid_country: src.factor_grid_country ?? src.factorGridCountry ?? "",
    cbecs_category: src.cbecs_category ?? src.cbecsCategory ?? "",
    production: num(src.production),
    production_emission_factor: num(src.production_emission_factor ?? src.productionEmissionFactor),
    process_emissions: num(src.process_emissions ?? src.processEmissions),
    company_revenue: num(src.company_revenue ?? src.companyRevenue),
    sector_intensity: num(src.sector_intensity ?? src.sectorIntensity),
    asset_turnover_ratio: num(src.asset_turnover_ratio ?? src.assetTurnoverRatio),
    pp_adjusted_gdp: num(src.pp_adjusted_gdp),
    sovereign_country_name: src.sovereign_country_name || "",
    verified_country_emissions: num(src.verified_country_emissions),
    unverified_country_emissions: num(src.unverified_country_emissions),
    total_vehicle_emissions: num(src.total_vehicle_emissions ?? src.totalVehicleEmissions),
    total_value_at_origination: num(src.total_value_at_origination ?? src.totalValueAtOrigination),
    vehicle_entries: Array.isArray(src.vehicle_entries) ? src.vehicle_entries : src.vehicleEntries,
    properties: Array.isArray(src.properties) ? src.properties : undefined,
    commercialProperties: Array.isArray(src.commercialProperties)
      ? src.commercialProperties
      : Array.isArray(src.commercial_properties)
        ? src.commercial_properties
        : undefined,
    pcaf_formula_id: src.pcaf_formula_id || src.pcafFormulaId || "",
  };
}



interface CalculationResult {
  attributionFactor: number;
  financeEmission: number;
  totalProductOutput: number;
  evic: number;
  dataQualityScore?: number;
  methodology?: string;
  calculationSteps?: CalculationStepDto[];
  authority?: "backend" | "preview";
  inputFingerprint?: string;
  scopeBreakdown?: FinancedScopeBreakdown;
}

interface FinanceEmissionCalculatorProps {
  hasEmissions?: string;
  verificationStatus?: string;
  corporateStructure?: string; // 'listed' or 'unlisted'
  loanTypes?: Array<{ type: string; quantity: number }>; // Array of loan type objects with quantity
  calculationMethod?: string;
  calculationMethods?: Record<string, string>;
  counterpartyId?: string; // Prefer this when provided
  preferredFacilityId?: string;
  preferredSnapshotId?: string;
  scope1Emissions?: number | null;
  scope2Emissions?: number | null;
  scope3Emissions?: number | null;
  verifiedEmissions?: number;
  unverifiedEmissions?: number;
  activeTab: FinanceMode;
  onTabChange?: (tab: FinanceMode) => void;
  onResults?: (
    results: EmissionResultRow[],
    formData?: Record<string, unknown>
  ) => void;
}

type ProductionFactorRow = {
  category: string;
  subCategory: string;
  materialName: string;
  declaredUnit: string;
  factorKg: number;
};

const MATERIAL_FACTOR_DATASET = "ice_embodied_carbon_v5";

function defaultMortgageProperties(): Property[] {
  return [
    {
      id: "1",
      name: "Property 1",
      propertyValueAtOrigination: 0,
      actualEnergyConsumption: 0,
      actualEnergyConsumptionUnit: "MWh",
      supplierSpecificEmissionFactor: 0,
      supplierSpecificEmissionFactorUnit: "tCO2e/MWh",
      averageEmissionFactor: 0,
      averageEmissionFactorUnit: "tCO2e/MWh",
      estimatedEnergyConsumptionFromLabels: 0,
      estimatedEnergyConsumptionFromLabelsUnit: "MWh",
      estimatedEnergyConsumptionFromStatistics: 0,
      estimatedEnergyConsumptionFromStatisticsUnit: "MWh",
      floorArea: 0,
    },
  ];
}

function defaultCreProperties(): CREProperty[] {
  return [
    {
      id: "1",
      name: "Property 1",
      propertyValueAtOrigination: 0,
    },
  ];
}

const normalizeDeclaredUnit = (value: unknown): string => {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return "kg";
  if (raw === "each" || raw === "unit" || raw === "units") return "units";
  if (raw === "m²" || raw === "square meter" || raw === "square meters") return "m2";
  if (raw === "m3" || raw === "m³" || raw === "cubic meter" || raw === "cubic meters") return "cubic-meters";
  return raw;
};

const productionFactorUnitFor = (declaredUnit: string) => {
  switch (normalizeDeclaredUnit(declaredUnit)) {
    case "kg": return "kgCO2e/kg";
    case "m": return "kgCO2e/m";
    case "m2": return "kgCO2e/m2";
    case "units": return "kgCO2e/unit";
    case "barrels": return "kgCO2e/barrel";
    case "cubic-meters": return "kgCO2e/cubic-meters";
    default: return `kgCO2e/${normalizeDeclaredUnit(declaredUnit)}`;
  }
};

const productionUnitLabel = (unit: string) => {
  switch (unit) {
    case "kg": return "kg";
    case "m": return "m";
    case "m2": return "m²";
    case "units": return "units";
    case "barrels": return "barrels";
    case "cubic-meters": return "m³";
    case "tonnes": return "Tonnes";
    case "mt": return "Mt";
    default: return unit;
  }
};

const formatFactorText = (value: string) => {
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned
    .replace(/\bMotar\b/gi, "Mortar")
    .replace(/\bM2\b/g, "m2");
};

const normalizeFactorDenominator = (unit: string): string => {
  const raw = unit.split("/")[1] ?? "";
  return normalizeDeclaredUnit(raw);
};

const convertProductionFactorValue = (value: number, fromUnit: string, toUnit: string): number => {
  if (!Number.isFinite(value) || fromUnit === toUnit) return value;
  const fromDen = normalizeFactorDenominator(fromUnit);
  const toDen = normalizeFactorDenominator(toUnit);
  if (fromDen !== toDen) return value;
  const fromIsKg = fromUnit.toLowerCase().startsWith("kgco2e/");
  const toIsKg = toUnit.toLowerCase().startsWith("kgco2e/");
  if (fromIsKg === toIsKg) return value;
  return fromIsKg ? value / 1000 : value * 1000;
};

export const FinanceEmissionCalculator: React.FC<FinanceEmissionCalculatorProps> = ({
  hasEmissions: propHasEmissions,
  verificationStatus: propVerificationStatus,
  corporateStructure: propCorporateStructure,
  loanTypes: propLoanTypes = [],
  calculationMethod: propCalculationMethod = '',
  calculationMethods: propCalculationMethods = {},
  counterpartyId: propCounterpartyId,
  preferredFacilityId,
  preferredSnapshotId,
  scope1Emissions: propScope1,
  scope2Emissions: propScope2,
  scope3Emissions: propScope3,
  verifiedEmissions: propVerifiedEmissions,
  unverifiedEmissions: propUnverifiedEmissions,
  activeTab,
  onTabChange,
  onResults
}) => {
  const { toast } = useToast();
  
  // Build expanded loan instances from quantities (e.g., 2 mortgages => [mortgage#1, mortgage#2])
  const expandedLoanTypes = React.useMemo(() => {
    const list: Array<{ type: string; instance: number; key: string }> = [];
    (propLoanTypes || []).forEach(({ type, quantity }) => {
      if (isUopLoanType(type) || isSspLoanType(type)) return;
      const qty = Math.max(1, Number(quantity) || 1);
      for (let i = 0; i < qty; i++) {
        list.push({ type, instance: i + 1, key: `${type}#${i + 1}` });
      }
    });
    return list;
  }, [propLoanTypes]);

  // Support navigating across all loan instances
  const [currentLoanIndex, setCurrentLoanIndex] = useState(0);
  const typeLabels: { [key: string]: string } = {
    'corporate-bond': 'Corporate Bond',
    'business-loan': 'Business Loan',
    'project-finance': 'Project Finance',
    'mortgage': 'Mortgage',
    'sovereign-debt': 'Sovereign Debt',
    'motor-vehicle-loan': 'Motor Vehicle Loan',
    'commercial-real-estate': 'Commercial Real Estate',
    'use-of-proceeds': 'Use of Proceeds Structures',
    'securitization-structured-products': 'Securitization & Structured Products',
  };

  // Per-loan-instance form data store so duplicate types don't overwrite each other
  const [perLoanFormData, setPerLoanFormData] = useState<Record<string, Record<string, unknown>>>({});
  const mortgagePropertiesRef = useRef<Record<string, Property[]>>({});
  const crePropertiesRef = useRef<Record<string, CREProperty[]>>({});
  const financingInstanceIdsRef = useRef<Record<string, string>>({});

  const persistCurrentLoanForm = (loanInstanceKey: string, data: Record<string, unknown>) => {
    if (!loanInstanceKey) return;
    setPerLoanFormData(prev => ({ ...prev, [loanInstanceKey]: data }));
  };

  // Clamp index if the incoming selection shrinks
  useEffect(() => {
    if (currentLoanIndex >= expandedLoanTypes.length) {
      setCurrentLoanIndex(Math.max(0, expandedLoanTypes.length - 1));
    }
  }, [expandedLoanTypes.length]);

  const [properties, setProperties] = useState<Property[]>(defaultMortgageProperties());

  // Commercial Real Estate Properties (simpler - only needs property value)
  const [commercialProperties, setCommercialProperties] = useState<CREProperty[]>(defaultCreProperties());
  console.log('🔄 FinanceEmissionCalculator - Initial props:', {
    propVerifiedEmissions,
    propUnverifiedEmissions,
    propHasEmissions,
    propVerificationStatus,
    activeTab,
    propLoanTypes,
    expandedLoanTypes: expandedLoanTypes.length
  });
  
  const [formData, setFormData] = useState({
    totalAssetsValue: 0,
    outstandingLoan: null as number | null,
    totalEmission: 0,
    sharePrice: 0,
    outstandingShares: 0,
    totalDebt: 0,
    totalEquity: 0,
    minorityInterest: 0,
    preferredStock: 0,
    property_value: 0,
    // Mortgage-specific fields (shared with commercial real estate)
    // Fields are defined below in commercial real estate section
    // PCAF specific fields
    verified_emissions: propVerifiedEmissions || 0,
    unverified_emissions: propUnverifiedEmissions || 0,
    emissions: 0, // Combined Energy Consumption × Emission Factor
    processEmissions: 0,
    production: 0,
    sectorEmissions: 0,
    sectorRevenue: 0,
    sectorAssets: 0,
    assetTurnoverRatio: 0,
    companyRevenue: 0,
    process_emissions: 0,
    energy_entry_mode: 'enter',
    // Sovereign debt specific fields
    sovereign_country_name: '',
    pp_adjusted_gdp: 0,
    ppp_gdp_year: 0,
    ppp_gdp_used_fallback: false,
    verified_country_emissions: 0,
    verified_emissions_country_name: '',
    unverified_country_emissions: 0,
    proxy_country_emissions: 0,
    proxy_sovereign_country_name: '',
    proxy_pp_adjusted_gdp: 0,
    proxy_ppp_gdp_year: 0,
    proxy_ppp_gdp_used_fallback: false,
    sector_key: '',
    sector_code: '',
    sector_name: '',
    sector_intensity: 0,
    sector_intensity_unit: '',
    intensity_country_name: '',
    energy_consumption: 0,
    energy_consumption_unit: 'kWh',
    emission_factor: 0,
    emission_factor_unit: 'tCO2e/tonne',
    energy_type: 'electricity',
    factor_library: 'EPA',
    electricity_mode: 'grid',
    factor_activity: '',
    factor_fuel: '',
    factor_unit: '',
    factor_grid_country: '',
    factor_dataset: '',
    factor_raw_kg: 0,
    electricity_total_kwh: 0,
    electricity_grid_pct: 0,
    electricity_renewable_pct: 0,
    electricity_other_pct: 0,
    electricity_grid_factor: 0,
    electricity_other_sources: [] as Array<Record<string, unknown>>,
    // Motor vehicle loan specific fields
    total_value_at_origination: 0,
    total_vehicle_emissions: 0, // Auto-calculated from vehicle details (tCO2e)
    vehicle_entries: [] as Array<Record<string, unknown>>,
    fuel_consumption: 0,
    fuel_consumption_unit: 'L',
    distance_traveled: 0,
    efficiency: 0,
    vehicle_emission_factor: 0,
    vehicle_emission_factor_unit: 'tCO2e/L',
    // Commercial real estate specific fields
    property_value_at_origination: 0,
    total_emission: 0, // Total emission from questionnaire (Scope 1 + Scope 2 + Scope 3) = actual energy consumption × supplier specific emission factor
    average_emission_factor: 0,
    average_emission_factor_unit: 'tCO2e/kWh',
    estimated_energy_consumption_from_labels: 0,
    estimated_energy_consumption_from_labels_unit: 'kWh/m²',
    estimated_energy_consumption_from_statistics: 0,
    estimated_energy_consumption_from_statistics_unit: 'kWh',
    floor_area: 0,
    number_of_buildings: 0,
    // Project finance specific fields
    totalProjectEquity: 0,
    totalProjectDebt: 0,
    // Emission units
    verified_emissionsUnit: 'tCO2e',
    unverified_emissionsUnit: 'tCO2e',
    productionCategory: '',
    productionSubCategory: '',
    productionMaterial: '',
  });
  // Shared company financials used across all loan forms when multiple are selected
  const [sharedCompanyData, setSharedCompanyData] = useState({
    sharePrice: 0,
    outstandingShares: 0,
    totalDebt: 0,
    totalEquity: 0,
    minorityInterest: 0,
    preferredStock: 0
  });
  const [productionFactorRows, setProductionFactorRows] = useState<ProductionFactorRow[]>([]);
  const [loadingProductionFactors, setLoadingProductionFactors] = useState(false);
  const [materialOpen, setMaterialOpen] = useState(false);
  const [materialSearch, setMaterialSearch] = useState("");
  const updateSharedCompanyData = (field: keyof typeof sharedCompanyData, value: number) => {
    setSharedCompanyData(prev => ({ ...prev, [field]: value }));
  };

  // Save EVIC values to questionnaire for sharing across loan types
  const saveEVICToQuestionnaire = async (evicData: typeof sharedCompanyData) => {
    if (!resolvedCounterpartyId) {
      console.warn('No counterpartyId available for saving EVIC data');
      return;
    }

    try {
      const { PortfolioClient } = await import('@/integrations/supabase/portfolioClient');
      
      // Calculate EVIC and Total Equity + Debt values
      const evic = corporateStructure === 'listed' 
        ? (evicData.sharePrice || 0) * (evicData.outstandingShares || 0) + (evicData.totalDebt || 0) + (evicData.minorityInterest || 0) + (evicData.preferredStock || 0)
        : 0;
      
      const totalEquityPlusDebt = corporateStructure === 'unlisted'
        ? (evicData.totalEquity || 0) + (evicData.totalDebt || 0)
        : 0;

      // Update questionnaire with EVIC data for THIS specific company
      await PortfolioClient.upsertCounterpartyQuestionnaire({
        counterparty_id: resolvedCounterpartyId,
        corporate_structure: corporateStructure,
        has_emissions: false, // This will be updated by the main questionnaire
        scope1_emissions: 0,
        scope2_emissions: 0,
        scope3_emissions: 0,
        verification_status: 'unverified',
        verifier_name: null,
        evic: evic > 0 ? evic : null,
        total_equity_plus_debt: totalEquityPlusDebt > 0 ? totalEquityPlusDebt : null,
        share_price: evicData.sharePrice || null,
        outstanding_shares: evicData.outstandingShares || null,
        total_debt: evicData.totalDebt || null,
        minority_interest: evicData.minorityInterest || null,
        preferred_stock: evicData.preferredStock || null,
        total_equity: evicData.totalEquity || null
      });

      console.log('Saved EVIC data to questionnaire for company:', {
        counterpartyId: resolvedCounterpartyId,
        evic,
        totalEquityPlusDebt,
        corporateStructure,
        evicData
      });
    } catch (error) {
      console.error('Error saving EVIC to questionnaire:', error);
    }
  };

  // Calculate shared EVIC/Total Equity + Debt once and cache it
  const getSharedDenominatorValue = (corporateStructure: string) => {
    // If shared data is empty, try to get it from the first loan
    const hasSharedData = sharedCompanyData.sharePrice > 0 || sharedCompanyData.totalEquity > 0;
    let dataToUse = sharedCompanyData;
    
    if (!hasSharedData && propLoanTypes.length > 1) {
      // Prefer first business-loan / corporate-bond instance (forms keyed as type#n), not propLoanTypes[0].type alone.
      const companyKeys = Object.keys(perLoanFormData).filter(
        (k) => k.startsWith('business-loan') || k.startsWith('corporate-bond')
      );
      const fallbackKey =
        companyKeys[0] ||
        Object.keys(perLoanFormData)[0] ||
        `${propLoanTypes[0].type}#0`;
      const firstLoanData = perLoanFormData[fallbackKey] || perLoanFormData[propLoanTypes[0].type];
      if (firstLoanData) {
        console.log('Shared data empty, using company-loan form data:', fallbackKey, firstLoanData);
        dataToUse = {
          sharePrice: firstLoanData.sharePrice || 0,
          outstandingShares: firstLoanData.outstandingShares || 0,
          totalDebt: firstLoanData.totalDebt || 0,
          minorityInterest: firstLoanData.minorityInterest || 0,
          preferredStock: firstLoanData.preferredStock || 0,
          totalEquity: firstLoanData.totalEquity || 0
        };
      }
    }

    if (corporateStructure === 'listed') {
      // EVIC = Market Cap + Total Debt + Minority Interest + Preferred Stock
      const marketCap = (dataToUse.sharePrice || 0) * (dataToUse.outstandingShares || 0);
      const evic = marketCap + (dataToUse.totalDebt || 0) + (dataToUse.minorityInterest || 0) + (dataToUse.preferredStock || 0);
      console.log('Shared EVIC calculation:', {
        sharePrice: dataToUse.sharePrice,
        outstandingShares: dataToUse.outstandingShares,
        totalDebt: dataToUse.totalDebt,
        minorityInterest: dataToUse.minorityInterest,
        preferredStock: dataToUse.preferredStock,
        marketCap,
        evic,
        dataSource: hasSharedData ? 'sharedData' : 'firstLoanData'
      });
      return evic;
    } else {
      // Total Equity + Debt for unlisted companies
      const totalEquityPlusDebt = (dataToUse.totalEquity || 0) + (dataToUse.totalDebt || 0);
      console.log('Shared Total Equity + Debt calculation:', {
        totalEquity: dataToUse.totalEquity,
        totalDebt: dataToUse.totalDebt,
        totalEquityPlusDebt,
        dataSource: hasSharedData ? 'sharedData' : 'firstLoanData'
      });
      return totalEquityPlusDebt;
    }
  };
  const initialFormDataRef = useRef<any>(null);
  const prevFormulaIdsRef = useRef<string>('');
  
  // Sync shared data when loan index changes
  useEffect(() => {
    syncSharedDataFromAnyLoan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLoanIndex]); // Only depend on currentLoanIndex, not perLoanFormData (object reference changes)

  // Load EVIC values from shared company data when switching loans
  useEffect(() => {
    if (expandedLoanTypes.length > 1) {
      const evicFields = ['sharePrice', 'outstandingShares', 'totalDebt', 'minorityInterest', 'preferredStock', 'totalEquity'];
      const hasSharedEVICData = evicFields.some(field => sharedCompanyData[field] > 0);
      
      if (hasSharedEVICData) {
        setFormData(prev => {
          const updated = { ...prev };
          let hasChanges = false;
          evicFields.forEach(field => {
            if (sharedCompanyData[field] > 0 && prev[field] !== sharedCompanyData[field]) {
              updated[field] = sharedCompanyData[field];
              hasChanges = true;
            }
          });
          // Only return new object if there are actual changes
          return hasChanges ? updated : prev;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLoanIndex]); // Only depend on currentLoanIndex, not sharedCompanyData (to prevent loops)

  // Removed this useEffect - it was causing infinite loops with sharedCompanyData
  // The shared data is already synced in the above useEffect when currentLoanIndex changes

  useEffect(() => {
    if (!initialFormDataRef.current) {
      initialFormDataRef.current = formData;
    }
  }, []);
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [multiResults, setMultiResults] = useState<
    Array<{
      type: string;
      label: string;
      attributionFactor: number;
      financeEmission: number;
      denominatorLabel: string;
      denominatorValue: number;
      dataQualityScore?: number;
      scopeBreakdown?: FinancedScopeBreakdown;
    }>
  >([]);
  const [selectedFormula, setSelectedFormula] = useState<string>('');
  const [isCalculating, setIsCalculating] = useState(false);
  const calcGenerationRef = useRef(0);
  const inputsVersionRef = useRef(0);
  const lastCounterpartyRef = useRef<string | null>(null);
  
  // Use props from ESGWizard questionnaire
  const hasEmissions = propHasEmissions || '';
  const verificationStatus = propVerificationStatus || '';
  const corporateStructure = propCorporateStructure || '';
  const companyType = pcafCompanyTypeFromStructure(corporateStructure);
  const currentLoan = expandedLoanTypes.length > 0 ? expandedLoanTypes[currentLoanIndex] : undefined;
  const loanType = currentLoan?.type || '';
  const loanInstanceKey = currentLoan?.key || '';
  const currentLoanLabel = currentLoan ? (typeLabels[loanType] || loanType) : '—';
  // Resolve counterpartyId from prop first, then URL/state
  const resolvedCounterpartyId = (() => {
    if (propCounterpartyId) return propCounterpartyId;
    const urlParams = new URLSearchParams(window.location.search);
    const locationState = (window.history.state?.usr || {}) as {
      counterpartyId?: string;
      counterparty?: string;
      id?: string;
    };
    return (
      urlParams.get('counterpartyId') ||
      locationState?.counterpartyId ||
      locationState?.counterparty ||
      locationState?.id ||
      ''
    );
  })();

  const [bindingsByLoan, setBindingsByLoan] = useState<Record<string, PcafBindingSelection>>({});
  const reportingYear = readSelectedReportingYear();
  const currentBinding = loanInstanceKey ? bindingsByLoan[loanInstanceKey] || null : null;

  const persistInstanceIds = (map: Record<string, string>) => {
    financingInstanceIdsRef.current = map;
    try {
      if (resolvedCounterpartyId) {
        sessionStorage.setItem(
          `financingInstanceIds:${resolvedCounterpartyId}:finance`,
          JSON.stringify(map),
        );
      }
    } catch {
      /* ignore quota */
    }
  };

  const idForLoanKey = (key: string): string => {
    const bound = bindingsByLoan[key];
    if (bound?.instanceKey) {
      if (financingInstanceIdsRef.current[key] !== bound.instanceKey) {
        persistInstanceIds({ ...financingInstanceIdsRef.current, [key]: bound.instanceKey });
      }
      return bound.instanceKey;
    }
    const ensured = ensureFinancingInstanceId(financingInstanceIdsRef.current, key);
    persistInstanceIds(ensured.map);
    return ensured.id;
  };

  const inputsWithBinding = (key: string, inputs: Record<string, unknown>): Record<string, unknown> => {
    const bound = bindingsByLoan[key];
    if (!bound) return inputs;
    const amount = outstandingNumber(bound.outstandingAmount);
    return {
      ...inputs,
      ...(amount == null ? {} : { outstanding_amount: amount }),
      ...bindingFields(bound),
    };
  };

  const mortgagePropertiesFor = (key: string): Property[] => {
    if (!key) return defaultMortgageProperties();
    if (!mortgagePropertiesRef.current[key]) {
      mortgagePropertiesRef.current[key] = defaultMortgageProperties();
    }
    return mortgagePropertiesRef.current[key];
  };

  const crePropertiesFor = (key: string): CREProperty[] => {
    if (!key) return defaultCreProperties();
    if (!crePropertiesRef.current[key]) {
      crePropertiesRef.current[key] = defaultCreProperties();
    }
    return crePropertiesRef.current[key];
  };

  const persistMortgageProperties = (key: string, next: Property[]) => {
    const cloned = clonePropertyList(next, defaultMortgageProperties());
    mortgagePropertiesRef.current = { ...mortgagePropertiesRef.current, [key]: cloned };
    return cloned;
  };

  const persistCreProperties = (key: string, next: CREProperty[]) => {
    const cloned = clonePropertyList(next, defaultCreProperties());
    crePropertiesRef.current = { ...crePropertiesRef.current, [key]: cloned };
    return cloned;
  };

  const writeMortgageProperties = (key: string, next: Property[]) => {
    const cloned = persistMortgageProperties(key, next);
    if (key === loanInstanceKey) {
      setProperties((prev) =>
        financeWizardInputSignature(prev) === financeWizardInputSignature(cloned) ? prev : cloned
      );
    }
  };

  const writeCreProperties = (key: string, next: CREProperty[]) => {
    const cloned = persistCreProperties(key, next);
    if (key === loanInstanceKey) {
      setCommercialProperties((prev) =>
        financeWizardInputSignature(prev) === financeWizardInputSignature(cloned) ? prev : cloned
      );
    }
  };

  useEffect(() => {
    if (!resolvedCounterpartyId) return;
    try {
      const raw = sessionStorage.getItem(`financingInstanceIds:${resolvedCounterpartyId}:finance`);
      financingInstanceIdsRef.current = raw ? JSON.parse(raw) : {};
    } catch {
      financingInstanceIdsRef.current = {};
    }
  }, [resolvedCounterpartyId]);

  // Resume prior asset-class rows (e.g. Project Finance) with saved fields + instance ids
  // so Edit updates the same row, and adding Vehicle Loan keeps the old total.
  const hydratedCounterpartyRef = useRef<string>("");
  useEffect(() => {
    if (activeTab !== "finance") return;
    if (!resolvedCounterpartyId || expandedLoanTypes.length === 0) return;
    const hydrateKey = `${resolvedCounterpartyId}:${expandedLoanTypes.map((l) => l.key).join(",")}`;
    if (hydratedCounterpartyRef.current === hydrateKey) return;
    let cancelled = false;

    (async () => {
      try {
        const rows = await listFinancedEmissions({
          counterparty_id: resolvedCounterpartyId,
          calc_kind: "finance",
        });
        if (cancelled) return;
        const components = (rows || []).filter(
          (r) => r.formula_id && r.formula_id !== "aggregate"
        );
        if (components.length === 0) {
          hydratedCounterpartyRef.current = hydrateKey;
          return;
        }

        const byFormula = new Map<string, typeof components>();
        for (const row of components) {
          const fid = String(row.formula_id);
          const list = byFormula.get(fid) || [];
          list.push(row);
          byFormula.set(fid, list);
        }

        const nextForms: Record<string, Record<string, unknown>> = {};
        const nextIds: Record<string, string> = { ...financingInstanceIdsRef.current };

        for (const inst of expandedLoanTypes) {
          const list = byFormula.get(inst.type) || [];
          const row = list[inst.instance - 1];
          if (!row) continue;
          const instanceId = extractFinancingInstanceId(row.inputs) || extractFinancingInstanceId(row);
          if (instanceId) nextIds[inst.key] = instanceId;
          const mapped = formDataFromSavedInputs(row.inputs || {});
          nextForms[inst.key] = mapped;
          if (Array.isArray(mapped.properties) && mapped.properties.length) {
            mortgagePropertiesRef.current[inst.key] = clonePropertyList(
              mapped.properties as Property[],
              defaultMortgageProperties()
            );
          }
          if (Array.isArray(mapped.commercialProperties) && mapped.commercialProperties.length) {
            crePropertiesRef.current[inst.key] = clonePropertyList(
              mapped.commercialProperties as CREProperty[],
              defaultCreProperties()
            );
          }
        }

        persistInstanceIds(nextIds);
        setPerLoanFormData((prev) => ({ ...nextForms, ...prev })); // local edits win over hydrate
        // Seed the visible form from the current instance when empty
        const currentKey = expandedLoanTypes[currentLoanIndex]?.key;
        if (currentKey && nextForms[currentKey]) {
          setFormData((prev) => {
            const hasValues =
              Number(prev.outstandingLoan || 0) > 0 ||
              Number(prev.totalProjectEquity || 0) > 0 ||
              Number(prev.totalProjectDebt || 0) > 0;
            return hasValues ? prev : { ...prev, ...nextForms[currentKey] };
          });
          const formulaId = String(nextForms[currentKey].pcaf_formula_id || "");
          if (formulaId) setSelectedFormula(formulaId);
        }
        hydratedCounterpartyRef.current = hydrateKey;
      } catch (err) {
        console.warn("Could not hydrate prior financed-emission forms:", err);
        hydratedCounterpartyRef.current = hydrateKey;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTab, resolvedCounterpartyId, expandedLoanTypes, currentLoanIndex]);

  const calcInputsSignature = financeWizardInputSignature({
    formData,
    selectedFormula,
    currentLoanIndex,
    properties,
    commercialProperties,
    sharedCompanyData,
    perLoanFormData,
    companyType,
  });

  useEffect(() => {
    inputsVersionRef.current += 1;
  }, [calcInputsSignature]);

  // Debug props
  console.log('FinanceEmissionCalculator props:', {
    propHasEmissions,
    propVerificationStatus,
    propCorporateStructure,
    hasEmissions,
    verificationStatus,
    corporateStructure,
    loanType,
    propCounterpartyId,
    resolvedCounterpartyId,
    propScope1,
    propScope2,
    propScope3
  });

  // When switching loan type: restore saved form if exists; otherwise reset to initial blank
  useEffect(() => {
    if (!loanInstanceKey) return;
    const saved = perLoanFormData[loanInstanceKey];
    if (saved && typeof saved === 'object') {
      setFormData(saved);
    } else if (initialFormDataRef.current) {
      setFormData(initialFormDataRef.current);
    }
    setProperties(clonePropertyList(mortgagePropertiesFor(loanInstanceKey), defaultMortgageProperties()));
    setCommercialProperties(clonePropertyList(crePropertiesFor(loanInstanceKey), defaultCreProperties()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanInstanceKey, currentLoanIndex]);

  // Reset loan amounts only when the counterparty changes. Emission-prop updates
  // must not wipe outstanding/equity/debt mid-calculation (that raced the PCAF request).
  useEffect(() => {
    const verified = propVerifiedEmissions || 0;
    const unverified = propUnverifiedEmissions || 0;
    const returnedTotalEmissions = sumReportedScopes(propScope1, propScope2, propScope3) ?? 0;
    const counterpartyChanged = lastCounterpartyRef.current !== (resolvedCounterpartyId || null);
    lastCounterpartyRef.current = resolvedCounterpartyId || null;

    if (!counterpartyChanged) {
      setFormData((prev) => {
        if (
          prev.verified_emissions === verified &&
          prev.unverified_emissions === unverified &&
          prev.emissions === returnedTotalEmissions
        ) {
          return prev;
        }
        return {
          ...prev,
          verified_emissions: verified,
          unverified_emissions: unverified,
          emissions: returnedTotalEmissions,
        };
      });
      return;
    }

    setSharedCompanyData({
      sharePrice: 0,
      outstandingShares: 0,
      totalDebt: 0,
      minorityInterest: 0,
      preferredStock: 0,
      totalEquity: 0
    });
    setFormData((prev) => ({
      ...prev,
      outstandingLoan: null as number | null,
      verified_emissions: verified,
      unverified_emissions: unverified,
      emissions: returnedTotalEmissions,
      energyConsumption: 0,
      emissionFactor: 0,
      totalDebt: 0,
      totalEquity: 0,
      minorityInterest: 0,
      preferredStock: 0,
      sharePrice: 0,
      outstandingShares: 0
    }));
    setPerLoanFormData({});
  }, [resolvedCounterpartyId, propVerifiedEmissions, propUnverifiedEmissions, propScope1, propScope2, propScope3]);

  // No auto-filling - always start fresh

  // Always start fresh - no auto-filling from database

  // No auto-saving - data is only saved when user completes the form

  const methodForLoan = (loanTypeParam: string) =>
    propCalculationMethods?.[loanTypeParam] || propCalculationMethod;

  // Get available formulas based on questionnaire answers for a given loan type
  const getAvailableFormulasForLoan = (loanTypeParam: string) => {
    if (isUopLoanType(loanTypeParam) || isSspLoanType(loanTypeParam)) {
      return [];
    }
    const isListed = corporateStructure === 'listed';
    const isProjectFinance = loanTypeParam === 'project-finance';
    const isMortgage = loanTypeParam === 'mortgage';
    const isSovereignDebt = loanTypeParam === 'sovereign-debt';
    const isMotorVehicleLoan = loanTypeParam === 'motor-vehicle-loan';
    const isCommercialRealEstate = loanTypeParam === 'commercial-real-estate';
    const propCalculationMethod = methodForLoan(loanTypeParam);
    
    // Handle Commercial Real Estate formulas — always by method card (no emissions questionnaire)
    if (isCommercialRealEstate) {
      const allowed = ['1a', '1b', '2a', '2b', '3'];
      const method = allowed.includes(propCalculationMethod) ? propCalculationMethod : null;
      return COMMERCIAL_REAL_ESTATE_FORMULAS.filter(
        (f) => method ? f.optionCode === method : allowed.includes(f.optionCode)
      );
    }
    
    // Handle Motor Vehicle Loan formulas — by progressive capability / method (Table 10.1-6)
    if (isMotorVehicleLoan) {
      const allowed = ['1a', '1b', '2a', '2b', '3a', '3b'];
      const method = allowed.includes(propCalculationMethod) ? propCalculationMethod : null;
      return MOTOR_VEHICLE_LOAN_FORMULAS.filter(
        (f) => method ? f.optionCode === method : allowed.includes(f.optionCode)
      );
    }
    
    // Handle Sovereign Debt formulas — always by method card (Table 10.1-7)
    if (isSovereignDebt) {
      const allowed = ['1a', '1b', '2a', '3a', '3b'];
      const method = allowed.includes(propCalculationMethod) ? propCalculationMethod : null;
      return SOVEREIGN_DEBT_FORMULAS.filter(
        (f) => method ? f.optionCode === method : allowed.includes(f.optionCode)
      );
    }
    
    // Handle Project Finance formulas
    if (isProjectFinance) {
      if (hasEmissions === 'yes') {
        if (verificationStatus === 'verified') {
          return PROJECT_FINANCE_FORMULAS.filter(f => f.id === '1a-project-finance');
        } else if (verificationStatus === 'unverified') {
          return PROJECT_FINANCE_FORMULAS.filter(f => f.id === '1b-project-finance');
        }
      } else if (hasEmissions === 'no') {
        const allowed = ['2a', '2b', '3a', '3c'];
        const method = allowed.includes(propCalculationMethod) ? propCalculationMethod : null;
        return PROJECT_FINANCE_FORMULAS.filter(
          (f) => method ? f.optionCode === method : allowed.includes(f.optionCode)
        );
      }
    }
    
    // Handle Mortgage formulas — always by method card (no emissions questionnaire)
    if (isMortgage) {
      const allowed = ['1a', '1b', '2a', '2b', '3'];
      const method = allowed.includes(propCalculationMethod) ? propCalculationMethod : null;
      return MORTGAGE_FORMULAS.filter(
        (f) => method ? f.optionCode === method : allowed.includes(f.optionCode)
      );
    }
    
    const matchListing = (id: string) =>
      isListed ? id.endsWith('-listed-equity') : id.includes('unlisted-equity');

    // Corporate Bond & Business Loan: 1a/1b from questionnaire, or the method picked when there is no company GHG
    if (loanTypeParam === 'corporate-bond' || loanTypeParam === 'business-loan') {
      if (hasEmissions === 'yes') {
        if (verificationStatus === 'verified') {
          return ALL_FORMULAS.filter((f) => f.id === (isListed ? '1a-listed-equity' : '1a-unlisted-equity'));
        }
        if (verificationStatus === 'unverified') {
          return ALL_FORMULAS.filter((f) => f.id === (isListed ? '1b-listed-equity' : '1b-unlisted-equity'));
        }
      } else if (hasEmissions === 'no') {
        const allowed = ['2a', '2b', '3a', '3c'];
        const method = allowed.includes(propCalculationMethod) ? propCalculationMethod : null;
        return ALL_FORMULAS.filter(
          (f) => matchListing(f.id) && (method ? f.optionCode === method : allowed.includes(f.optionCode))
        );
      }
      return [];
    }

    if (hasEmissions === 'yes') {
      if (verificationStatus === 'verified') {
        return isListed ? 
          ALL_FORMULAS.filter(f => f.id === '1a-listed-equity') :
          ALL_FORMULAS.filter(f => f.id === '1a-unlisted-equity');
      } else if (verificationStatus === 'unverified') {
        return isListed ? 
          ALL_FORMULAS.filter(f => f.id === '1b-listed-equity') :
          ALL_FORMULAS.filter(f => f.id === '1b-unlisted-equity');
      }
    } else if (hasEmissions === 'no') {
      return ALL_FORMULAS.filter(
        (f) => matchListing(f.id) && (f.optionCode === '2a' || f.optionCode === '2b')
      );
    }
    
    return [];
  };

  // Backward-compatible accessor for current loan type
  const getAvailableFormulas = () => getAvailableFormulasForLoan(loanType);

  const availableFormulas = getAvailableFormulas();

  // Auto-select formula if only one is available
  useEffect(() => {
    // Create stable formula IDs array to prevent unnecessary re-runs
    const formulaIds = availableFormulas.map(f => f.id).join(',');
    
    // Only run if formulas actually changed
    if (formulaIds === prevFormulaIdsRef.current) return;
    prevFormulaIdsRef.current = formulaIds;
    
    if (availableFormulas.length === 1) {
      if (selectedFormula !== availableFormulas[0].id) {
        setSelectedFormula(availableFormulas[0].id);
      }
    } else if (availableFormulas.length > 1 && !selectedFormula) {
      // Auto-select the first formula (2a for hasEmissions="no")
      setSelectedFormula(availableFormulas[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanType, hasEmissions, verificationStatus, propCalculationMethod, propCalculationMethods]);



  const addProperty = () => {
    const newProperty: Property = {
      id: Date.now().toString(),
      name: `Property ${properties.length + 1}`,
      propertyValueAtOrigination: 0,
      actualEnergyConsumption: 0,
      actualEnergyConsumptionUnit: 'MWh',
      supplierSpecificEmissionFactor: 0,
      supplierSpecificEmissionFactorUnit: 'tCO2e/MWh',
      averageEmissionFactor: 0,
      averageEmissionFactorUnit: 'tCO2e/MWh',
      estimatedEnergyConsumptionFromLabels: 0,
      estimatedEnergyConsumptionFromLabelsUnit: 'MWh',
      estimatedEnergyConsumptionFromStatistics: 0,
      estimatedEnergyConsumptionFromStatisticsUnit: 'MWh',
      floorArea: 0,
      totalEmission: 0 // For Option 2a: Total emission = Estimated Energy Consumption from Energy Labels × Floor Area × Average Emission Factor
    };
    writeMortgageProperties(loanInstanceKey, [...properties, newProperty]);
  };

  const removeProperty = (id: string) => {
    if (properties.length > 1) {
      writeMortgageProperties(loanInstanceKey, properties.filter(property => property.id !== id));
    }
  };

  const updateProperty = (id: string, field: keyof Property, value: string | number) => {
    writeMortgageProperties(
      loanInstanceKey,
      properties.map(property =>
        property.id === id ? { ...property, [field]: value } : property
      ),
    );
  };

  // Commercial Real Estate property management functions
  const addCommercialProperty = () => {
    const newProperty: CREProperty = {
      id: Date.now().toString(),
      name: `Property ${commercialProperties.length + 1}`,
      propertyValueAtOrigination: 0
    };
    writeCreProperties(loanInstanceKey, [...commercialProperties, newProperty]);
  };

  const removeCommercialProperty = (id: string) => {
    if (commercialProperties.length > 1) {
      writeCreProperties(
        loanInstanceKey,
        commercialProperties.filter(property => property.id !== id),
      );
    }
  };

  const updateCommercialProperty = (id: string, field: keyof CREProperty, value: string | number) => {
    writeCreProperties(
      loanInstanceKey,
      commercialProperties.map(property =>
        property.id === id ? { ...property, [field]: value } : property
      ),
    );
  };


  // Get the correct value for EVIC fields (prioritize shared data)
  const getEVICFieldValue = (field: string) => {
    const evicFields = ['sharePrice', 'outstandingShares', 'totalDebt', 'minorityInterest', 'preferredStock', 'totalEquity'];
    if (evicFields.includes(field) && expandedLoanTypes.length > 1) {
      // If we have shared data, use it
      if (sharedCompanyData[field] > 0) {
        return sharedCompanyData[field];
      }
    }
    // Otherwise use form data
    return formData[field] || 0;
  };

  const updateFormData = (field: string, value: FinanceFormValue) => {
    // Prevent editing of auto-filled emissions when user has emissions
    if (hasEmissions === 'yes' && (field === 'verified_emissions' || field === 'unverified_emissions')) {
      return;
    }
    setFormData(prev => {
      const next = { ...prev, [field]: value } as typeof prev;
      if (loanInstanceKey) {
        persistCurrentLoanForm(loanInstanceKey, next);
      }
      
      // If this is an EVIC-related field, update ALL loan forms with the same value
      if (expandedLoanTypes.length > 1) {
        const evicFields = ['sharePrice', 'outstandingShares', 'totalDebt', 'minorityInterest', 'preferredStock', 'totalEquity'];
        if (evicFields.includes(field)) {
          console.log('Updating EVIC field across all loans:', { field, value, currentLoanIndex, loanType });
          
          // Update shared company data
          setSharedCompanyData(prev => {
            const updated = { ...prev, [field]: value };
            console.log('Updated shared company data:', updated);
            return updated;
          });
          
          // Update ALL loan forms with the same EVIC value (including current one)
          setPerLoanFormData(prev => {
            const updated = { ...prev };
            Object.keys(updated).forEach(loanKey => {
              updated[loanKey] = {
                ...updated[loanKey],
                [field]: value
              };
              console.log(`Updated ${loanKey} with ${field}:`, value);
            });
            return updated;
          });
        }
      }
      
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const loadProductionFactors = async () => {
      setLoadingProductionFactors(true);
      try {
        let rows = await tryLoadFactorSheetViaApi({
          datasetCodes: [MATERIAL_FACTOR_DATASET],
          nameHints: ["ICE embodied carbon", "Finance_production_Unit"],
        });

        if (!rows || rows.length === 0) {
          const refClient = (supabase as any).schema ? (supabase as any).schema("ref") : supabase;
          const { data: dataset } = await refClient
            .from("factor_datasets")
            .select("id, code")
            .eq("code", MATERIAL_FACTOR_DATASET)
            .maybeSingle();
          if (dataset?.id) {
            const { data: fallbackRows } = await refClient
              .from("factor_rows")
              .select("category, label, unit, kg_co2e, attributes")
              .eq("dataset_id", dataset.id)
              .order("category", { ascending: true })
              .order("label", { ascending: true });
            rows = fallbackRows ?? [];
          }
        }

        const parsed = (rows ?? [])
          .map((row) => {
            const record = row as Record<string, unknown>;
            const attrs = (record.attributes ?? {}) as Record<string, unknown>;
            const category = String(record.category ?? record.Category ?? "").trim();
            const materialName = String(record.label ?? record.material_name ?? record.Materials ?? "").trim();
            const declaredUnit = normalizeDeclaredUnit(
              record.unit ?? record.declared_unit ?? record["Declared Units"] ?? "kg"
            );
            const subCategory = String(
              attrs.sub_category ?? record.sub_category ?? record["Sub Category"] ?? ""
            ).trim();
            const factorRaw = record.kg_co2e ?? record.ec_value ?? record["Embodied Carbon - kgCO2e/kg"];
            const factorKg = typeof factorRaw === "number" ? factorRaw : Number(factorRaw);
            if (!category || !materialName || !Number.isFinite(factorKg)) return null;
            return { category, subCategory, materialName, declaredUnit, factorKg };
          })
          .filter((row): row is ProductionFactorRow => !!row);

        if (!cancelled) setProductionFactorRows(parsed);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed loading production factors", error);
        }
      } finally {
        if (!cancelled) setLoadingProductionFactors(false);
      }
    };
    void loadProductionFactors();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync shared data from any loan that has EVIC data when switching between loans
  const syncSharedDataFromAnyLoan = () => {
    if (expandedLoanTypes.length > 1) {
      const evicFields = ['sharePrice', 'outstandingShares', 'totalDebt', 'minorityInterest', 'preferredStock', 'totalEquity'];
      
      // Find any loan that has EVIC data
      let sourceLoanData = null;
      for (const loanType of expandedLoanTypes) {
        const loanData = perLoanFormData[loanType.key];
        if (loanData) {
          const hasEVICData = evicFields.some(field => loanData[field] && loanData[field] > 0);
          if (hasEVICData) {
            sourceLoanData = loanData;
            console.log('Found EVIC data in loan:', loanType.type, loanData);
            break;
          }
        }
      }
      
      if (sourceLoanData) {
        console.log('Syncing shared data from loan with EVIC data:', sourceLoanData);
        setSharedCompanyData(prev => {
          const updated = { ...prev };
          evicFields.forEach(field => {
            if (sourceLoanData[field] && sourceLoanData[field] > 0) {
              updated[field] = sourceLoanData[field];
            }
          });
          console.log('Synced shared company data:', updated);
          return updated;
        });

        // Also pre-fill the current form with EVIC data if it's empty
        setFormData(prev => {
          const updated = { ...prev };
          evicFields.forEach(field => {
            if (sourceLoanData[field] && sourceLoanData[field] > 0 && (!prev[field] || prev[field] === 0)) {
              updated[field] = sourceLoanData[field];
              console.log(`Pre-filling ${field} with value:`, sourceLoanData[field]);
            }
          });
          return updated;
        });
      }
    }
  };

  const getDataQualityColor = (score: number) => {
    switch (score) {
      case 1: return 'bg-green-100 text-green-800 border-green-200';
      case 2: return 'bg-blue-100 text-blue-800 border-blue-200';
      case 3: return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 4: return 'bg-orange-100 text-orange-800 border-orange-200';
      case 5: return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Validate that all loan forms are filled when there are multiple loans
  const validateAllLoanForms = (): { isValid: boolean; errors: Array<{ loanKey: string; loanLabel: string; error: string }> } => {
    const errors: Array<{ loanKey: string; loanLabel: string; error: string }> = [];
    
    // If only one loan, validation will happen in calculateFinanceEmission
    if (expandedLoanTypes.length <= 1) {
      return { isValid: true, errors: [] };
    }

    const useShared = expandedLoanTypes.length > 1;

    for (const inst of expandedLoanTypes) {
      const loanData = (perLoanFormData[inst.key] || formData) as typeof formData; // fallback to current formData
      const loanType = inst.type;
      const loanLabel = `${typeLabels[loanType] || loanType} #${inst.instance}`;

      // Check if formula is selected (needed for each loan calculation)
      const formulas = getAvailableFormulasForLoan(loanType);
      const selectedId = formulas.length === 1 ? formulas[0].id : selectedFormula;
      if (!selectedId) {
        errors.push({
          loanKey: inst.key,
          loanLabel,
          error: `Please select a formula for ${loanLabel}`
        });
        continue;
      }

      // Validate based on loan type
      if (loanType === 'mortgage') {
        const outstandingMessage = outstandingFinancingMessage(loanData.outstandingLoan);
        if (outstandingMessage) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `${outstandingMessage} (${loanLabel})`
          });
        }
        const totalPropertyValue = mortgagePropertiesFor(inst.key).reduce(
          (sum, p) => sum + p.propertyValueAtOrigination,
          0,
        );
        if (totalPropertyValue === 0) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `At least one property with value is required for ${loanLabel}`
          });
        }
        const mortgageOpt = getAvailableFormulasForLoan(loanType).find((f) => f.id === selectedId)?.optionCode;
        if (mortgageOpt === '1a' && (!loanData.energy_consumption || !loanData.emission_factor)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Actual energy (kWh) and supplier emission factor are required for ${loanLabel} (Score 1)` });
        }
        if (mortgageOpt === '1b' && (!loanData.energy_consumption || !loanData.emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Actual energy (kWh) and average grid factor (country) are required for ${loanLabel} (Score 2)` });
        }
        if (mortgageOpt === '2a' && (!loanData.estimated_energy_consumption_from_labels || !loanData.floor_area || !loanData.average_emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Estimated whole-building energy, floor area financed, and average grid factor are required for ${loanLabel} (Score 3)` });
        }
        if (mortgageOpt === '2b' && (!loanData.cbecs_category || !loanData.estimated_energy_consumption_from_statistics || !loanData.floor_area || !loanData.average_emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Building type, floor area (sqft), and grid EF are required for ${loanLabel} (Score 4)` });
        }
        if (mortgageOpt === '3' && (!loanData.cbecs_category || !loanData.estimated_energy_consumption_from_statistics || !loanData.number_of_buildings || !loanData.average_emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Building type, building count, and grid EF are required for ${loanLabel} (Score 5)` });
        }
      } else if (loanType === 'commercial-real-estate') {
        const outstandingMessage = outstandingFinancingMessage(loanData.outstandingLoan);
        if (outstandingMessage) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `${outstandingMessage} (${loanLabel})`
          });
        }
        const totalPropertyValue = crePropertiesFor(inst.key).reduce(
          (sum, p) => sum + p.propertyValueAtOrigination,
          0,
        );
        if (totalPropertyValue === 0) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `At least one property with value at origination is required for ${loanLabel}`
          });
        }
        const creOpt = getAvailableFormulasForLoan(loanType).find((f) => f.id === selectedId)?.optionCode;
        if (creOpt === '1a' && (!loanData.energy_consumption || !loanData.emission_factor)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Actual energy (kWh) and supplier emission factor are required for ${loanLabel} (Score 1)` });
        }
        if (creOpt === '1b' && (!loanData.energy_consumption || !loanData.emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Actual energy (kWh) and average grid factor (country) are required for ${loanLabel} (Score 2)` });
        }
        if (creOpt === '2a' && (!loanData.estimated_energy_consumption_from_labels || !loanData.floor_area || !loanData.average_emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Estimated whole-building energy, floor area financed, and average grid factor are required for ${loanLabel} (Score 3)` });
        }
        if (creOpt === '2b' && (!loanData.cbecs_category || !loanData.estimated_energy_consumption_from_statistics || !loanData.floor_area || !loanData.average_emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Building type, floor area (sqft), and grid EF are required for ${loanLabel} (Score 4)` });
        }
        if (creOpt === '3' && (!loanData.cbecs_category || !loanData.estimated_energy_consumption_from_statistics || !loanData.number_of_buildings || !loanData.average_emission_factor || !loanData.factor_grid_country)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Building type, building count, and grid EF are required for ${loanLabel} (Score 5)` });
        }
      } else if (loanType === 'motor-vehicle-loan') {
        const outstandingMessage = outstandingFinancingMessage(loanData.outstandingLoan);
        if (outstandingMessage) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `${outstandingMessage} (${loanLabel})`
          });
        }
        if (loanData.total_value_at_origination === 0 || !loanData.total_value_at_origination) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `Total value at origination is required for ${loanLabel}`
          });
        }
        if (loanData.total_vehicle_emissions === 0 || !loanData.total_vehicle_emissions) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `Total Vehicle Emissions is required for ${loanLabel}. Please add vehicle details and calculate emissions.`
          });
        }
      } else if (loanType === 'sovereign-debt') {
        const outstandingMessage = outstandingFinancingMessage(loanData.outstandingLoan);
        if (outstandingMessage) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `${outstandingMessage} (${loanLabel})`
          });
        }
        if (!loanData.sovereign_country_name && (!loanData.pp_adjusted_gdp || loanData.pp_adjusted_gdp === 0)) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `Select a sovereign country with PPP-adjusted GDP for ${loanLabel}`
          });
        }
        
        // Check formula-specific requirements
        const formulas = getAvailableFormulasForLoan(loanType);
        const formula = formulas.find(f => f.id === selectedId) || formulas[0];
        if (formula?.optionCode === '1a') {
          if (loanData.verified_country_emissions === 0 || !loanData.verified_country_emissions) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Verified Country Emissions is required for ${loanLabel}`
            });
          }
        } else if (formula?.optionCode === '1b') {
          if (loanData.unverified_country_emissions === 0 || !loanData.unverified_country_emissions) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Unverified Country Emissions is required for ${loanLabel}`
            });
          }
        } else if (formula?.optionCode === '2a') {
          if (!loanData.energy_consumption || !loanData.emission_factor) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Country energy is required for ${loanLabel} (Score 3)`
            });
          }
        } else if (formula?.optionCode === '3a') {
          if (!loanData.sectorRevenue || !loanData.sector_intensity || !loanData.sector_key) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Revenue per sector and a sector with intensity data are required for ${loanLabel} (Score 4)`
            });
          }
        } else if (formula?.optionCode === '3b') {
          if (!loanData.proxy_country_emissions) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Proxy country GHG is required for ${loanLabel} (Score 5)`
            });
          }
          if (!loanData.proxy_sovereign_country_name && !loanData.proxy_pp_adjusted_gdp) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Select a proxy country with PPP-adjusted GDP for ${loanLabel} (Score 5)`
            });
          }
        }
      } else if (loanType === 'project-finance') {
        const outstandingMessage = outstandingFinancingMessage(loanData.outstandingLoan);
        if (outstandingMessage) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `${outstandingMessage} (${loanLabel})`
          });
        }
        const pfFormula = getAvailableFormulasForLoan(loanType).find((f) => f.id === selectedId);
        const pfOpt = pfFormula?.optionCode;
        const totalProjectEquityPlusDebt = (loanData.totalProjectEquity || 0) + (loanData.totalProjectDebt || 0);
        if (pfOpt !== '3c' && totalProjectEquityPlusDebt === 0) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `Total Project Equity + Debt is required for ${loanLabel}`
          });
        }
        if (pfOpt === '2a') {
          if (!loanData.energy_consumption || loanData.energy_consumption === 0) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Energy consumption is required for ${loanLabel} (Score 2)`
            });
          }
          if (!loanData.emission_factor || loanData.emission_factor === 0) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Emission factor is required for ${loanLabel} (Score 2)`
            });
          }
        }
        if (pfOpt === '2b' && (!loanData.production || !loanData.emission_factor)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Production and emission factor are required for ${loanLabel} (Score 3)` });
        }
        if (pfOpt === '3a' && (!loanData.companyRevenue || !loanData.sector_intensity || !loanData.sector_key)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `Project revenue and a sector with intensity are required for ${loanLabel} (Score 4)` });
        }
        if (pfOpt === '3c' && (!loanData.assetTurnoverRatio || !loanData.sector_intensity || !loanData.sector_key)) {
          errors.push({ loanKey: inst.key, loanLabel, error: `ATR and a sector with intensity are required for ${loanLabel} (Score 5)` });
        }
      } else {
        // For corporate-bond, business-loan, etc.
        const outstandingMessage = outstandingFinancingMessage(loanData.outstandingLoan);
        if (outstandingMessage) {
          errors.push({
            loanKey: inst.key,
            loanLabel,
            error: `${outstandingMessage} (${loanLabel})`
          });
        }

        // Check EVIC/Total Equity + Debt based on corporate structure
        if (corporateStructure === 'listed') {
          let evic = 0;
          if (useShared) {
            evic = getSharedDenominatorValue('listed');
          } else {
            evic = ((loanData.sharePrice || 0) * (loanData.outstandingShares || 0) + (loanData.totalDebt || 0) + (loanData.minorityInterest || 0) + (loanData.preferredStock || 0));
          }
          if (evic === 0) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `EVIC (Enterprise Value including Cash) is required for ${loanLabel}. Please fill in share price, outstanding shares, total debt, minority interest, and preferred stock.`
            });
          }
        } else {
          // Unlisted company
          let totalEquityPlusDebt = 0;
          if (useShared) {
            totalEquityPlusDebt = getSharedDenominatorValue('unlisted');
          } else {
            totalEquityPlusDebt = ((loanData.totalEquity || 0) + (loanData.totalDebt || 0));
          }
          if (totalEquityPlusDebt === 0) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Total Equity + Debt is required for ${loanLabel}. Please fill in total equity and total debt.`
            });
          }
        }

        if (
          (loanType === 'corporate-bond' || loanType === 'business-loan') &&
          isEnergyEfOption2a(loanType, selectedId)
        ) {
          if (!loanData.energy_consumption || loanData.energy_consumption === 0) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Energy consumption is required for ${loanLabel} (Score 2)`
            });
          }
          if (!loanData.emission_factor || loanData.emission_factor === 0) {
            errors.push({
              loanKey: inst.key,
              loanLabel,
              error: `Emission factor is required for ${loanLabel} (Score 2)`
            });
          }
        }

        if (loanType === 'corporate-bond' || loanType === 'business-loan') {
          const opt = getAvailableFormulasForLoan(loanType).find((f) => f.id === selectedId)?.optionCode;
          if (opt === '2b' && (!loanData.production || !loanData.emission_factor)) {
            errors.push({ loanKey: inst.key, loanLabel, error: `Production and emission factor are required for ${loanLabel} (Score 3)` });
          }
          if (opt === '3a' && (!loanData.companyRevenue || !loanData.sector_intensity || !loanData.sector_key)) {
            errors.push({ loanKey: inst.key, loanLabel, error: `Company revenue and a sector with intensity are required for ${loanLabel} (Score 4)` });
          }
          if (opt === '3c' && (!loanData.assetTurnoverRatio || !loanData.sector_intensity || !loanData.sector_key)) {
            errors.push({ loanKey: inst.key, loanLabel, error: `ATR and a sector with intensity are required for ${loanLabel} (Score 5)` });
          }
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  };

  const calculateSingleLoan = async (
    loanTypeKey: string,
    loanFormData: typeof formData,
    options?: {
      mortgageProperties?: Property[];
      commercialProperties?: CREProperty[];
      loanInstanceKey?: string;
    },
  ) => {
    const useShared = expandedLoanTypes.length > 1;
    const formulas = getAvailableFormulasForLoan(loanTypeKey);
    const selectedId = formulas.length === 1
      ? formulas[0].id
      : (formulas.find((formula) => formula.id === selectedFormula)?.id || formulas[0]?.id || selectedFormula);
    if (!selectedId) {
      throw new Error('No formula selected for ' + (typeLabels[loanTypeKey] || loanTypeKey));
    }

    const mortgageProps = options?.mortgageProperties || properties;
    const creProps = options?.commercialProperties || commercialProperties;

    // Calculate totals for mortgages and commercial real estate if applicable
    const totalPropertyValueAtOrigination = loanTypeKey === 'mortgage'
      ? mortgageProps.reduce((sum, property) => sum + property.propertyValueAtOrigination, 0)
      : loanTypeKey === 'commercial-real-estate'
      ? creProps.reduce((sum, property) => sum + property.propertyValueAtOrigination, 0)
      : 0;
    const totalActualEnergyConsumption = loanTypeKey === 'mortgage'
      ? mortgageProps.reduce((sum, property) => sum + smartConvertUnit(property.actualEnergyConsumption, property.actualEnergyConsumptionUnit), 0)
      : 0;

    const weightedAverageSupplierEmissionFactor = loanTypeKey === 'mortgage' && totalActualEnergyConsumption > 0 ? 
      mortgageProps.reduce((sum, property) => {
        const convertedEnergy = smartConvertUnit(property.actualEnergyConsumption, property.actualEnergyConsumptionUnit);
        const convertedEmissionFactor = smartConvertUnit(property.supplierSpecificEmissionFactor, property.supplierSpecificEmissionFactorUnit);
        return sum + (convertedEnergy * convertedEmissionFactor);
      }, 0) / totalActualEnergyConsumption : 0;

    // Validate minimal fields per type (keep existing validations brief here)
    if (loanTypeKey === 'mortgage') {
      if (totalPropertyValueAtOrigination === 0) throw new Error('Property value at origination must be greater than 0.');
      const outstandingMessage = outstandingFinancingMessage(loanFormData.outstandingLoan);
      if (outstandingMessage) throw new Error(outstandingMessage);
    }

    if (isCreActualEnergyOption(loanTypeKey, selectedId)) {
      const propertyOpt = formulas.find((f) => f.id === selectedId)?.optionCode;
      if (propertyOpt === '1a' && (!loanFormData.energy_consumption || !loanFormData.emission_factor)) {
        throw new Error('Enter actual building energy (kWh) and the supplier emission factor for Score 1.');
      }
      if (propertyOpt === '1b' && (!loanFormData.energy_consumption || !loanFormData.emission_factor || !loanFormData.factor_grid_country)) {
        throw new Error('Enter actual building energy (kWh) and select a country for the average grid factor (Score 2).');
      }
    }
    const propertyOpt = formulas.find((f) => f.id === selectedId)?.optionCode;
    if (loanTypeKey === 'mortgage' || loanTypeKey === 'commercial-real-estate') {
      if (propertyOpt === '2a' && (!loanFormData.estimated_energy_consumption_from_labels || !loanFormData.floor_area || !loanFormData.average_emission_factor || !loanFormData.factor_grid_country)) {
        throw new Error('Estimated whole-building energy, floor area financed, and average grid factor are required for Score 3.');
      }
      if (propertyOpt === '2b' && (!loanFormData.cbecs_category || !loanFormData.estimated_energy_consumption_from_statistics || !loanFormData.floor_area || !loanFormData.average_emission_factor || !loanFormData.factor_grid_country)) {
        throw new Error('Building type, floor area (sqft), and grid EF are required for Score 4.');
      }
      if (propertyOpt === '3' && (!loanFormData.cbecs_category || !loanFormData.estimated_energy_consumption_from_statistics || !loanFormData.number_of_buildings || !loanFormData.average_emission_factor || !loanFormData.factor_grid_country)) {
        throw new Error('Building type, building count, and grid EF are required for Score 5.');
      }
    }

    if (isEnergyEfOption2a(loanTypeKey, selectedId)) {
      if (!loanFormData.energy_consumption) {
        throw new Error('Energy consumption must be greater than 0 for Score 2.');
      }
      if (!loanFormData.emission_factor) {
        throw new Error('Emission factor must be greater than 0 for Score 2. Select an emissions rate.');
      }
    }

    // Calculate total assets value based on corporate structure (use shared when multi)
    // IMPORTANT: When multiple loans, use shared EVIC/Total Equity + Debt from first form
    const totalAssetsValue = corporateStructure === 'listed' ? 
      ((useShared ? sharedCompanyData.sharePrice : loanFormData.sharePrice) || 0) * ((useShared ? sharedCompanyData.outstandingShares : loanFormData.outstandingShares) || 0) + ((useShared ? sharedCompanyData.totalDebt : loanFormData.totalDebt) || 0) + ((useShared ? sharedCompanyData.minorityInterest : loanFormData.minorityInterest) || 0) + ((useShared ? sharedCompanyData.preferredStock : loanFormData.preferredStock) || 0) :
      ((useShared ? sharedCompanyData.totalDebt : loanFormData.totalDebt) || 0) + ((useShared ? sharedCompanyData.totalEquity : loanFormData.totalEquity) || 0);

    const pcafInputs = {
      outstanding_amount: loanFormData.outstandingLoan,
      total_assets: totalAssetsValue,
      evic: corporateStructure === 'listed' ? totalAssetsValue : totalAssetsValue,
      total_equity_plus_debt: totalAssetsValue,
      sharePrice: (useShared ? sharedCompanyData.sharePrice : loanFormData.sharePrice) || 0,
      outstandingShares: (useShared ? sharedCompanyData.outstandingShares : loanFormData.outstandingShares) || 0,
      totalDebt: (useShared ? sharedCompanyData.totalDebt : loanFormData.totalDebt) || 0,
      minorityInterest: (useShared ? sharedCompanyData.minorityInterest : loanFormData.minorityInterest) || 0,
      preferredStock: (useShared ? sharedCompanyData.preferredStock : loanFormData.preferredStock) || 0,
      totalEquity: corporateStructure === 'unlisted' ? ((useShared ? sharedCompanyData.totalEquity : loanFormData.totalEquity) || 0) : 0,
      totalProjectEquity: loanFormData.totalProjectEquity || 0,
      totalProjectDebt: loanFormData.totalProjectDebt || 0,
      pp_adjusted_gdp: loanFormData.pp_adjusted_gdp || 0,
      sovereign_country_name: loanFormData.sovereign_country_name || '',
      ppp_gdp_year: loanFormData.ppp_gdp_year || 0,
      ppp_gdp_used_fallback: loanFormData.ppp_gdp_used_fallback || false,
      verified_country_emissions: loanFormData.verified_country_emissions || 0,
      verified_emissions_country_name: loanFormData.verified_emissions_country_name || '',
      unverified_country_emissions: loanFormData.unverified_country_emissions || 0,
      proxy_country_emissions: loanFormData.proxy_country_emissions || 0,
      proxy_sovereign_country_name: loanFormData.proxy_sovereign_country_name || '',
      proxy_pp_adjusted_gdp: loanFormData.proxy_pp_adjusted_gdp || 0,
      proxy_ppp_gdp_year: loanFormData.proxy_ppp_gdp_year || 0,
      proxy_ppp_gdp_used_fallback: loanFormData.proxy_ppp_gdp_used_fallback || false,
      sector_key: loanFormData.sector_key || '',
      sector_code: loanFormData.sector_code || '',
      sector_name: loanFormData.sector_name || '',
      sector_intensity: loanFormData.sector_intensity || 0,
      sector_intensity_unit: loanFormData.sector_intensity_unit || '',
      intensity_country_name: loanFormData.intensity_country_name || '',
      total_value_at_origination: loanFormData.total_value_at_origination || 0,
      total_vehicle_emissions: loanFormData.total_vehicle_emissions || 0, // Already tCO2e from MotorVehicleLoanForm
      vehicle_entries: (loanFormData.vehicle_entries as Array<Record<string, unknown>>) || [],
      fuel_consumption: smartConvertUnit(loanFormData.fuel_consumption || 0, loanFormData.fuel_consumption_unit),
      distance_traveled: loanFormData.distance_traveled || 0,
      efficiency: loanFormData.efficiency || 0,
      emission_factor: loanFormData.emission_factor || 0,
      vehicle_emission_factor: smartConvertUnit(loanFormData.vehicle_emission_factor || 0, loanFormData.vehicle_emission_factor_unit),
      verified_emissions: smartConvertUnit(loanFormData.verified_emissions || 0, loanFormData.verified_emissionsUnit),
      unverified_emissions: smartConvertUnit(loanFormData.unverified_emissions || 0, loanFormData.unverified_emissionsUnit),
      ...questionnaireScopePayload(propScope1, propScope2, propScope3),
      ...buildEnergyPcafFields(loanFormData, loanTypeKey, selectedId),
      production: loanFormData.production || 0,
      process_emissions: loanFormData.process_emissions || 0,
      company_revenue: loanFormData.companyRevenue || 0,
      sector_emissions: loanFormData.sectorEmissions || 0,
      sector_revenue: loanFormData.sectorRevenue || 0,
      sector_assets: loanFormData.sectorAssets || 0,
      asset_turnover_ratio: loanFormData.assetTurnoverRatio || 0,
      calculation_method: propCalculationMethod || '',
      property_value: loanFormData.property_value || 0,
        property_value_at_origination: loanTypeKey === 'mortgage' ? totalPropertyValueAtOrigination : 
          loanTypeKey === 'commercial-real-estate' ? totalPropertyValueAtOrigination : 
          (loanFormData.property_value_at_origination || 0),
        total_emission: loanTypeKey === 'sovereign-debt' ? (loanFormData.total_emission || 0) : (loanFormData.total_emission || 0),
        actual_energy_consumption: loanTypeKey === 'mortgage' ? totalActualEnergyConsumption : 0,
        supplier_specific_emission_factor: loanTypeKey === 'mortgage' ? weightedAverageSupplierEmissionFactor : 0,
        average_emission_factor: smartConvertUnit(loanFormData.average_emission_factor || 0, loanFormData.average_emission_factor_unit) || loanFormData.average_emission_factor || 0,
      estimated_energy_consumption_from_labels: loanFormData.estimated_energy_consumption_from_labels || 0,
      estimated_energy_consumption_from_statistics: loanFormData.estimated_energy_consumption_from_statistics || 0,
      floor_area: loanFormData.floor_area || 0,
      number_of_buildings: loanFormData.number_of_buildings || 0,
      factor_library: loanFormData.factor_library || 'EPA',
      factor_grid_country: loanFormData.factor_grid_country || '',
      factor_dataset: loanFormData.factor_dataset || '',
    } as Record<string, unknown>;

    const boundInputs = inputsWithBinding(options?.loanInstanceKey || loanInstanceKey, pcafInputs);

    const pcafResult = await executePcafCalculation({
      loanTypeKey,
      formulaId: selectedId,
      pcafInputs: boundInputs,
      companyType,
      counterparty_id: propCounterpartyId ?? null,
      persist: false,
    });

    let denominatorValue: number;
    let denominatorLabel: string;
    if (loanTypeKey === 'mortgage') {
      denominatorValue = totalPropertyValueAtOrigination;
      denominatorLabel = 'Total Property Value at Origination';
    } else if (loanTypeKey === 'sovereign-debt') {
      const ppAdjustedGDP = loanFormData.pp_adjusted_gdp || 0;
      denominatorValue = ppAdjustedGDP;
      denominatorLabel = 'PP-Adjusted GDP';
    } else if (loanTypeKey === 'motor-vehicle-loan') {
      denominatorValue = loanFormData.total_value_at_origination || 0;
      denominatorLabel = 'Total Value at Origination';
    } else if (loanTypeKey === 'commercial-real-estate') {
      denominatorValue = totalPropertyValueAtOrigination; // Use aggregated property value from commercialProperties
      denominatorLabel = 'Total Property Value at Origination';
    } else if (loanTypeKey === 'project-finance') {
      denominatorValue = (loanFormData.totalProjectEquity || 0) + (loanFormData.totalProjectDebt || 0);
      denominatorLabel = 'Total Project Equity + Debt';
    } else if (corporateStructure === 'listed') {
      // For listed companies: ALWAYS use shared EVIC value when multiple loans exist
      // This ensures all loans use the same EVIC calculated from form 1
      denominatorValue = getSharedDenominatorValue('listed');
      if (denominatorValue === 0) {
        // Fallback to individual calculation if shared is not available
        denominatorValue = ((loanFormData.sharePrice || 0) * (loanFormData.outstandingShares || 0) + (loanFormData.totalDebt || 0) + (loanFormData.minorityInterest || 0) + (loanFormData.preferredStock || 0));
        console.log('Using individual EVIC (shared not available) for loan:', loanTypeKey, 'Value:', denominatorValue);
      } else {
        console.log('Using shared EVIC for loan:', loanTypeKey, 'Value:', denominatorValue);
      }
      denominatorLabel = 'EVIC';
    } else {
      // For unlisted companies: ALWAYS use shared Total Equity + Debt value when multiple loans exist
      // This ensures all loans use the same Total Equity + Debt calculated from form 1
      denominatorValue = getSharedDenominatorValue('unlisted');
      if (denominatorValue === 0) {
        // Fallback to individual calculation if shared is not available
        denominatorValue = ((loanFormData.totalEquity || 0) + (loanFormData.totalDebt || 0));
        console.log('Using individual Total Equity + Debt (shared not available) for loan:', loanTypeKey, 'Value:', denominatorValue);
      } else {
        console.log('Using shared Total Equity + Debt for loan:', loanTypeKey, 'Value:', denominatorValue);
      }
      denominatorLabel = 'Total Equity + Debt';
    }

    if (pcafResult.authority !== "backend") {
      throw new PcafAuthorityError(
        "INVALID_RESPONSE",
        "Local preview cannot be saved as a reportable result."
      );
    }

    return {
      attributionFactor: pcafResult.attributionFactor,
      financeEmission: pcafResult.financedEmissions,
      denominatorLabel,
      denominatorValue,
      dataQualityScore: pcafResult.dataQualityScore,
      methodology: pcafResult.methodology,
      calculationSteps: pcafResult.calculationSteps,
      pcafFormulaId: selectedId,
      pcafInputs: boundInputs,
      companyType,
      authority: pcafResult.authority,
      inputFingerprint: pcafResult.inputFingerprint,
      scopeBreakdown: pcafResult.scopeBreakdown,
    };
  };

  const calculateFinanceEmission = () => {
    if (isUopLoanType(loanType)) {
      toast({
        title: "Calculation unavailable",
        description: UOP_REPORTABLE_BLOCKED_MESSAGE,
        variant: "destructive",
      });
      return;
    }
    if (isSspLoanType(loanType)) {
      toast({
        title: "Calculation unavailable",
        description: SSP_REPORTABLE_BLOCKED_MESSAGE,
        variant: "destructive",
      });
      return;
    }
    if (!selectedFormula) {
      toast({
        title: "No Formula Selected",
        description: "Please select a calculation method first.",
        variant: "destructive"
      });
      return;
    }

    // Validate all loan forms if there are multiple loans
    if (expandedLoanTypes.length > 1) {
      const validation = validateAllLoanForms();
      if (!validation.isValid) {
        toast({
          title: "Incomplete Forms",
          description: "Please complete all selected forms before calculating",
          variant: "destructive"
        });
        return;
      }
    }

    if (loanInstanceKey) {
      persistMortgageProperties(loanInstanceKey, properties);
      persistCreProperties(loanInstanceKey, commercialProperties);
    }

    setIsCalculating(true);
    const generation = ++calcGenerationRef.current;
    
    // Use setTimeout to allow UI to update before heavy calculation
    setTimeout(() => {
      void (async () => {
      const inputsVersion = inputsVersionRef.current;
      try {
      // Single-loan detailed calculation (kept for current view and validations)
      // Calculate total property value for mortgages and commercial real estate
      const totalPropertyValueAtOrigination = loanType === 'mortgage'
        ? properties.reduce((sum, property) => sum + property.propertyValueAtOrigination, 0)
        : loanType === 'commercial-real-estate'
        ? commercialProperties.reduce((sum, property) => sum + property.propertyValueAtOrigination, 0)
        : 0;
      const totalActualEnergyConsumption = properties.reduce((sum, property) => 
        sum + smartConvertUnit(property.actualEnergyConsumption, property.actualEnergyConsumptionUnit), 0);
      
      // Calculate weighted average emission factors for multiple properties with unit conversion
      const weightedAverageSupplierEmissionFactor = totalActualEnergyConsumption > 0 ? 
        properties.reduce((sum, property) => {
          const convertedEnergy = smartConvertUnit(property.actualEnergyConsumption, property.actualEnergyConsumptionUnit);
          const convertedEmissionFactor = smartConvertUnit(property.supplierSpecificEmissionFactor, property.supplierSpecificEmissionFactorUnit);
          return sum + (convertedEnergy * convertedEmissionFactor);
        }, 0) / totalActualEnergyConsumption : 0;

      // Validate data based on loan type
      if (loanType === 'mortgage') {
        if (totalPropertyValueAtOrigination === 0) {
          throw new Error('Property value at origination must be greater than 0. Please enter property values.');
        }
        const outstandingMessage = outstandingFinancingMessage(formData.outstandingLoan);
        if (outstandingMessage) {
          throw new Error(outstandingMessage);
        }
        
        const formula = getCurrentFormula();
        if (formula?.optionCode === '1a') {
          if (!formData.energy_consumption || !formData.emission_factor) {
            throw new Error('Enter actual building energy (kWh) and the supplier emission factor for Score 1.');
          }
        }
        if (formula?.optionCode === '1b') {
          if (!formData.energy_consumption || !formData.emission_factor || !formData.factor_grid_country) {
            throw new Error('Enter actual building energy (kWh) and select a country for the average grid factor (Score 2).');
          }
        }
        if (formula?.optionCode === '2a') {
          if (!formData.estimated_energy_consumption_from_labels || !formData.floor_area || !formData.average_emission_factor || !formData.factor_grid_country) {
            throw new Error('Estimated whole-building energy, floor area financed, and average grid factor are required for Score 3.');
          }
        }
        if (formula?.optionCode === '2b') {
          if (!formData.cbecs_category || !formData.estimated_energy_consumption_from_statistics || !formData.floor_area || !formData.average_emission_factor || !formData.factor_grid_country) {
            throw new Error('Building type, floor area (sqft), and grid EF are required for Score 4.');
          }
        }
        if (formula?.optionCode === '3') {
          if (!formData.cbecs_category || !formData.estimated_energy_consumption_from_statistics || !formData.number_of_buildings || !formData.average_emission_factor || !formData.factor_grid_country) {
            throw new Error('Building type, building count, and grid EF are required for Score 5.');
          }
        }
      } else if (loanType === 'commercial-real-estate') {
        // Validate commercial properties
        const totalPropertyValue = commercialProperties.reduce((sum, p) => sum + p.propertyValueAtOrigination, 0);
        if (totalPropertyValue === 0) {
          throw new Error('At least one property with value at origination is required. Please enter property values.');
        }
        const outstandingMessage = outstandingFinancingMessage(formData.outstandingLoan);
        if (outstandingMessage) {
          throw new Error(outstandingMessage);
        }
        
        const formula = getCurrentFormula();
        if (formula?.optionCode === '1a') {
          if (!formData.energy_consumption || !formData.emission_factor) {
            throw new Error('Enter actual building energy (kWh) and the supplier emission factor for Score 1.');
          }
        }
        if (formula?.optionCode === '1b') {
          if (!formData.energy_consumption || !formData.emission_factor || !formData.factor_grid_country) {
            throw new Error('Enter actual building energy (kWh) and select a country for the average grid factor (Score 2).');
          }
        }
        if (formula?.optionCode === '2a') {
          if (!formData.estimated_energy_consumption_from_labels || !formData.floor_area || !formData.average_emission_factor || !formData.factor_grid_country) {
            throw new Error('Estimated whole-building energy, floor area financed, and average grid factor are required for Score 3.');
          }
        }
        if (formula?.optionCode === '2b') {
          if (!formData.cbecs_category || !formData.estimated_energy_consumption_from_statistics || !formData.floor_area || !formData.average_emission_factor || !formData.factor_grid_country) {
            throw new Error('Building type, floor area (sqft), and grid EF are required for Score 4.');
          }
        }
        if (formula?.optionCode === '3') {
          if (!formData.cbecs_category || !formData.estimated_energy_consumption_from_statistics || !formData.number_of_buildings || !formData.average_emission_factor || !formData.factor_grid_country) {
            throw new Error('Building type, building count, and grid EF are required for Score 5.');
          }
        }
      } else if (loanType === 'motor-vehicle-loan') {
        // DEBUG: Log motor vehicle loan validation values
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Loan Type:', loanType);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Total Value at Origination:', formData.total_value_at_origination);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Total Vehicle Emissions:', formData.total_vehicle_emissions);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Distance Traveled:', formData.distance_traveled);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Fuel Efficiency:', formData.efficiency);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Vehicle Emission Factor:', formData.vehicle_emission_factor);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Outstanding Loan:', formData.outstandingLoan);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Selected Formula:', getCurrentFormula()?.name);
        console.log('🔍 MOTOR VEHICLE LOAN DEBUG - Full Form Data:', formData);
        
        if (formData.total_value_at_origination === 0) {
          console.log('❌ MOTOR VEHICLE LOAN VALIDATION - Total Value at Origination validation failed!');
          throw new Error('Total value at origination must be greater than 0. Please enter the vehicle value.');
        }
        const outstandingMessage = outstandingFinancingMessage(formData.outstandingLoan);
        if (outstandingMessage) {
          console.log('❌ MOTOR VEHICLE LOAN VALIDATION - Outstanding Loan validation failed!');
          throw new Error(outstandingMessage);
        }
        if (formData.total_vehicle_emissions === 0 || !formData.total_vehicle_emissions) {
          console.log('❌ MOTOR VEHICLE LOAN VALIDATION - Total Vehicle Emissions validation failed!');
          throw new Error('Total Vehicle Emissions must be greater than 0. Please add vehicle details and calculate emissions.');
        }
      } else if (loanType === 'sovereign-debt') {
        // DEBUG: Log sovereign debt validation values
        console.log('🔍 SOVEREIGN DEBT DEBUG - Loan Type:', loanType);
        console.log('🔍 SOVEREIGN DEBT DEBUG - PP-Adjusted GDP:', formData.pp_adjusted_gdp);
        console.log('🔍 SOVEREIGN DEBT DEBUG - Outstanding Loan:', formData.outstandingLoan);
        console.log('🔍 SOVEREIGN DEBT DEBUG - Verified Country Emissions:', formData.verified_country_emissions);
        console.log('🔍 SOVEREIGN DEBT DEBUG - Unverified Country Emissions:', formData.unverified_country_emissions);
        console.log('🔍 SOVEREIGN DEBT DEBUG - Total Emission:', formData.total_emission);
        console.log('🔍 SOVEREIGN DEBT DEBUG - Selected Formula:', getCurrentFormula()?.name);
        console.log('🔍 SOVEREIGN DEBT DEBUG - Full Form Data:', formData);
        
        if (!formData.sovereign_country_name && !formData.pp_adjusted_gdp) {
          console.log('❌ SOVEREIGN DEBT VALIDATION - Country / PPP-GDP validation failed!');
          throw new Error('Select a sovereign country with PPP-adjusted GDP data.');
        }
        const outstandingMessage = outstandingFinancingMessage(formData.outstandingLoan);
        if (outstandingMessage) {
          console.log('❌ SOVEREIGN DEBT VALIDATION - Outstanding Loan validation failed!');
          throw new Error(outstandingMessage);
        }
        
        const formula = getCurrentFormula();
        if (formula?.optionCode === '1a') {
          if (!formData.verified_country_emissions) {
            throw new Error('Verified country emissions must be greater than 0.');
          }
        }
        if (formula?.optionCode === '1b') {
          if (!formData.unverified_country_emissions) {
            throw new Error('Unverified country emissions must be greater than 0.');
          }
        }
        if (formula?.optionCode === '2a') {
          if (!formData.energy_consumption || !formData.emission_factor) {
            throw new Error('Enter country energy using the electricity form for Score 3.');
          }
        }
        if (formula?.optionCode === '3a') {
          if (!formData.sectorRevenue || !formData.sector_intensity || !formData.sector_key) {
            throw new Error('Revenue per sector and a sector with intensity data are required for Score 4.');
          }
        }
        if (formula?.optionCode === '3b') {
          if (!formData.proxy_country_emissions) {
            throw new Error('Proxy country GHG is required for Score 5.');
          }
          if (!formData.proxy_sovereign_country_name && !formData.proxy_pp_adjusted_gdp) {
            throw new Error('Select a proxy country with PPP-adjusted GDP for Score 5.');
          }
        }
      }

      if (isEnergyEfOption2a(loanType, selectedFormula) || isCreActualEnergyOption(loanType, selectedFormula)) {
        if (!formData.energy_consumption || formData.energy_consumption === 0) {
          throw new Error(
            isCreActualEnergyOption(loanType, selectedFormula)
              ? 'Actual building energy (kWh) must be greater than 0 for Score 1/2.'
              : 'Energy consumption must be greater than 0. Please enter energy or fuel consumption.'
          );
        }
        if (!formData.emission_factor || formData.emission_factor === 0) {
          throw new Error(
            isCreActualEnergyOption(loanType, selectedFormula)
              ? 'Emission factor must be greater than 0. For Score 2, select an electricity provider country so we can load the average grid factor.'
              : 'Emission factor must be greater than 0. Select an emissions rate (or enter one manually).'
          );
        }
      }

      if (loanType === 'corporate-bond' || loanType === 'business-loan' || loanType === 'project-finance') {
        const opt = getCurrentFormula()?.optionCode;
        if (loanType === 'project-finance' && opt !== '3c') {
          const projectDenom = (formData.totalProjectEquity || 0) + (formData.totalProjectDebt || 0);
          if (!projectDenom) {
            throw new Error('Total Project Equity + Debt must be greater than 0.');
          }
        }
        if (opt === '2b' && (!formData.production || !formData.emission_factor)) {
          throw new Error('Production volume and emission factor must be greater than 0 for Score 3.');
        }
        if (opt === '3a' && (!formData.companyRevenue || !formData.sector_intensity || !formData.sector_key)) {
          throw new Error(
            loanType === 'project-finance'
              ? 'Project revenue and a sector with intensity are required for Score 4.'
              : 'Company revenue and a sector with intensity are required for Score 4.'
          );
        }
        if (opt === '3c' && (!formData.assetTurnoverRatio || !formData.sector_intensity || !formData.sector_key)) {
          throw new Error('ATR and a sector with intensity are required for Score 5.');
        }
      }

      // Calculate total assets value based on corporate structure (use shared data when multiple loan types)
      const useShared = propLoanTypes.length > 1;
      const totalAssetsValue = corporateStructure === 'listed' ? 
        ((useShared ? sharedCompanyData.sharePrice : formData.sharePrice) || 0) * ((useShared ? sharedCompanyData.outstandingShares : formData.outstandingShares) || 0) + ((useShared ? sharedCompanyData.totalDebt : formData.totalDebt) || 0) + ((useShared ? sharedCompanyData.minorityInterest : formData.minorityInterest) || 0) + ((useShared ? sharedCompanyData.preferredStock : formData.preferredStock) || 0) :
        ((useShared ? sharedCompanyData.totalDebt : formData.totalDebt) || 0) + ((useShared ? sharedCompanyData.totalEquity : formData.totalEquity) || 0);

      // Prepare inputs for PCAF calculation
      const pcafInputs = inputsWithBinding(loanInstanceKey || `${loanType}#1`, {
        outstanding_amount: formData.outstandingLoan,
        total_assets: totalAssetsValue, // Use calculated Total Assets for attribution factor
        evic: corporateStructure === 'listed' ? 
          totalAssetsValue : // Use calculated EVIC for listed companies
          totalAssetsValue, // For unlisted companies, use total assets as EVIC equivalent
        total_equity_plus_debt: totalAssetsValue, // Use calculated total assets for both listed and unlisted
        // Add individual fields for EVIC calculation (required by calculateEVIC function)
        sharePrice: (useShared ? sharedCompanyData.sharePrice : formData.sharePrice) || 0,
        outstandingShares: (useShared ? sharedCompanyData.outstandingShares : formData.outstandingShares) || 0,
        totalDebt: (useShared ? sharedCompanyData.totalDebt : formData.totalDebt) || 0,
        minorityInterest: (useShared ? sharedCompanyData.minorityInterest : formData.minorityInterest) || 0,
        preferredStock: (useShared ? sharedCompanyData.preferredStock : formData.preferredStock) || 0,
        // Add individual fields for unlisted companies
        totalEquity: corporateStructure === 'unlisted' ? ((useShared ? sharedCompanyData.totalEquity : formData.totalEquity) || 0) : 0,
        // Add Project Finance specific fields
        totalProjectEquity: formData.totalProjectEquity || 0,
        totalProjectDebt: formData.totalProjectDebt || 0,
        // Add Sovereign Debt specific fields
        pp_adjusted_gdp: formData.pp_adjusted_gdp || 0,
        sovereign_country_name: formData.sovereign_country_name || '',
        ppp_gdp_year: formData.ppp_gdp_year || 0,
        ppp_gdp_used_fallback: formData.ppp_gdp_used_fallback || false,
        verified_country_emissions: formData.verified_country_emissions || 0,
        verified_emissions_country_name: formData.verified_emissions_country_name || '',
        unverified_country_emissions: formData.unverified_country_emissions || 0,
        proxy_country_emissions: formData.proxy_country_emissions || 0,
        proxy_sovereign_country_name: formData.proxy_sovereign_country_name || '',
        proxy_pp_adjusted_gdp: formData.proxy_pp_adjusted_gdp || 0,
        proxy_ppp_gdp_year: formData.proxy_ppp_gdp_year || 0,
        proxy_ppp_gdp_used_fallback: formData.proxy_ppp_gdp_used_fallback || false,
        sector_key: formData.sector_key || '',
        sector_code: formData.sector_code || '',
        sector_name: formData.sector_name || '',
        sector_intensity: formData.sector_intensity || 0,
        sector_intensity_unit: formData.sector_intensity_unit || '',
        intensity_country_name: formData.intensity_country_name || '',
        // Add Motor Vehicle Loan specific fields
        total_value_at_origination: formData.total_value_at_origination || 0,
        total_vehicle_emissions: formData.total_vehicle_emissions || 0, // Already tCO2e from MotorVehicleLoanForm
        vehicle_entries: (formData.vehicle_entries as Array<Record<string, unknown>>) || [],
        fuel_consumption: smartConvertUnit(formData.fuel_consumption || 0, formData.fuel_consumption_unit),
        distance_traveled: formData.distance_traveled || 0,
        efficiency: formData.efficiency || 0,
        emission_factor: formData.emission_factor || 0,
        vehicle_emission_factor: smartConvertUnit(formData.vehicle_emission_factor || 0, formData.vehicle_emission_factor_unit),
        verified_emissions: smartConvertUnit(formData.verified_emissions || 0, formData.verified_emissionsUnit),
        unverified_emissions: smartConvertUnit(formData.unverified_emissions || 0, formData.unverified_emissionsUnit),
        ...questionnaireScopePayload(propScope1, propScope2, propScope3),
        ...buildEnergyPcafFields(formData, loanType, selectedFormula),
        production: formData.production || 0,
        process_emissions: formData.process_emissions || 0,
        company_revenue: formData.companyRevenue || 0,
        sector_emissions: formData.sectorEmissions || 0,
        sector_revenue: formData.sectorRevenue || 0,
        sector_assets: formData.sectorAssets || 0,
        asset_turnover_ratio: formData.assetTurnoverRatio || 0,
        calculation_method: propCalculationMethod || '',
        property_value: formData.property_value || 0,
        // Mortgage-specific inputs (aggregated from multiple properties)
        property_value_at_origination: loanType === 'mortgage' ? totalPropertyValueAtOrigination : 
          loanType === 'commercial-real-estate' ? totalPropertyValueAtOrigination : 
          (formData.property_value_at_origination || 0),
        total_emission: formData.total_emission || 0,
        actual_energy_consumption: loanType === 'mortgage' ? totalActualEnergyConsumption : 0,
        supplier_specific_emission_factor: loanType === 'mortgage' ? weightedAverageSupplierEmissionFactor : 0,
        average_emission_factor: smartConvertUnit(formData.average_emission_factor || 0, formData.average_emission_factor_unit) || formData.average_emission_factor || 0,
        estimated_energy_consumption_from_labels: formData.estimated_energy_consumption_from_labels || 0,
        estimated_energy_consumption_from_statistics: formData.estimated_energy_consumption_from_statistics || 0,
        floor_area: formData.floor_area || 0,
        number_of_buildings: formData.number_of_buildings || 0,
        factor_library: formData.factor_library || 'EPA',
        factor_grid_country: formData.factor_grid_country || '',
        factor_dataset: formData.factor_dataset || '',
      });


      // DEBUG: Log PCAF inputs before calculation
      console.log('🔍 PCAF CALCULATION DEBUG - Selected Formula ID:', selectedFormula);
      console.log('🔍 PCAF CALCULATION DEBUG - PCAF Inputs:', pcafInputs);
      console.log('🔍 PCAF CALCULATION DEBUG - Company Type:', companyType);
      console.log('🔍 PCAF CALCULATION DEBUG - Loan Type:', loanType);
      console.log('🔍 PCAF CALCULATION DEBUG - Total Emission (for Options 1a, 1b, 2a):', (loanType === 'sovereign-debt' || (loanType === 'mortgage' && (selectedFormula === '1a-mortgage' || selectedFormula === '1b-mortgage' || selectedFormula === '2a-mortgage'))) ? pcafInputs.total_emission : 'N/A');
      
      const pcafConfirmed = await executePcafCalculation({
        loanTypeKey: loanType,
        formulaId: selectedFormula,
        pcafInputs: pcafInputs as Record<string, unknown>,
        companyType,
        counterparty_id: propCounterpartyId ?? null,
        persist: false,
      });
      if (generation !== calcGenerationRef.current) {
        return;
      }
      if (inputsVersion !== inputsVersionRef.current) {
        throw new PcafAuthorityError(
          "STALE",
          "Inputs changed before the calculation finished. Recalculate to save a reportable result."
        );
      }
      if (pcafConfirmed.authority !== "backend") {
        throw new PcafAuthorityError(
          "INVALID_RESPONSE",
          "Local preview cannot be saved as a reportable result."
        );
      }
      console.log('🔍 PCAF CALCULATION DEBUG - Calculation Result:', pcafConfirmed);

      const pcafResult = {
        attributionFactor: pcafConfirmed.attributionFactor,
        financedEmissions: pcafConfirmed.financedEmissions,
        dataQualityScore: pcafConfirmed.dataQualityScore,
        methodology: pcafConfirmed.methodology,
        calculationSteps: pcafConfirmed.calculationSteps,
      };
      
      // Calculate the appropriate denominator based on company type
      let denominatorValue: number;
      let denominatorLabel: string;
      
      if (loanType === 'mortgage') {
        // For mortgages: Total Property Value at Origination (sum of all properties)
        denominatorValue = totalPropertyValueAtOrigination;
        denominatorLabel = 'Total Property Value at Origination';
      } else if (loanType === 'sovereign-debt') {
        // For sovereign debt: PP-Adjusted GDP
        const ppAdjustedGDP = formData.pp_adjusted_gdp || 0;
        denominatorValue = ppAdjustedGDP;
        denominatorLabel = 'PP-Adjusted GDP';
      } else if (loanType === 'motor-vehicle-loan') {
        // For motor vehicle loans: Total Value at Origination
        denominatorValue = formData.total_value_at_origination || 0;
        denominatorLabel = 'Total Value at Origination';
      } else if (loanType === 'commercial-real-estate') {
        // For commercial real estate: Property Value at Origination
        denominatorValue = formData.property_value_at_origination || 0;
        denominatorLabel = 'Property Value at Origination';
      } else if (loanType === 'project-finance') {
        // For project finance: Total Project Equity + Debt (regardless of listing status)
        denominatorValue = (formData.totalProjectEquity || 0) + (formData.totalProjectDebt || 0);
        denominatorLabel = 'Total Project Equity + Debt';
      } else if (corporateStructure === 'listed') {
        // For listed companies: ALWAYS use shared EVIC value when multiple loans exist
        // This ensures all loans use the same EVIC calculated from form 1
        denominatorValue = getSharedDenominatorValue('listed');
        if (denominatorValue === 0) {
          // Fallback to individual calculation if shared is not available
          denominatorValue = ((formData.sharePrice || 0) * (formData.outstandingShares || 0) + (formData.totalDebt || 0) + (formData.minorityInterest || 0) + (formData.preferredStock || 0));
          console.log('Using individual EVIC (shared not available) for loan type:', loanType, 'Value:', denominatorValue);
        } else {
          console.log('Using shared EVIC for loan type:', loanType, 'Value:', denominatorValue);
        }
        denominatorLabel = 'EVIC';
      } else {
        // For unlisted companies: ALWAYS use shared Total Equity + Debt value when multiple loans exist
        // This ensures all loans use the same Total Equity + Debt calculated from form 1
        denominatorValue = getSharedDenominatorValue('unlisted');
        if (denominatorValue === 0) {
          // Fallback to individual calculation if shared is not available
          denominatorValue = ((formData.totalEquity || 0) + (formData.totalDebt || 0));
          console.log('Using individual Total Equity + Debt (shared not available) for loan type:', loanType, 'Value:', denominatorValue);
        } else {
          console.log('Using shared Total Equity + Debt for loan type:', loanType, 'Value:', denominatorValue);
        }
        denominatorLabel = 'Total Equity + Debt';
      }
      
      // Total Product Output (for non-mortgage loans) or Total Property Value (for mortgages) or PPP-adjusted GDP (for sovereign debt) or Vehicle Value (for motor vehicle loans)
      const totalProductOutput = loanType === 'mortgage' ? 
        totalPropertyValueAtOrigination : 
        loanType === 'sovereign-debt' ?
        (formData.pp_adjusted_gdp || 0) :
        loanType === 'motor-vehicle-loan' ?
        (formData.total_value_at_origination || 0) :
        loanType === 'commercial-real-estate' ?
        totalPropertyValueAtOrigination : // Use aggregated property value from commercialProperties
        0; // No products section anymore

    const calculationResult: CalculationResult = {
        attributionFactor: pcafResult.attributionFactor,
        financeEmission: pcafResult.financedEmissions,
      totalProductOutput: totalProductOutput,
        evic: denominatorValue, // Store the appropriate denominator value
        dataQualityScore: pcafResult.dataQualityScore,
        methodology: pcafResult.methodology,
        calculationSteps: pcafResult.calculationSteps,
        authority: pcafConfirmed.authority,
        inputFingerprint: pcafConfirmed.inputFingerprint,
        scopeBreakdown: pcafResult.scopeBreakdown,
    };

      setResult(calculationResult);

      // Multi-loan: iterate and compute per-loan results when more than one selected
      if (expandedLoanTypes.length > 1) {
        const results: Array<{
          type: string;
          label: string;
          attributionFactor: number;
          financeEmission: number;
          denominatorLabel: string;
          denominatorValue: number;
          dataQualityScore?: number;
          pcafFormulaId?: string;
          pcafInputs?: Record<string, unknown>;
          companyType?: string;
          financingInstanceId?: string;
          instanceKey?: string;
          authority?: "backend" | "preview";
          inputFingerprint?: string;
          scopeBreakdown?: FinancedScopeBreakdown;
        }> = [];
        for (const inst of expandedLoanTypes) {
          const ltKey = inst.type;
          const saved = perLoanFormData[inst.key] || formData; // fall back to current formData
          const instanceId = idForLoanKey(inst.key);
          const r = await calculateSingleLoan(ltKey, saved, {
            mortgageProperties: mortgagePropertiesFor(inst.key),
            commercialProperties: crePropertiesFor(inst.key),
            loanInstanceKey: inst.key,
          });
          if (generation !== calcGenerationRef.current) {
            return;
          }
          if (inputsVersion !== inputsVersionRef.current) {
            throw new PcafAuthorityError(
              "STALE",
              "Inputs changed before the calculation finished. Recalculate to save a reportable result."
            );
          }
          results.push({
            type: ltKey,
            label: `${typeLabels[ltKey] || ltKey} #${inst.instance}`,
            attributionFactor: r.attributionFactor,
            financeEmission: r.financeEmission,
            denominatorLabel: r.denominatorLabel,
            denominatorValue: r.denominatorValue,
            dataQualityScore: r.dataQualityScore,
            pcafFormulaId: r.pcafFormulaId,
            pcafInputs: {
              ...(r.pcafInputs as Record<string, unknown>),
              ...identityFieldsForSave(instanceId, inst.key, ltKey),
              ...(ltKey === 'mortgage'
                ? { properties: clonePropertyList(mortgagePropertiesFor(inst.key), defaultMortgageProperties()) }
                : {}),
              ...(ltKey === 'commercial-real-estate'
                ? { commercialProperties: clonePropertyList(crePropertiesFor(inst.key), defaultCreProperties()) }
                : {}),
            },
            companyType: r.companyType,
            financingInstanceId: instanceId,
            instanceKey: inst.key,
            authority: r.authority,
            inputFingerprint: r.inputFingerprint,
            scopeBreakdown: r.scopeBreakdown,
          });
        }
        setMultiResults(results);
        // Persist state so navigating back restores values
        try {
          sessionStorage.setItem('financeCalculatorState', JSON.stringify({
            perLoanFormData,
            sharedCompanyData,
            properties,
            commercialProperties,
            mortgageProperties: mortgagePropertiesRef.current,
            creProperties: crePropertiesRef.current,
            financingInstanceIds: financingInstanceIdsRef.current,
            formData,
            selectedFormula,
            currentLoanIndex,
            ts: Date.now()
          }));
        } catch {}
        if (onResults) {
          onResults(results.map(r => ({
            type: r.type,
            label: r.label,
            attributionFactor: r.attributionFactor,
            financedEmissions: r.financeEmission,
            denominatorLabel: r.denominatorLabel,
            denominatorValue: r.denominatorValue,
            dataQualityScore: r.dataQualityScore,
            pcafFormulaId: r.pcafFormulaId,
            pcafInputs: r.pcafInputs,
            companyType: r.companyType,
            financingInstanceId: r.financingInstanceId,
            instanceKey: r.instanceKey,
            authority: r.authority,
            inputFingerprint: r.inputFingerprint,
            scopeBreakdown: r.scopeBreakdown,
          })), {
            outstandingLoan: formData.outstandingLoan,
            totalAssetsValue: formData.totalAssetsValue,
            sharePrice: sharedCompanyData.sharePrice,
            outstandingShares: sharedCompanyData.outstandingShares,
            totalDebt: sharedCompanyData.totalDebt,
            totalEquity: sharedCompanyData.totalEquity,
            minorityInterest: sharedCompanyData.minorityInterest,
            preferredStock: sharedCompanyData.preferredStock,
            corporateStructure,
          });
        }
      } else {
        setMultiResults([]);
        // Persist state for single-loan as well
        try {
          sessionStorage.setItem('financeCalculatorState', JSON.stringify({
            perLoanFormData,
            sharedCompanyData,
            properties,
            commercialProperties,
            mortgageProperties: mortgagePropertiesRef.current,
            creProperties: crePropertiesRef.current,
            financingInstanceIds: financingInstanceIdsRef.current,
            formData,
            selectedFormula,
            currentLoanIndex,
            ts: Date.now()
          }));
        } catch {}
        console.log('🔍 CALCULATION COMPLETE - Calling onResults callback with:', {
          result: calculationResult,
          loanType,
          denominatorLabel: (loanType === 'mortgage' ? 'Total Property Value at Origination' : loanType === 'sovereign-debt' ? 'PP-Adjusted GDP' : loanType === 'motor-vehicle-loan' ? 'Total Value at Origination' : loanType === 'commercial-real-estate' ? 'Property Value at Origination' : corporateStructure === 'listed' ? 'EVIC' : 'Total Equity + Debt'),
          hasOnResults: !!onResults
        });
        
        if (onResults) {
          console.log('🔍 CALLING onResults callback');
          const instanceId = idForLoanKey(loanInstanceKey || `${loanType}#1`);
          onResults([
            {
              type: loanType,
              label: `${typeLabels[loanType] || loanType} #${currentLoan?.instance || 1}`,
              attributionFactor: calculationResult.attributionFactor,
              financedEmissions: calculationResult.financeEmission,
              denominatorLabel: (loanType === 'mortgage' ? 'Total Property Value at Origination' : loanType === 'sovereign-debt' ? 'PP-Adjusted GDP' : loanType === 'motor-vehicle-loan' ? 'Total Value at Origination' : loanType === 'commercial-real-estate' ? 'Property Value at Origination' : corporateStructure === 'listed' ? 'EVIC' : 'Total Equity + Debt'),
              denominatorValue: calculationResult.evic,
              dataQualityScore: calculationResult.dataQualityScore,
              pcafFormulaId: selectedFormula,
              pcafInputs: {
                ...(pcafInputs as Record<string, unknown>),
                ...identityFieldsForSave(instanceId, loanInstanceKey || `${loanType}#1`, loanType),
                ...(loanType === 'mortgage'
                  ? { properties: clonePropertyList(properties, defaultMortgageProperties()) }
                  : {}),
                ...(loanType === 'commercial-real-estate'
                  ? { commercialProperties: clonePropertyList(commercialProperties, defaultCreProperties()) }
                  : {}),
              },
              companyType,
              financingInstanceId: instanceId,
              instanceKey: loanInstanceKey || `${loanType}#1`,
              authority: calculationResult.authority,
              inputFingerprint: calculationResult.inputFingerprint,
              scopeBreakdown: calculationResult.scopeBreakdown,
            }
          ], {
            outstandingLoan: formData.outstandingLoan,
            totalAssetsValue: formData.totalAssetsValue,
            sharePrice: sharedCompanyData.sharePrice,
            outstandingShares: sharedCompanyData.outstandingShares,
            totalDebt: sharedCompanyData.totalDebt,
            totalEquity: sharedCompanyData.totalEquity,
            minorityInterest: sharedCompanyData.minorityInterest,
            preferredStock: sharedCompanyData.preferredStock,
            corporateStructure,
          });
          console.log('🔍 onResults callback completed');
        } else {
          console.warn('⚠️ onResults callback is NOT provided - results will not be passed to parent');
        }
      }
    
        toast({
          title: "Calculation complete",
          description: `Finance emission calculated successfully.`,
          variant: "default"
        });
      } catch (error) {
        if (generation === calcGenerationRef.current) {
          setResult(null);
          setMultiResults([]);
          toast({
            title: "Calculation Error",
            description: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
            variant: "destructive"
          });
        }
      } finally {
        if (generation === calcGenerationRef.current) {
          setIsCalculating(false);
        }
      }
      })();
    }, 100);
  };

  const getCurrentFormula = () => {
    return availableFormulas.find(f => f.id === selectedFormula);
  };

  const ENERGY_EF_LOAN_TYPES = ['project-finance', 'corporate-bond', 'business-loan', 'sovereign-debt'] as const;

  const formulaForLoan = (loanTypeKey: string, formulaId?: string | null) => {
    const formulas = getAvailableFormulasForLoan(loanTypeKey);
    const id = formulaId || selectedFormula;
    return formulas.find((f) => f.id === id) || (loanTypeKey === loanType ? getCurrentFormula() : undefined);
  };

  const isEnergyEfOption2a = (loanTypeKey: string, formulaId?: string | null) => {
    if (!ENERGY_EF_LOAN_TYPES.includes(loanTypeKey as (typeof ENERGY_EF_LOAN_TYPES)[number])) {
      return false;
    }
    return formulaForLoan(loanTypeKey, formulaId)?.optionCode === '2a';
  };

  const isCreActualEnergyOption = (loanTypeKey: string, formulaId?: string | null) => {
    if (loanTypeKey !== 'commercial-real-estate' && loanTypeKey !== 'mortgage') return false;
    const opt = formulaForLoan(loanTypeKey, formulaId)?.optionCode;
    return opt === '1a' || opt === '1b';
  };

  const buildEnergyPcafFields = (data: typeof formData, loanTypeKey: string, formulaId?: string | null) => {
    if (isEnergyEfOption2a(loanTypeKey, formulaId) || isCreActualEnergyOption(loanTypeKey, formulaId)) {
      return {
        energy_consumption: data.energy_consumption || 0,
        emission_factor: data.emission_factor || 0,
        energy_type: data.energy_type || 'electricity',
        factor_library: data.factor_library || 'EPA',
        electricity_mode: data.electricity_mode || 'grid',
        factor_activity: data.factor_activity || '',
        factor_fuel: data.factor_fuel || '',
        factor_unit: data.factor_unit || '',
        factor_grid_country: data.factor_grid_country || '',
        factor_dataset: data.factor_dataset || '',
        energy_consumption_unit: data.energy_consumption_unit || '',
        electricity_total_kwh: data.electricity_total_kwh || 0,
        electricity_grid_pct: data.electricity_grid_pct || 0,
        electricity_renewable_pct: data.electricity_renewable_pct || 0,
        electricity_other_pct: data.electricity_other_pct || 0,
        electricity_grid_factor: data.electricity_grid_factor || 0,
        electricity_other_sources: data.electricity_other_sources || [],
      };
    }
    // Legacy collapse: combined emissions treated as already-multiplied tCO2e
    return {
      energy_consumption: data.emissions || data.energy_consumption || 0,
      emission_factor: data.emissions ? 1 : (data.emission_factor || 1),
    };
  };

  const productionCategories = useMemo(
    () => Array.from(new Set(productionFactorRows.map((row) => row.category))).sort((a, b) => a.localeCompare(b)),
    [productionFactorRows]
  );
  const productionSubCategories = useMemo(
    () =>
      Array.from(
        new Set(
          productionFactorRows
            .filter((row) => !formData.productionCategory || row.category === formData.productionCategory)
            .map((row) => row.subCategory)
            .filter((sub) => sub.trim().length > 0)
        )
      ).sort((a, b) => a.localeCompare(b)),
    [productionFactorRows, formData.productionCategory]
  );
  const productionMaterials = useMemo(
    () =>
      productionFactorRows
        .filter((row) => !formData.productionCategory || row.category === formData.productionCategory)
        .filter((row) => !formData.productionSubCategory || row.subCategory === formData.productionSubCategory)
        .filter((row) => {
          const q = materialSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            row.materialName.toLowerCase().includes(q) ||
            row.subCategory.toLowerCase().includes(q) ||
            row.category.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => a.materialName.localeCompare(b.materialName)),
    [productionFactorRows, formData.productionCategory, formData.productionSubCategory, materialSearch]
  );
  const materialUnitOptions = useMemo(
    () =>
      Array.from(
        new Set(
          productionFactorRows
            .filter((row) => row.materialName === formData.productionMaterial)
            .filter((row) => !formData.productionCategory || row.category === formData.productionCategory)
            .filter((row) => !formData.productionSubCategory || row.subCategory === formData.productionSubCategory)
            .map((row) => row.declaredUnit)
        )
      ).sort((a, b) => a.localeCompare(b)),
    [productionFactorRows, formData.productionMaterial, formData.productionCategory, formData.productionSubCategory]
  );

  const applyProductionMaterial = (row: ProductionFactorRow) => {
    updateFormData("productionCategory", row.category);
    updateFormData("productionSubCategory", row.subCategory);
    updateFormData("productionMaterial", row.materialName);
    updateFormData("production", 0);
    updateFormData("emission_factor", row.factorKg);
    updateFormData("emission_factor_unit", productionFactorUnitFor(row.declaredUnit));
    updateFormData("factor_dataset", MATERIAL_FACTOR_DATASET);
  };

  const applyMaterialDeclaredUnit = (declaredUnit: string) => {
    const match = productionFactorRows.find(
      (row) =>
        row.materialName === formData.productionMaterial &&
        (!formData.productionCategory || row.category === formData.productionCategory) &&
        (!formData.productionSubCategory || row.subCategory === formData.productionSubCategory) &&
        row.declaredUnit === declaredUnit
    );
    if (match) {
      applyProductionMaterial(match);
      return;
    }
    updateFormData("emission_factor_unit", productionFactorUnitFor(declaredUnit));
  };

  const handleProductionEmissionFactorUnitChange = (nextUnit: string) => {
    const nextValue = convertProductionFactorValue(
      Number(formData.emission_factor || 0),
      String(formData.emission_factor_unit || "tCO2e/tonne"),
      nextUnit
    );
    updateFormData("emission_factor", nextValue);
    updateFormData("emission_factor_unit", nextUnit);
  };

  const renderProductionFactorInputs = () => {
    const formula = getCurrentFormula();
    // Option 2b production factors are for bond/loan/project/facilitated only —
    // CRE & mortgage also use optionCode "2b" for CBECS Score 4 (different UI).
    if (
      loanType === "commercial-real-estate" ||
      loanType === "mortgage" ||
      loanType === "motor-vehicle-loan" ||
      loanType === "sovereign-debt"
    ) {
      return null;
    }
    if (!formula || formula.optionCode !== "2b") return null;
    return (
      <InputSection title="Production factor" description="Pick the product category used for the emissions rate">
        <FieldGrid>
          <FormField label="Production category" required tooltip="Material family from ICE embodied-carbon factors">
            <Select
              value={String(formData.productionCategory || "")}
              onValueChange={(value) => {
                updateFormData("productionCategory", value);
                updateFormData("productionSubCategory", "");
                const first = productionFactorRows.find((row) => row.category === value);
                if (first) applyProductionMaterial(first);
                setMaterialSearch("");
              }}
            >
              <SelectTrigger className={FIELD_INPUT}>
                <SelectValue placeholder={loadingProductionFactors ? "Loading categories..." : "Select category"} />
              </SelectTrigger>
              <SelectContent>
                {productionCategories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {formatFactorText(category)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField label="Sub category" tooltip="Narrow down rows before material selection">
            {!formData.productionCategory ? (
              <Input
                value=""
                readOnly
                placeholder="Select a category first"
                className={`${FIELD_INPUT} bg-[#F8FAFC]`}
              />
            ) : productionSubCategories.length === 0 ? (
              <Input
                value="No sub categories for this category"
                readOnly
                className={`${FIELD_INPUT} bg-[#F8FAFC] text-[#64748B]`}
              />
            ) : (
              <Select
                value={String(formData.productionSubCategory || "")}
                onValueChange={(value) => {
                  updateFormData("productionSubCategory", value);
                  const first = productionFactorRows.find(
                    (row) =>
                      (!formData.productionCategory || row.category === formData.productionCategory) &&
                      row.subCategory === value
                  );
                  if (first) applyProductionMaterial(first);
                  setMaterialSearch("");
                }}
              >
                <SelectTrigger className={FIELD_INPUT}>
                  <SelectValue placeholder="Select sub category" />
                </SelectTrigger>
                <SelectContent>
                  {productionSubCategories.map((sub) => (
                    <SelectItem key={sub} value={sub}>
                      {formatFactorText(sub)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>

          <FormField label="Production material" required tooltip="Search and select the exact material row" span>
            <Popover open={materialOpen} onOpenChange={setMaterialOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={materialOpen}
                  className={`w-full justify-between ${FIELD_INPUT} ${!formData.productionMaterial ? "text-muted-foreground" : ""}`}
                  disabled={loadingProductionFactors}
                >
                  <span className="truncate">
                    {loadingProductionFactors
                      ? "Loading materials..."
                      : formatFactorText(String(formData.productionMaterial || "")) || "Select material"}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-40" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder="Search material or keyword..."
                    value={materialSearch}
                    onValueChange={setMaterialSearch}
                  />
                  <CommandList className="max-h-64">
                    <CommandEmpty>No matching materials.</CommandEmpty>
                    <CommandGroup>
                      {productionMaterials.map((row) => (
                        <CommandItem
                          key={`${row.category}-${row.subCategory}-${row.materialName}-${row.declaredUnit}`}
                          value={`${row.materialName} ${row.subCategory}`}
                          onSelect={() => {
                            applyProductionMaterial(row);
                            setMaterialOpen(false);
                          }}
                        >
                          <Check
                            className={`mr-2 h-4 w-4 ${formData.productionMaterial === row.materialName ? "opacity-100" : "opacity-0"}`}
                          />
                          <span className="truncate">
                            {formatFactorText(row.materialName)}
                            {row.subCategory ? ` · ${formatFactorText(row.subCategory)}` : ""}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </FormField>

          {materialUnitOptions.length > 1 && (
            <FormField label="Declared unit" tooltip="Choose the unit basis when this material has multiple declared units">
              <Select
                value={String(formData.productionUnit || materialUnitOptions[0] || "")}
                onValueChange={(value) => {
                  updateFormData("productionUnit", value);
                  applyMaterialDeclaredUnit(value);
                }}
              >
                <SelectTrigger className={FIELD_INPUT}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {materialUnitOptions.map((unit) => (
                    <SelectItem key={unit} value={unit}>
                      {productionUnitLabel(unit)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )}

          <FormField label="Production" required tooltip="Client production volume for this material basis">
            <div className="flex gap-2">
              <FormattedNumberInput
                id="finance-production"
                placeholder="0"
                value={Number(formData.production || 0)}
                onChange={(value) => updateFormData("production", value)}
                className={`${FIELD_INPUT} flex-1`}
              />
              <Select
                value={String(formData.productionUnit || "tonnes")}
                onValueChange={(value) => updateFormData("productionUnit", value)}
              >
                <SelectTrigger className="w-[7.5rem] shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tonnes">Tonnes</SelectItem>
                  <SelectItem value="mt">Mt</SelectItem>
                  <SelectItem value="kg">kg</SelectItem>
                  <SelectItem value="m">m</SelectItem>
                  <SelectItem value="m2">m²</SelectItem>
                  <SelectItem value="units">Units</SelectItem>
                  <SelectItem value="barrels">Barrels</SelectItem>
                  <SelectItem value="cubic-meters">m³</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </FormField>

          <FormField label="Emission factor" required tooltip="Auto-filled from selected material; editable if needed">
            <div className="flex gap-2">
              <FormattedNumberInput
                id="finance-emission-factor"
                placeholder="0"
                value={Number(formData.emission_factor || 0)}
                onChange={(value) => updateFormData("emission_factor", value)}
                className={`${FIELD_INPUT} flex-1`}
              />
              <Select
                value={String(formData.emission_factor_unit || "tCO2e/tonne")}
                onValueChange={handleProductionEmissionFactorUnitChange}
              >
                <SelectTrigger className="w-[10.5rem] shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tCO2e/tonne">tCO₂e/tonne</SelectItem>
                  <SelectItem value="kgCO2e/tonne">kgCO₂e/tonne</SelectItem>
                  <SelectItem value="tCO2e/kg">tCO₂e/kg</SelectItem>
                  <SelectItem value="kgCO2e/kg">kgCO₂e/kg</SelectItem>
                  <SelectItem value="tCO2e/m">tCO₂e/m</SelectItem>
                  <SelectItem value="kgCO2e/m">kgCO₂e/m</SelectItem>
                  <SelectItem value="tCO2e/m2">tCO₂e/m²</SelectItem>
                  <SelectItem value="kgCO2e/m2">kgCO₂e/m²</SelectItem>
                  <SelectItem value="tCO2e/unit">tCO₂e/unit</SelectItem>
                  <SelectItem value="kgCO2e/unit">kgCO₂e/unit</SelectItem>
                  <SelectItem value="tCO2e/barrel">tCO₂e/barrel</SelectItem>
                  <SelectItem value="kgCO2e/barrel">kgCO₂e/barrel</SelectItem>
                  <SelectItem value="tCO2e/cubic-meters">tCO₂e/m³</SelectItem>
                  <SelectItem value="kgCO2e/cubic-meters">kgCO₂e/m³</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </FormField>
        </FieldGrid>
      </InputSection>
    );
  };

  // Unit conversion using centralized utility

  const renderDynamicInputs = () => {
    const formula = getCurrentFormula();
    if (!formula) return null;

    // Fields that are already captured in other sections
    const duplicateFields = [
      'outstanding_amount', 
      'evic', 
      'total_equity_plus_debt', 
      'total_assets',
      // Project finance fields (handled in main form)
      'totalProjectEquity',
      'totalProjectDebt',
      // Sovereign debt fields (handled by SovereignDebtForm)
      'sovereign_country_name',
      'pp_adjusted_gdp',
      'ppp_gdp_year',
      'ppp_gdp_used_fallback',
      'verified_country_emissions',
      'unverified_country_emissions',
      'proxy_country_emissions',
      'proxy_sovereign_country_name',
      'proxy_pp_adjusted_gdp',
      'proxy_ppp_gdp_year',
      'proxy_ppp_gdp_used_fallback',
      'sector_key',
      'sector_code',
      'sector_name',
      'sector_intensity',
      'sector_intensity_unit',
      'intensity_country_name',
      'energy_consumption',
      // 2a uses EnergyEmissionInputs; 2b uses dedicated production factor picker section
      ...(formula.optionCode === '2b' ? ['production', 'emission_factor'] : ['emission_factor']),
      'verified_emissions',
      'unverified_emissions',
      'company_revenue',
      'sector_emissions',
      'sector_revenue',
      'sector_assets',
      'asset_turnover_ratio',
      'process_emissions',
      // Motor vehicle loan fields (handled by MotorVehicleLoanForm)
      'total_value_at_origination',
      'total_vehicle_emissions', // Auto-calculated from vehicle details
      'vehicle_entries',
      'fuel_consumption',
      'distance_traveled',
      'efficiency',
      'vehicle_emission_factor',
      // Commercial real estate fields (handled by CommercialRealEstateForm)
      'property_value_at_origination',
      'total_emission', // For commercial real estate: total emission from questionnaire
      'actual_energy_consumption', // Only for mortgage
      'supplier_specific_emission_factor', // Only for mortgage
      'average_emission_factor',
      'estimated_energy_consumption_from_labels',
      'estimated_energy_consumption_from_statistics',
      'floor_area',
      'number_of_buildings',
    ];

    console.log('🔍 Rendering formula inputs:', {
      formulaName: formula.name,
      formulaId: formula.id,
      inputsCount: formula.inputs.length,
      inputs: formula.inputs.map(input => input.name),
      duplicateFields,
      filteredInputs: formula.inputs.filter(input => !duplicateFields.includes(input.name)).map(input => input.name)
    });

    return formula.inputs
      .filter(input => !duplicateFields.includes(input.name)) // Remove duplicate fields
      .map((input) => {
        const fieldName = input.name;
        const fieldValue = formData[fieldName as keyof typeof formData] || '';
        const unitFieldName = `${fieldName}Unit`;
        const unitValue = formData[unitFieldName as keyof typeof formData] || input.unit || '';

        // Debug logging for emissions field
        if (fieldName === 'emissions') {
          console.log('🔍 Rendering emissions field:', {
            fieldName,
            fieldValue,
            formDataEmissions: formData.emissions,
            hasEmissions,
            verificationStatus
          });
        }

        // Debug logging for verified/unverified emissions fields
        if (fieldName === 'verified_emissions' || fieldName === 'unverified_emissions') {
          console.log('🔍 Rendering verified/unverified emissions field:', {
            fieldName,
            fieldValue,
            formDataValue: formData[fieldName as keyof typeof formData],
            hasEmissions,
            verificationStatus,
            isEmissionAutoFilled: hasEmissions === 'yes' && (fieldName === 'verified_emissions' || fieldName === 'unverified_emissions'),
            propVerifiedEmissions,
            propUnverifiedEmissions,
            activeTab,
            expandedLoanTypes: expandedLoanTypes.length,
            currentLoanIndex,
            loanInstanceKey
          });
        }

        // Lock emissions fields when user has emissions (auto-filled)
        const isEmissionAutoFilled = hasEmissions === 'yes' && (fieldName === 'verified_emissions' || fieldName === 'unverified_emissions');

        return (
          <div key={input.name} className="space-y-2">
            <div className="flex gap-2">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Label htmlFor={input.name}>
                    {input.label} {input.required && <span className="text-red-500">*</span>}
                  </Label>
                  {input.description && (
                    <FieldTooltip content={input.description} />
                  )}
                  {isEmissionAutoFilled && (
                    <span className="text-xs text-muted-foreground">(auto-filled)</span>
                  )}
                </div>
                <Input
                  id={input.name}
                  type="number"
                  placeholder="0"
                  value={fieldValue}
                  onChange={(e) => updateFormData(fieldName, parseFloat(e.target.value) || 0)}
                  disabled={isEmissionAutoFilled}
                  className="mt-1"
                  required={input.required}
                />
              </div>
              {input.unitOptions && (
                <div className="w-48">
                  <Label htmlFor={unitFieldName}>Unit</Label>
                  <Select value={String(unitValue)} onValueChange={(value) => updateFormData(unitFieldName, value)} disabled={isEmissionAutoFilled}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select unit" />
                    </SelectTrigger>
                    <SelectContent>
                      {input.unitOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
        );
    });
  };


  return (
    <div className="space-y-6">
      {/* Show content based on active tab */}
      {activeTab === 'finance' && (
        <>
          {/* Loan Type Navigation - Clean Header */}
          {expandedLoanTypes.length > 1 && (
            <div className="space-y-2 pb-1">
              <p className="text-xs font-medium text-[#64748B]">
                Filling {currentLoanIndex + 1} of {expandedLoanTypes.length}
              </p>
              <div className="flex flex-wrap gap-2">
                {expandedLoanTypes.map((loan, i) => {
                  const active = i === currentLoanIndex;
                  const method = propCalculationMethods?.[loan.type] || propCalculationMethod;
                  return (
                    <button
                      key={loan.key}
                      type="button"
                      onClick={() => setCurrentLoanIndex(i)}
                      className={`rounded-lg border px-3 py-1.5 text-left text-sm transition ${
                        active
                          ? 'border-[#0F6E56] bg-[#0F6E56] text-white'
                          : 'border-[#E8EEF0] bg-white text-[#334155] hover:border-[#BFE3D3]'
                      }`}
                    >
                      <span className="font-medium">{typeLabels[loan.type] || loan.type}</span>
                      {method && (
                        <span className={active ? 'ml-1.5 opacity-80' : 'ml-1.5 text-[#64748B]'}>
                          {methodDisplayLabel(method, loan.type)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          
          {/* Single Loan Type Header */}
          {expandedLoanTypes.length === 1 && loanType && (
            <div className="pb-2">
              <p className="text-sm font-medium text-[#0F6E56]">
                {typeLabels[loanType] || loanType}
              </p>
            </div>
          )}

        </>
      )}

      {activeTab === 'finance' && (
        <div className="space-y-4">
      {/* 1. Loan / attribution first */}
      <PcafFinancingPositionPanel
        loanType={loanType}
        counterpartyId={resolvedCounterpartyId || propCounterpartyId}
        reportingYear={reportingYear}
        selection={currentBinding}
        currentOutstanding={formData.outstandingLoan}
        preferredFacilityId={preferredFacilityId}
        preferredSnapshotId={preferredSnapshotId}
        onSelect={(selection) => {
          if (!loanInstanceKey) return;
          const alreadyUsed = Object.entries(bindingsByLoan).some(
            ([key, bound]) => key !== loanInstanceKey && bound.instanceKey === selection.instanceKey,
          );
          if (alreadyUsed) {
            toast({
              title: "Facility already selected",
              description: "Each financing facility can be used by only one calculation in this session.",
              variant: "destructive",
            });
            return;
          }
          persistInstanceIds({ ...financingInstanceIdsRef.current, [loanInstanceKey]: selection.instanceKey });
          const amount = outstandingNumber(selection.outstandingAmount);
          if (amount != null) updateFormData('outstandingLoan', amount);
          setBindingsByLoan((prev) => ({ ...prev, [loanInstanceKey]: selection }));
        }}
        onClear={() => {
          if (!loanInstanceKey) return;
          setBindingsByLoan((prev) => {
            const next = { ...prev };
            delete next[loanInstanceKey];
            return next;
          });
        }}
      />
      {loanType === 'mortgage' ? (
        <MortgageFinancialForm
          outstandingLoan={formData.outstandingLoan}
          onUpdateOutstandingLoan={(value) => updateFormData('outstandingLoan', value)}
          outstandingLocked={Boolean(currentBinding)}
          currencyLabel={currentBinding?.currency || "PKR"}
        />
      ) : loanType === 'sovereign-debt' ? (
        <SovereignDebtFinancialForm
          outstandingLoan={formData.outstandingLoan}
          onUpdateOutstandingLoan={(value) => updateFormData('outstandingLoan', value)}
          outstandingLocked={Boolean(currentBinding)}
          currencyLabel={currentBinding?.currency || "PKR"}
        />
      ) : loanType === 'motor-vehicle-loan' ? (
        <MotorVehicleLoanFinancialForm
          outstandingLoan={formData.outstandingLoan}
          onUpdateOutstandingLoan={(value) => updateFormData('outstandingLoan', value)}
          outstandingLocked={Boolean(currentBinding)}
          currencyLabel={currentBinding?.currency || "PKR"}
        />
      ) : loanType === 'commercial-real-estate' ? (
        <CommercialRealEstateFinancialForm
          outstandingLoan={formData.outstandingLoan}
          onUpdateOutstandingLoan={(value) => updateFormData('outstandingLoan', value)}
          outstandingLocked={Boolean(currentBinding)}
          currencyLabel={currentBinding?.currency || "PKR"}
        />
      ) : (
        <InputSection
          title="Loan & value"
          description={
            loanType === 'project-finance'
              ? 'Outstanding amount and project equity + debt'
              : corporateStructure === 'listed'
                ? 'Outstanding amount and EVIC'
                : 'Outstanding amount and total equity + debt'
          }
        >
          <FieldGrid>
            <FormField
              label="Outstanding amount"
              unit={currentBinding?.currency || "PKR"}
              tooltip="How much is currently owed on the loan or investment"
            >
              <FormattedNumberInput
                id="outstanding-loan"
                placeholder="Enter amount"
                value={formData.outstandingLoan}
                onChange={(value) => updateFormData('outstandingLoan', value)}
                onClear={() => updateFormData('outstandingLoan', null)}
                className={FIELD_INPUT}
                disabled={Boolean(currentBinding)}
              />
            </FormField>
          </FieldGrid>

          {(loanType === 'corporate-bond' || loanType === 'business-loan') && (
            <div className="mt-4 space-y-4">
              {/* Always editable on BL/CB tabs — do not gate on currentLoanIndex===0 (PF may be first). */}
              {corporateStructure === 'listed' ? (
                <>
                  <FieldGrid>
                    <FormField label="Share price" unit="PKR" tooltip="Current price of one company share">
                      <FormattedNumberInput id="share-price" placeholder="0" value={formData.sharePrice || 0} onChange={(value) => updateFormData('sharePrice', value)} className={FIELD_INPUT} />
                    </FormField>
                    <FormField label="Outstanding shares" tooltip="Total number of company shares">
                      <FormattedNumberInput id="outstanding-shares" placeholder="0" value={formData.outstandingShares || 0} onChange={(value) => updateFormData('outstandingShares', value)} className={FIELD_INPUT} />
                    </FormField>
                    <FormField label="Total debt" unit="PKR" tooltip="Total amount the company owes">
                      <FormattedNumberInput id="total-debt" placeholder="0" value={formData.totalDebt || 0} onChange={(value) => updateFormData('totalDebt', value)} className={FIELD_INPUT} />
                    </FormField>
                    <FormField label="Minority interest" tooltip="Ownership in subsidiaries held by outside investors">
                      <FormattedNumberInput id="minority-interest" placeholder="0" value={formData.minorityInterest || 0} onChange={(value) => updateFormData('minorityInterest', value)} className={FIELD_INPUT} />
                    </FormField>
                    <FormField label="Preferred stock" tooltip="Preferred equity included in EVIC">
                      <FormattedNumberInput id="preferred-stock" placeholder="0" value={formData.preferredStock || 0} onChange={(value) => updateFormData('preferredStock', value)} className={FIELD_INPUT} />
                    </FormField>
                  </FieldGrid>
                  <ComputedBox
                    label="Calculated EVIC"
                    value={((formData.sharePrice || 0) * (formData.outstandingShares || 0) + (formData.totalDebt || 0) + (formData.minorityInterest || 0) + (formData.preferredStock || 0)).toLocaleString()}
                    hint="Share price, shares, debt, minority interest, and preferred stock"
                  />
                </>
              ) : (
                <>
                  <FieldGrid>
                    <FormField label="Total equity" unit="PKR" tooltip="Total value of company ownership">
                      <FormattedNumberInput id="total-equity" placeholder="0" value={formData.totalEquity || 0} onChange={(value) => updateFormData('totalEquity', value)} className={FIELD_INPUT} />
                    </FormField>
                    <FormField label="Total debt" unit="PKR" tooltip="Total amount the company owes">
                      <FormattedNumberInput id="total-debt-unlisted" placeholder="0" value={formData.totalDebt || 0} onChange={(value) => updateFormData('totalDebt', value)} className={FIELD_INPUT} />
                    </FormField>
                  </FieldGrid>
                  <ComputedBox
                    label="Total equity + debt"
                    value={((formData.totalEquity || 0) + (formData.totalDebt || 0)).toLocaleString()}
                  />
                </>
              )}
            </div>
          )}

          {loanType === 'project-finance' && (
            <div className="mt-4 space-y-4">
              <FieldGrid>
                <FormField label="Project equity" unit="PKR" tooltip="Total equity invested in the project">
                  <FormattedNumberInput id="total-project-equity" placeholder="0" value={formData.totalProjectEquity || 0} onChange={(value) => updateFormData('totalProjectEquity', value)} className={FIELD_INPUT} />
                </FormField>
                <FormField label="Project debt" unit="PKR" tooltip="Total debt for the project">
                  <FormattedNumberInput id="total-project-debt" placeholder="0" value={formData.totalProjectDebt || 0} onChange={(value) => updateFormData('totalProjectDebt', value)} className={FIELD_INPUT} />
                </FormField>
              </FieldGrid>
              <ComputedBox
                label="Project equity + debt"
                value={`${((formData.totalProjectEquity || 0) + (formData.totalProjectDebt || 0)).toLocaleString()} PKR`}
              />
            </div>
          )}
        </InputSection>
      )}

      {loanType === 'mortgage' && (
        <MortgageForm
          properties={properties}
          selectedFormula={getCurrentFormula()}
          onAddProperty={addProperty}
          onRemoveProperty={removeProperty}
          onUpdateProperty={updateProperty}
        />
      )}
      {loanType === 'commercial-real-estate' && (
        <CommercialRealEstatePropertiesForm
          properties={commercialProperties}
          totalEmission={formData.total_emission || 0}
          showTotalEmission={false}
          onAddProperty={addCommercialProperty}
          onRemoveProperty={removeCommercialProperty}
          onUpdateProperty={updateCommercialProperty}
        />
      )}
      {loanType === 'sovereign-debt' && (
        <SovereignDebtForm
          selectedFormula={getCurrentFormula()}
          formData={formData}
          onUpdateFormData={updateFormData}
        />
      )}
      {loanType === 'motor-vehicle-loan' && (
        <MotorVehicleLoanForm
          selectedFormula={getCurrentFormula()}
          formData={formData}
          onUpdateFormData={updateFormData}
        />
      )}

      {/* Auto-Selected Formula Display - Hidden from UI, logged to console */}
      {selectedFormula && (() => {
        const currentFormula = getCurrentFormula();
        console.log('🔍 Selected PCAF Formula:', {
          name: currentFormula?.name,
          description: currentFormula?.description,
          dataQualityScore: currentFormula?.dataQualityScore,
          formula: currentFormula?.metadata?.formula,
          notes: currentFormula?.notes,
          basedOn: {
            hasEmissions: hasEmissions === 'yes' ? 'Has emissions' : 'No emissions',
            verificationStatus: verificationStatus === 'verified' ? 'Verified' : 'Unverified',
            corporateStructure: corporateStructure === 'listed' ? 'Listed Company' : 'Unlisted Company',
            loanType: loanType ? loanType.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase()) : null
          }
        });
        return null;
      })()}

      {selectedFormula && isEnergyEfOption2a(loanType, selectedFormula) && (
        <EnergyEmissionInputs
          formData={formData as Record<string, unknown>}
          onUpdateFormData={(field, value) => updateFormData(field, value as FinanceFormValue)}
        />
      )}

      {selectedFormula && (loanType === 'commercial-real-estate' || loanType === 'mortgage') && ['1a', '1b', '2a', '2b', '3'].includes(getCurrentFormula()?.optionCode || '') && (
        <CommercialRealEstateForm
          selectedFormula={getCurrentFormula() || null}
          formData={formData}
          onUpdateFormData={updateFormData}
        />
      )}

      {selectedFormula && (loanType === 'corporate-bond' || loanType === 'business-loan' || loanType === 'project-finance') && ['3a', '3c'].includes(getCurrentFormula()?.optionCode || '') && (
        <SectorProxyInputs
          optionCode={getCurrentFormula()?.optionCode || '3a'}
          revenueLabel={loanType === 'project-finance' ? 'Project revenue' : 'Company revenue'}
          formData={formData as Record<string, unknown>}
          onUpdateFormData={(field, value) => updateFormData(field, value as FinanceFormValue)}
        />
      )}

      {(() => {
        const productionFactorInputs = renderProductionFactorInputs();
        const dynamicInputs = renderDynamicInputs();
        return (
          <>
            {productionFactorInputs}
            {selectedFormula && dynamicInputs && dynamicInputs.length > 0 ? (
              <InputSection title="Additional data" description="Any remaining fields required by this option">
                <FieldGrid>{dynamicInputs}</FieldGrid>
              </InputSection>
            ) : null}
          </>
        );
      })()}

      <div className="flex flex-col items-center gap-3 pt-2">
        <div className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#D7E3DC] bg-white px-3 py-2">
          <span className="text-sm text-[#1C4540]">Reporting year for this calculation</span>
          <ReportingPeriodControl />
        </div>
        {(() => {
          const validation = expandedLoanTypes.length > 1 ? validateAllLoanForms() : { isValid: true };
          const isDisabled = !selectedFormula || (expandedLoanTypes.length > 1 && !validation.isValid);
          return (
            <>
              <Button
                onClick={calculateFinanceEmission}
                disabled={isDisabled || isCalculating}
                className="w-full sm:w-auto min-w-[220px] h-11 bg-[#0F6E56] hover:bg-[#0C5A47] text-white disabled:opacity-50"
              >
                {isCalculating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                    Calculating...
                  </>
                ) : (
                  <>
                    <Calculator className="h-5 w-5 mr-2" />
                    Calculate Finance Emission
                  </>
                )}
              </Button>
              {expandedLoanTypes.length > 1 && !validation.isValid && (
                <div className="mt-3 w-full max-w-xl rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left">
                  <p className="text-sm text-amber-800 font-medium mb-1">
                    Please complete all selected forms before calculating
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    {(validation.errors || []).slice(0, 8).map((err, idx) => (
                      <li key={`${err.loanKey}-${idx}`} className="text-xs text-amber-700">
                        <span className="font-semibold">{err.loanLabel}:</span> {err.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          );
        })()}
      </div>

      {/* Results */}
      {result && activeTab === 'finance' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="border-[#BFE3D3] shadow-xl bg-gradient-to-br from-teal-50/30 to-white">
            <CardHeader>
              <CardTitle className="text-xl font-bold text-gray-900 flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] rounded-xl flex items-center justify-center">
                  <TrendingUp className="h-5 w-5 text-white" />
                </div>
                Calculation Results
              </CardTitle>
              <CardDescription className="text-base">
                Your finance emission calculation is complete
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="bg-gradient-to-br from-blue-50 to-[#EDF8F3] border-blue-200">
                  <CardContent className="p-6">
                    <div className="text-sm font-semibold text-blue-700 mb-2">Attribution Factor</div>
                    <div className="text-3xl font-bold text-blue-900">{result.attributionFactor.toFixed(6)}</div>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
                  <CardContent className="p-6">
                    <div className="text-sm font-semibold text-green-700 mb-2">Finance Emission</div>
                    <div className="text-3xl font-bold text-green-900">
                      {result.financeEmission.toFixed(2)} <span className="text-lg text-green-700">tCO₂e</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
              <Card className="bg-gradient-to-br from-purple-50 to-indigo-50 border-purple-200">
                <CardContent className="p-6">
                  <div className="text-sm font-semibold text-purple-700 mb-2">
                    {loanType === 'mortgage' ? 'Total Property Value at Origination' : 
                     loanType === 'sovereign-debt' ? 'PP-Adjusted GDP' :
                     loanType === 'motor-vehicle-loan' ? 'Total Value at Origination' :
                     loanType === 'commercial-real-estate' ? 'Property Value at Origination' :
                     corporateStructure === 'listed' ? 'EVIC' : 'Total Equity + Debt'}
                  </div>
                  <div className="text-3xl font-bold text-purple-900">
                    {result.evic.toLocaleString()} <span className="text-lg text-purple-700">PKR</span>
                  </div>
                </CardContent>
              </Card>

              {multiResults.length === 0 && (
                <FinancedScopeBreakdownPanel
                  breakdown={result.scopeBreakdown}
                  totalTco2e={result.financeEmission}
                />
              )}
              {multiResults.length > 0 && (
                <div className="space-y-3">
                  {multiResults.map((r, idx) => (
                    <div key={idx}>
                      <p className="text-xs font-semibold text-[#64748B] mb-1">{r.label}</p>
                      <FinancedScopeBreakdownPanel
                        breakdown={r.scopeBreakdown}
                        totalTco2e={r.financeEmission}
                      />
                    </div>
                  ))}
                </div>
              )}

            {multiResults.length > 0 && (
              <div className="space-y-3">
                <div className="text-sm font-medium text-muted-foreground">Per-Loan Results</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {multiResults.map((r, idx) => (
                    <div key={idx} className="p-3 bg-muted/50 rounded-lg">
                      <div className="text-sm font-medium">{r.label}</div>
                      <div className="text-xs text-muted-foreground">{r.denominatorLabel}: {r.denominatorValue.toLocaleString()} PKR</div>
                      <div className="mt-1 text-sm">
                        <span className="text-muted-foreground">Attribution Factor:</span> <span className="font-semibold">{r.attributionFactor.toFixed(6)}</span>
                      </div>
                      <div className="text-sm">
                        <span className="text-muted-foreground">Finance Emission:</span> <span className="font-semibold">{r.financeEmission.toFixed(2)} tCO2e</span>
                      </div>
                      {r.dataQualityScore != null && isFinite(r.dataQualityScore) && (
                        <div className="mt-1">
                          <Badge className={getDataQualityColor(r.dataQualityScore)}>
                            Quality {r.dataQualityScore}
                          </Badge>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.dataQualityScore != null && isFinite(result.dataQualityScore) && (
              <div className="p-4 bg-primary/5 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="text-sm font-medium text-muted-foreground">Data quality</div>
                  <Badge className={getDataQualityColor(result.dataQualityScore)}>
                    Quality {result.dataQualityScore}
                  </Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        </motion.div>
      )}
        </div>
      )}

      {activeTab === 'facilitated' && (
        <>
          <p className="text-sm text-slate-600">
            Facilitated financing stays on the existing PCAF workflow and is not linked to a financing-register facility in this phase.
          </p>
          {console.log('🔍 Rendering FacilitatedEmissionForm')}
          <FacilitatedEmissionForm 
            corporateStructure={corporateStructure}
            hasEmissions={propHasEmissions}
            verificationStatus={propVerificationStatus}
            calculationMethod={propCalculationMethod}
            verifiedEmissions={propVerifiedEmissions}
            unverifiedEmissions={propUnverifiedEmissions}
            scope1Emissions={propScope1}
            scope2Emissions={propScope2}
            scope3Emissions={propScope3}
          onCalculationComplete={(result) => {
            // Handle facilitated emission calculation result
            console.log('Facilitated emission result:', result);
            // Convert facilitated result to the expected format and pass to parent
            if (onResults) {
              const denominatorValue = result.evic || result.totalEquityPlusDebt || 0;
              const denominatorLabel = result.evic ? 'EVIC' : 'Total Equity + Debt';
              
              const formattedResult = {
                type: 'facilitated',
                label: 'Facilitated Emission',
                attributionFactor: result.attributionFactor,
                financedEmissions: result.facilitatedEmission,
                denominatorLabel: denominatorLabel,
                denominatorValue: denominatorValue,
                dataQualityScore: result.dataQualityScore,
                pcafFormulaId: result.pcafFormulaId,
                pcafInputs: result.pcafInputs,
                companyType: result.companyType,
                authority: result.authority,
                inputFingerprint: result.inputFingerprint,
                scopeBreakdown: result.scopeBreakdown,
              };
              onResults([formattedResult]);
            }
          }}
        />
        </>
      )}
    </div>
  );
};