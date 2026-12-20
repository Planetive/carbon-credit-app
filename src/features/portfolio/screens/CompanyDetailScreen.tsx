import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipPortal, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ArrowLeft, Building2, Wallet, Calculator, TrendingUp, BarChart3, MapPin, Shield, Calendar, Hash, Layers, Edit, CheckCircle, Activity, Zap, Target, AlertCircle, Info, Sparkles, Plus, Minus, Trash2 } from 'lucide-react';
import { PortfolioClient, EmissionCalculation } from '@/integrations/supabase/portfolioClient';
import { useToast } from '@/hooks/use-toast';
import { USE_JWT_AUTH } from '@/api/config';
import {
  emissionCalculationToReportingRow,
  officialReportedTotal,
  recordedAmount,
  rowReportingCalendarYear,
  selectCompanyDisplayRow,
  summarizeFinancedPortfolio,
  type FinancedCalculationRow,
} from '@/utils/financedEmissionsReporting';
import { useReportingYearSync } from '@/components/enterprise/ReportingPeriodControl';
import { readSelectedReportingYear } from '@/features/emission-calculator/results/reportingYear';
import { motion, AnimatePresence } from 'framer-motion';
import { FinancedScopeBreakdownPanel } from '@/features/finance-emissions/components/FinancedScopeBreakdownPanel';
import {
  parseFinancedScopeBreakdown,
  type FinancedScopeBreakdown,
} from '@/features/finance-emissions/utils/financedScopeBreakdown';

const currencyFormat = (value: number) => (Number(value) || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

interface PortfolioEntry {
  id: string;
  company: string;
  amount: number;
  counterpartyType: string;
  counterpartyId?: string;
  sector: string;
  geography: string;
  probabilityOfDefault: number;
  lossGivenDefault: number;
  tenor: number;
}

const CompanyDetail: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id } = useParams();
  const location = useLocation() as any;
  const currentPath = location.pathname; // e.g., '/bank-portfolio/0001'
  
  // State for portfolio data (can be loaded from state or database)
  const [portfolioData, setPortfolioData] = useState<PortfolioEntry>(
    location?.state || {
      company: 'Counterparty',
      amount: 0,
      counterpartyType: 'N/A',
      sector: 'N/A',
      geography: 'N/A',
      probabilityOfDefault: 0,
      lossGivenDefault: 0,
      tenor: 0
    }
  );

  // Load all portfolio entries for scenario building
  const [allPortfolioEntries, setAllPortfolioEntries] = useState<PortfolioEntry[]>([]);

  // Ensure we don't accidentally reuse wizard-specific fields like `mode`/`returnUrl`
  const { mode: _ignoredMode, returnUrl: _ignoredReturnUrl, ...cleanPortfolioData } = (portfolioData as any) || {};
  
  // Load company data from database if location.state is missing (e.g., when navigating back)
  useEffect(() => {
    const loadCompanyData = async () => {
      // If we already have state data, don't reload
      if (location?.state && Object.keys(location.state).length > 0) {
        return;
      }

      // If we have an id parameter, try to load the company data from the database
      if (!id) {
        return;
      }

      try {
        const counterparties = await PortfolioClient.getCounterparties();
        const exposures = await PortfolioClient.getExposures();
        
        // Combine counterparty and exposure data
        const portfolioEntries: PortfolioEntry[] = counterparties.map(counterparty => {
          const exposure = exposures.find(item => item.counterparty_id === counterparty.id);
          return {
            id: exposure?.exposure_id || counterparty.id,
            company: counterparty.name || 'Unknown counterparty',
            amount: exposure?.amount_pkr || 0,
            counterpartyType: counterparty.counterparty_type || 'SME',
            counterpartyId: counterparty.id,
            sector: counterparty.sector || 'N/A',
            geography: counterparty.geography || 'N/A',
            probabilityOfDefault: exposure?.probability_of_default || 0,
            lossGivenDefault: exposure?.loss_given_default || 0,
            tenor: exposure?.tenor_months || 0
          };
        });
        
        setAllPortfolioEntries(portfolioEntries);
        
        // Find the company matching the id parameter
        const matchingEntry = portfolioEntries.find(entry => entry.id === id || entry.counterpartyId === id);
        if (matchingEntry) {
          console.log('CompanyDetail - Loaded company data from database for id:', id, matchingEntry);
          setPortfolioData(matchingEntry);
        } else {
          console.warn('CompanyDetail - No matching entry found for id:', id);
        }
      } catch (error) {
        console.error('Error loading company data:', error);
      }
    };
    
    loadCompanyData();
  }, [id, location?.state]);

  // Load all portfolio entries for scenario building
  useEffect(() => {
    const loadAllPortfolioEntries = async () => {
      try {
        const counterparties = await PortfolioClient.getCounterparties();
        const exposures = await PortfolioClient.getExposures();
        
        // Combine counterparty and exposure data
        const portfolioEntries: PortfolioEntry[] = counterparties.map(counterparty => {
          const exposure = exposures.find(item => item.counterparty_id === counterparty.id);
          return {
            id: exposure?.exposure_id || counterparty.id,
            company: counterparty.name || 'Unknown counterparty',
            amount: exposure?.amount_pkr || 0,
            counterpartyType: counterparty.counterparty_type || 'SME',
            counterpartyId: counterparty.id,
            sector: counterparty.sector || 'N/A',
            geography: counterparty.geography || 'N/A',
            probabilityOfDefault: exposure?.probability_of_default || 0,
            lossGivenDefault: exposure?.loss_given_default || 0,
            tenor: exposure?.tenor_months || 0
          };
        });
        
        setAllPortfolioEntries(portfolioEntries);
      } catch (error) {
        console.error('Error loading portfolio entries:', error);
      }
    };
    
    loadAllPortfolioEntries();
  }, []);
  
  const {
    company,
    amount,
    counterpartyType,
    counterpartyId,
    sector,
    geography,
    probabilityOfDefault,
    lossGivenDefault,
    tenor
  } = portfolioData;

  // State for emission calculations
  const [emissionCalculations, setEmissionCalculations] = useState<EmissionCalculation[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportingYear, setReportingYear] = useState(readSelectedReportingYear);
  useReportingYearSync(setReportingYear);
  const reportingOptions = { reportingYear: String(reportingYear) };
  const [expandedBreakdown, setExpandedBreakdown] = useState<'finance' | 'facilitated' | null>(null);
  const [breakdownTab, setBreakdownTab] = useState<'context' | 'inputs' | 'results'>('context');

  // Load emission calculations for this counterparty.
  // Use silent=true for refetches (tab focus, visibility) so we keep showing the last values instead of flashing "Loading..."
  const loadEmissionCalculations = async (opts?: { silent?: boolean }) => {
    if (!counterpartyId) {
      setLoading(false);
      return;
    }

    try {
      if (!opts?.silent) {
        setLoading(true);
      }
      console.log('🔍 CompanyDetail - Loading emission calculations for counterpartyId:', counterpartyId);
      const calculations = await PortfolioClient.getEmissionCalculations(counterpartyId);
      console.log('🔍 CompanyDetail - Loaded calculations:', calculations);
      console.log('🔍 CompanyDetail - Finance calculations:', calculations.filter(c => c.calculation_type === 'finance'));
      console.log('🔍 CompanyDetail - Facilitated calculations:', calculations.filter(c => c.calculation_type === 'facilitated'));
      setEmissionCalculations(calculations);
    } catch (error) {
      console.error('Error loading emission calculations:', error);
      toast({
        title: "Error",
        description: "Failed to load emission calculations",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Load emission calculations on mount and when counterpartyId changes
  useEffect(() => {
    loadEmissionCalculations();
  }, [counterpartyId]);

  // Refresh in background when the tab becomes visible or the window regains focus (e.g. after Snipping Tool, Alt+Tab).
  // Silent refetch avoids replacing visible numbers with "Loading..." on every focus/blur cycle.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && counterpartyId) {
        loadEmissionCalculations({ silent: true });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleFocus = () => {
      if (counterpartyId) {
        loadEmissionCalculations({ silent: true });
      }
    };

    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [counterpartyId]);

  // Reload emission calculations when location changes (e.g., when returning from wizard)
  useEffect(() => {
    if (counterpartyId && location.pathname.includes('/bank-portfolio/')) {
      // Small delay to ensure navigation is complete
      const timer = setTimeout(() => {
        loadEmissionCalculations();
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [location.pathname, counterpartyId]);

  const toReportingRows = () => {
    const source = USE_JWT_AUTH ? 'jwt' : 'emission_calculations';
    return emissionCalculations
      .map((calc) => emissionCalculationToReportingRow(calc, source))
      .filter((row): row is FinancedCalculationRow => row != null);
  };

  const displayRowToCalculation = (display: FinancedCalculationRow): EmissionCalculation => {
    const original = emissionCalculations.find((calc) => calc.id === display.id);
    if (original) {
      return {
        ...original,
        financed_emissions: display.financedEmissions,
        results: (display.results as EmissionCalculation['results']) || original.results,
      };
    }
    return {
      id: display.id,
      user_id: '',
      counterparty_id: display.counterpartyId,
      exposure_id: display.exposureId ?? null,
      questionnaire_id: null,
      calculation_type: display.calcKind,
      company_type: '',
      formula_id: display.formulaId || 'aggregate',
      inputs: (display.inputs || {}) as Record<string, unknown>,
      results: (display.results || {}) as Record<string, unknown>,
      financed_emissions: display.financedEmissions,
      attribution_factor: display.attributionFactor ?? null,
      data_quality_score: display.dataQualityScore ?? null,
      evic: null,
      total_equity_plus_debt: null,
      status: (display.status as EmissionCalculation['status']) || 'completed',
      created_at: display.createdAt || '',
      updated_at: display.updatedAt || '',
    };
  };

  const getFinanceEmissionResult = () => {
    const display = selectCompanyDisplayRow(toReportingRows(), 'finance', reportingOptions);
    if (display) {
      return displayRowToCalculation(display);
    }

    // Fallback to cached summary if DB returned nothing (immediate return from wizard)
    try {
      if (counterpartyId) {
        const cacheKey = `latestEmissionSummary:${counterpartyId}:finance`;
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          console.log('🔍 CompanyDetail - Using cached finance emission summary:', parsed);
          return {
            id: 'cached',
            user_id: '',
            counterparty_id: counterpartyId,
            exposure_id: null,
            questionnaire_id: null,
            calculation_type: 'finance',
            company_type: '',
            formula_id: 'aggregate',
            inputs: parsed.inputs || {},
            results: {
              allResults: Array.isArray(parsed.allResults) ? parsed.allResults : [],
              dataQualityScore:
                typeof parsed.dataQualityScore === 'number' && isFinite(parsed.dataQualityScore)
                  ? parsed.dataQualityScore
                  : null
            },
            financed_emissions: parsed.financed_emissions == null ? null : Number(parsed.financed_emissions),
            attribution_factor: parsed.attribution_factor || 0,
            data_quality_score:
              typeof parsed.dataQualityScore === 'number' && isFinite(parsed.dataQualityScore)
                ? parsed.dataQualityScore
                : null,
            evic: parsed.denominator_value || 0,
            total_equity_plus_debt: parsed.denominator_value || 0,
            status: 'completed',
            created_at: parsed.updated_at,
            updated_at: parsed.updated_at
          } as any;
        }
      }
    } catch {}

    return undefined;
  };

  const getFacilitatedEmissionResult = () => {
    const display = selectCompanyDisplayRow(toReportingRows(), 'facilitated', reportingOptions);
    if (display) {
      return displayRowToCalculation(display);
    }

    // Fallback to cached summary
    try {
      if (counterpartyId) {
        const cacheKey = `latestEmissionSummary:${counterpartyId}:facilitated`;
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          console.log('🔍 CompanyDetail - Using cached facilitated emission summary:', parsed);
          return {
            id: 'cached',
            user_id: '',
            counterparty_id: counterpartyId,
            exposure_id: null,
            questionnaire_id: null,
            calculation_type: 'facilitated',
            company_type: '',
            formula_id: 'aggregate',
            inputs: parsed.inputs || {},
            results: {
              allResults: Array.isArray(parsed.allResults) ? parsed.allResults : [],
              dataQualityScore:
                typeof parsed.dataQualityScore === 'number' && isFinite(parsed.dataQualityScore)
                  ? parsed.dataQualityScore
                  : null
            },
            financed_emissions: parsed.financed_emissions == null ? null : Number(parsed.financed_emissions),
            attribution_factor: parsed.attribution_factor || 0,
            data_quality_score:
              typeof parsed.dataQualityScore === 'number' && isFinite(parsed.dataQualityScore)
                ? parsed.dataQualityScore
                : null,
            evic: parsed.denominator_value || 0,
            total_equity_plus_debt: parsed.denominator_value || 0,
            status: 'completed',
            created_at: parsed.updated_at,
            updated_at: parsed.updated_at
          } as any;
        }
      }
    } catch {}

    return undefined;
  };

  const formatEmissionValue = (value: number | null | undefined) => {
    if (value == null || !Number.isFinite(value)) return "—";
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  const getDataQualityScoreBadgeClass = (score: number) => {
    switch (Math.round(score)) {
      case 1:
        return 'bg-[#EAF7F1] text-[#0F6E56] border-[#BFE3D3]';
      case 2:
        return 'bg-[#EDF8F3] text-[#0F6E56] border-[#BFE3D3]';
      case 3:
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 4:
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 5:
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  /** Distinct data quality scores (1–5) for display on summary cards */
  const getDistinctDataQualityScores = (calc?: EmissionCalculation): number[] => {
    const rows = Array.isArray(calc?.results?.allResults) ? calc!.results.allResults : [];
    const fromRows = rows
      .map((r: any) => r.dataQualityScore)
      .filter((n: any) => typeof n === 'number' && isFinite(n))
      .map((n: number) => Math.round(n));
    if (fromRows.length > 0) {
      return [...new Set(fromRows)].sort((a, b) => a - b);
    }
    const agg = (calc?.results as any)?.dataQualityScore;
    if (typeof agg === 'number' && isFinite(agg)) {
      return [Math.round(agg)];
    }
    const col = calc?.data_quality_score;
    if (typeof col === 'number' && isFinite(col)) {
      return [Math.round(col)];
    }
    return [];
  };

  const parseScopeBreakdown = (
    source: Record<string, unknown> | null | undefined,
    total: number,
  ): FinancedScopeBreakdown | undefined => {
    try {
      return parseFinancedScopeBreakdown(source, total);
    } catch {
      return undefined;
    }
  };

  const getBreakdownRows = (calc?: EmissionCalculation) => {
    const rows = Array.isArray(calc?.results?.allResults) ? calc!.results.allResults : [];
    const mapped = rows
      .filter((r: any) => r && (r.label || r.type))
      .map((r: any) => {
        const financedEmissions = recordedAmount(r.financedEmissions);
        return {
          label: String(r.label || r.type || 'Loan'),
          type: String(r.type || ''),
          financingInstanceId:
            typeof r.financingInstanceId === 'string' ? r.financingInstanceId : null,
          attributionFactor: recordedAmount(r.attributionFactor),
          financedEmissions,
          dataQualityScore:
            typeof r.dataQualityScore === 'number' && isFinite(r.dataQualityScore) ? r.dataQualityScore : null,
          scopeBreakdown:
            financedEmissions == null
              ? undefined
              : parseScopeBreakdown(r as Record<string, unknown>, financedEmissions),
        };
      });
    if (mapped.length > 0) return mapped;
    if (!calc) return [];
    const total = recordedAmount(calc.financed_emissions);
    return [
      {
        label: String(calc.formula_id || 'Financed emissions'),
        type: String(calc.formula_id || ''),
        financingInstanceId: null as string | null,
        attributionFactor: recordedAmount(calc.attribution_factor),
        financedEmissions: total,
        dataQualityScore: calc.data_quality_score ?? null,
        scopeBreakdown: total == null ? undefined : parseScopeBreakdown(calc.results as Record<string, unknown>, total),
      },
    ];
  };

  const handleDeleteBreakdownRow = async (
    kind: 'finance' | 'facilitated',
    financingInstanceId: string | null,
    label: string,
  ) => {
    if (!counterpartyId || !financingInstanceId) {
      toast({
        title: 'Cannot delete',
        description: 'This row has no saved instance id. Re-save the calculation, then try again.',
        variant: 'destructive',
      });
      return;
    }
    if (!window.confirm(`Remove “${label}” from this company’s financed emissions? Other asset classes stay.`)) {
      return;
    }
    try {
      await PortfolioClient.removeFinanceEmissionInstance(counterpartyId, kind, financingInstanceId);
      await loadEmissionCalculations();
      toast({
        title: 'Calculation removed',
        description: `${label} was deleted. Remaining asset classes are still included in the total.`,
      });
    } catch (error) {
      toast({
        title: 'Delete failed',
        description: error instanceof Error ? error.message : 'Could not delete calculation',
        variant: 'destructive',
      });
    }
  };

  const prettifyKey = (key: string) =>
    key
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const getInputRows = (calc?: EmissionCalculation) => {
    const inputs = calc?.inputs || {};
    return Object.entries(inputs).filter(
      ([key, value]) =>
        value !== null &&
        value !== undefined &&
        value !== '' &&
        !Array.isArray(value) &&
        typeof value !== 'object' &&
        !['loanTypes', 'loanLabels'].includes(key)
    );
  };

  const getCalcContext = (calc?: EmissionCalculation) => {
    const inputs = calc?.inputs || {};
    const hasVerification = String(inputs.verificationStatus || '').trim().length > 0;
    const verifierName = String(inputs.verifierName || '').trim();
    const verificationStatus = hasVerification ? String(inputs.verificationStatus) : 'not_provided';
    return {
      calculatorUsed: !!calc,
      verificationStatus,
      verifierName: verifierName || 'N/A',
      hasEmissions: inputs.hasEmissions === true ? 'Yes' : inputs.hasEmissions === false ? 'No' : 'N/A',
      companyType: inputs.corporateStructure || calc?.company_type || 'N/A',
      updatedAt: calc?.updated_at ? new Date(calc.updated_at).toLocaleString() : 'N/A',
    };
  };

  const financeResult = getFinanceEmissionResult();
  const facilitatedResult = getFacilitatedEmissionResult();
  const unassignedSummary = summarizeFinancedPortfolio(
    toReportingRows().filter((row) => rowReportingCalendarYear(row) == null),
  );
  const unassignedFinance = officialReportedTotal(unassignedSummary, "finance");
  const unassignedFacilitated = officialReportedTotal(unassignedSummary, "facilitated");
  const financeBreakdown = getBreakdownRows(financeResult);
  const facilitatedBreakdown = getBreakdownRows(facilitatedResult);

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-[#EAF7F1]/40 to-[#EDF8F3]/50 relative overflow-hidden">
        {/* Subtle Background Pattern */}
        <div className="absolute inset-0 opacity-[0.02]" style={{
          backgroundImage: `
            linear-gradient(to right, rgb(20, 184, 166) 1px, transparent 1px),
            linear-gradient(to bottom, rgb(20, 184, 166) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px'
        }}></div>
        
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 relative z-10">
        {/* Summary Card - Key Metrics Overview */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-6"
        >
          <Card className="border border-[#BFE3D3]/50 shadow-xl bg-gradient-to-r from-[#EAF7F1]/80 via-[#EDF8F3]/60 to-[#EAF7F1]/80 backdrop-blur-sm rounded-3xl">
            <CardContent className="px-4 sm:px-6 py-6 sm:py-8">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 md:gap-6">
                <div className="flex items-start gap-4 sm:gap-5 flex-1">
                  <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] flex items-center justify-center shadow-xl">
                    <Building2 className="h-10 w-10 text-white" />
                  </div>
                  <div className="flex-1">
                    <h1 className="text-3xl md:text-4xl lg:text-4xl leading-normal font-bold bg-gradient-to-r from-[#0A4D3E] to-[#1C7A53] bg-clip-text text-transparent -mt-1">
                      {company}
                    </h1>
                    <div className="flex items-center gap-3 mt-3">
                      <Badge className="bg-[#EAF7F1] text-[#0A4D3E] border-[#9ECFB8] rounded-full px-3 py-1 text-xs">
                        {portfolioData.counterpartyType || 'SME'}
                      </Badge>
                      {sector && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge className="bg-[#EDF8F3] text-[#0A4D3E] border-[#BFE3D3] rounded-full px-3 py-1 text-xs cursor-default max-w-xs truncate">
                              {sector}
                            </Badge>
                          </TooltipTrigger>
                          <TooltipPortal>
                            <TooltipContent>
                              <p className="text-xs">Industry Sector</p>
                            </TooltipContent>
                          </TooltipPortal>
                        </Tooltip>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-start md:justify-end gap-3 mt-4 md:mt-0">
                  <Button 
                    variant="outline"
                    onClick={() => navigate('/dashboard', { state: { activeSection: 'portfolio' } })}
                    className="border-[#BFE3D3] text-[#0A4D3E] hover:bg-[#EAF7F1] hover:border-[#9ECFB8] rounded-xl transition-all duration-200"
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" /> Back to Counterparty Portfolio
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Hero Stats - Wrapped in Card for Consistency */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="mb-6"
        >
          <Card className="border border-gray-200/60 shadow-lg bg-white/90 backdrop-blur-sm rounded-2xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-semibold text-gray-800">Counterparty Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.3 }}
                  whileHover={{ scale: 1.02, y: -3 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAF7F1] to-[#EDF8F3] p-5 border-2 border-[#BFE3D3]/80 shadow-md hover:shadow-xl hover:border-[#9ECFB8] transition-all duration-300"
                >
                  <div className="absolute top-0 right-0 w-28 h-28 bg-[#1D9E75]/15 rounded-full -mr-14 -mt-14"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="h-12 w-12 bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] rounded-xl flex items-center justify-center shadow-md">
                        <Wallet className="h-6 w-6 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-[#0A4D3E]">Recorded Financing Amount</span>
                    </div>
                    <motion.div 
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                      className="text-3xl font-bold text-[#0A4D3E] mb-2"
                    >
                      {currencyFormat(amount)}
                    </motion.div>
                    <div className="text-xs text-[#1C7A53] font-medium">PKR</div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.4 }}
                  whileHover={{ scale: 1.02, y: -3 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EDF8F3] to-[#EAF7F1] p-5 border-2 border-[#BFE3D3]/80 shadow-md hover:shadow-xl hover:border-[#9ECFB8] transition-all duration-300"
                >
                  <div className="absolute top-0 right-0 w-28 h-28 bg-[#1D9E75]/12 rounded-full -mr-14 -mt-14"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="h-12 w-12 bg-gradient-to-br from-[#1D9E75] to-[#1C7A53] rounded-xl flex items-center justify-center shadow-md">
                        <TrendingUp className="h-6 w-6 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-[#0A4D3E]">Industry Sector</span>
                    </div>
                    <div className="text-2xl font-bold text-[#1C7A53] mb-2 truncate">{sector}</div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 }}
                  whileHover={{ scale: 1.02, y: -3 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAF7F1] to-[#EDF8F3] p-5 border-2 border-[#BFE3D3]/80 shadow-md hover:shadow-xl hover:border-[#9ECFB8] transition-all duration-300"
                >
                  <div className="absolute top-0 right-0 w-28 h-28 bg-[#1D9E75]/15 rounded-full -mr-14 -mt-14"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="h-12 w-12 bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] rounded-xl flex items-center justify-center shadow-md">
                        <MapPin className="h-6 w-6 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-[#0A4D3E]">Geographic Location</span>
                    </div>
                    <div className="text-2xl font-bold text-[#0A4D3E] mb-2 truncate">{geography}</div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.6 }}
                  whileHover={{ scale: 1.02, y: -3 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EDF8F3] to-[#EAF7F1] p-5 border-2 border-[#BFE3D3]/80 shadow-md hover:shadow-xl hover:border-[#9ECFB8] transition-all duration-300"
                >
                  <div className="absolute top-0 right-0 w-28 h-28 bg-[#1C7A53]/12 rounded-full -mr-14 -mt-14"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="h-12 w-12 bg-gradient-to-br from-[#1C7A53] to-[#0A4D3E] rounded-xl flex items-center justify-center shadow-md">
                        <Calendar className="h-6 w-6 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-[#0A4D3E]">Tenor</span>
                    </div>
                    <div className="text-3xl font-bold text-[#1C7A53] mb-2">{tenor}</div>
                    <div className="text-xs text-[#1C7A53] font-medium">months</div>
                  </div>
                </motion.div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Enhanced Credit Risk Information */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
        >
          <Card className="mb-6 border border-gray-200/60 shadow-xl bg-white/90 backdrop-blur-sm rounded-2xl">
            <CardHeader className="pb-5">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 bg-gradient-to-br from-red-500 to-orange-500 rounded-2xl flex items-center justify-center shadow-lg">
                  <Shield className="h-7 w-7 text-white" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-bold text-gray-800">Credit Risk & Loan Details</CardTitle>
                  <CardDescription className="text-base text-gray-600">Key risk metrics and loan terms for this counterparty</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* PD Card */}
                <motion.div 
                  whileHover={{ scale: 1.02, y: -5 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-50 to-orange-50 p-6 border-2 border-red-100/80 shadow-lg hover:shadow-xl hover:border-red-200 transition-all duration-300"
                >
                  <div className="absolute top-0 right-0 w-40 h-40 bg-red-200/20 rounded-full -mr-20 -mt-20"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="h-14 w-14 bg-gradient-to-br from-red-500 to-red-600 rounded-2xl flex items-center justify-center shadow-md">
                        <AlertCircle className="h-7 w-7 text-white" />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-semibold text-red-700">Probability of Default</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3.5 w-3.5 text-red-500 cursor-help" />
                          </TooltipTrigger>
                          <TooltipPortal>
                            <TooltipContent className="max-w-xs">
                              <p>The likelihood that a borrower will default on their loan obligations within a given time period.</p>
                            </TooltipContent>
                          </TooltipPortal>
                        </Tooltip>
                      </div>
                    </div>
                    <div className="text-5xl font-bold text-red-600 mb-3">{probabilityOfDefault}%</div>
                    <div className="text-xs text-red-500 mt-3 font-medium">Baseline PD</div>
                  </div>
                </motion.div>
                
                {/* LGD Card */}
                <motion.div 
                  whileHover={{ scale: 1.02, y: -5 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50 p-6 border-2 border-orange-100/80 shadow-lg hover:shadow-xl hover:border-orange-200 transition-all duration-300"
                >
                  <div className="absolute top-0 right-0 w-40 h-40 bg-orange-200/20 rounded-full -mr-20 -mt-20"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="h-14 w-14 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-md">
                        <Target className="h-7 w-7 text-white" />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-semibold text-orange-700">Loss Given Default</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3.5 w-3.5 text-orange-500 cursor-help" />
                          </TooltipTrigger>
                          <TooltipPortal>
                            <TooltipContent className="max-w-xs">
                              <p>The percentage of exposure that would be lost if a default occurs, accounting for recovery value.</p>
                            </TooltipContent>
                          </TooltipPortal>
                        </Tooltip>
                      </div>
                    </div>
                    <div className="text-5xl font-bold text-orange-600 mb-3">{lossGivenDefault}%</div>
                    <div className="text-xs text-orange-500 mt-3 font-medium">Baseline LGD</div>
                  </div>
                </motion.div>
                
                {/* Tenor Card */}
                <motion.div 
                  whileHover={{ scale: 1.02, y: -5 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EDF8F3] to-[#EAF7F1] p-6 border-2 border-[#BFE3D3]/80 shadow-lg hover:shadow-xl hover:border-[#BFE3D3] transition-all duration-300"
                >
                  <div className="absolute top-0 right-0 w-40 h-40 bg-[#1C7A53]/12 rounded-full -mr-20 -mt-20"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="h-14 w-14 bg-gradient-to-br from-[#1C7A53] to-[#0A4D3E] rounded-2xl flex items-center justify-center shadow-md">
                        <Calendar className="h-7 w-7 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-[#0A4D3E]">Tenor/Maturity</span>
                    </div>
                    <div className="text-5xl font-bold text-[#1C7A53] mb-3">{tenor}</div>
                    <div className="text-xs text-[#1C7A53] mt-3 font-medium">months</div>
                  </div>
                </motion.div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Emission Cards - Matching Credit Risk Style */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
          {/* Finance Emission Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            whileHover={{ scale: 1.02, y: -5 }}
            className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAF7F1] to-[#EDF8F3] p-6 border-2 border-[#BFE3D3]/80 shadow-lg hover:shadow-xl hover:border-[#BFE3D3] transition-all duration-300"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-[#1D9E75]/15 rounded-full -mr-20 -mt-20"></div>
            {financeBreakdown.length > 0 && (
              <button
                type="button"
                onClick={() => setExpandedBreakdown(expandedBreakdown === 'finance' ? null : 'finance')}
                className="absolute top-4 right-4 z-20 h-9 w-9 rounded-full bg-white/90 border border-[#BFE3D3] text-[#0A4D3E] hover:bg-[#EAF7F1] shadow-sm flex items-center justify-center"
                aria-label={expandedBreakdown === 'finance' ? 'Hide finance breakdown' : 'Show finance breakdown'}
                title={expandedBreakdown === 'finance' ? 'Hide breakdown' : 'View breakdown'}
              >
                {expandedBreakdown === 'finance' ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              </button>
            )}
            <div className="relative">
              <div className="flex items-center gap-3 mb-5">
                <div className="h-14 w-14 bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] rounded-2xl flex items-center justify-center shadow-md">
                  <Calculator className="h-7 w-7 text-white" />
                </div>
                <span className="text-sm font-semibold text-[#0A4D3E]">Finance Emission</span>
                <span className="text-xs text-[#1C7A53]">
                  Reporting year {reportingYear}
                  {unassignedFinance != null ? ` · Unassigned ${formatEmissionValue(unassignedFinance)} tCO₂e` : ""}
                </span>
              </div>
              
              {loading ? (
                <div className="text-center py-6">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1C7A53] border-t-transparent mx-auto mb-3"></div>
                  <p className="text-xs text-[#1C7A53] font-medium">Loading...</p>
                </div>
              ) : financeResult ? (
                <>
                  <motion.div 
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                    className="text-5xl font-bold text-[#0A4D3E] mb-3"
                  >
                    {formatEmissionValue(financeResult?.financed_emissions)}
                  </motion.div>
                  <div className="mb-5 space-y-2">
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-[#1C7A53] font-medium">tCO₂e</span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="h-3 w-3 text-[#1D9E75] cursor-help" />
                        </TooltipTrigger>
                        <TooltipPortal>
                          <TooltipContent className="max-w-xs">
                            <p>Tonnes of carbon dioxide equivalent - a standard unit for measuring carbon footprint.</p>
                          </TooltipContent>
                        </TooltipPortal>
                      </Tooltip>
                    </div>
                    {getDistinctDataQualityScores(financeResult).length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-[#0A4D3E]/90 font-medium">Data quality score</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3 w-3 text-[#1C7A53] cursor-help shrink-0" />
                          </TooltipTrigger>
                          <TooltipPortal>
                            <TooltipContent className="max-w-xs">
                              <p>
                                Data quality scores from 1 (highest certainty) to 5 (lowest), based on the
                                methodology and inputs used for this calculation.
                              </p>
                            </TooltipContent>
                          </TooltipPortal>
                        </Tooltip>
                        {getDistinctDataQualityScores(financeResult).map((s) => (
                          <Badge
                            key={s}
                            variant="outline"
                            className={`text-xs font-semibold border ${getDataQualityScoreBadgeClass(s)}`}
                          >
                            Score {s}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-5xl font-bold text-[#9ECFB8] mb-3">—</div>
                  <div className="text-xs text-[#1C7A53] mt-2 mb-4 font-medium">Not calculated</div>
                </>
              )}
              
              <div className="mt-4 space-y-2">
                <Button
                  onClick={() =>
                    navigate('/finance-emission', {
                      state: {
                        ...cleanPortfolioData,
                        mode: 'finance',
                        // Resume existing questionnaire — do not wipe prior asset-class rows.
                        startFresh: false,
                        returnUrl: currentPath,
                      },
                    })
                  }
                  className="w-full bg-[#1D9E75] hover:bg-[#22B87E] text-white shadow-md hover:shadow-xl hover:scale-105 transition-all duration-200 rounded-xl h-11"
                  size="default"
                >
                  {financeResult ? (
                    <>
                      <Edit className="h-4 w-4 mr-2" />
                      Edit / add asset class
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      Calculate Emissions
                    </>
                  )}
                </Button>
                {financeResult && (
                  <p className="text-[11px] text-[#1C7A53] text-center leading-snug">
                    Adding Vehicle Loan (or another class) keeps prior Project Finance rows and adds to the total.
                    Open the + breakdown to delete an individual row.
                  </p>
                )}
              </div>
            </div>
          </motion.div>

          {/* Facilitated Emission Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            whileHover={{ scale: 1.02, y: -5 }}
            className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EDF8F3] to-[#EAF7F1] p-6 border-2 border-[#BFE3D3]/80 shadow-lg hover:shadow-xl hover:border-[#BFE3D3] transition-all duration-300"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-[#1C7A53]/12 rounded-full -mr-20 -mt-20"></div>
            {facilitatedBreakdown.length > 0 && (
              <button
                type="button"
                onClick={() => setExpandedBreakdown(expandedBreakdown === 'facilitated' ? null : 'facilitated')}
                className="absolute top-4 right-4 z-20 h-9 w-9 rounded-full bg-white/90 border border-[#BFE3D3] text-[#0A4D3E] hover:bg-[#EAF7F1] shadow-sm flex items-center justify-center"
                aria-label={expandedBreakdown === 'facilitated' ? 'Hide facilitated breakdown' : 'Show facilitated breakdown'}
                title={expandedBreakdown === 'facilitated' ? 'Hide breakdown' : 'View breakdown'}
              >
                {expandedBreakdown === 'facilitated' ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              </button>
            )}
            <div className="relative">
              <div className="flex items-center gap-3 mb-5">
                <div className="h-14 w-14 bg-gradient-to-br from-[#1C7A53] to-[#0A4D3E] rounded-2xl flex items-center justify-center shadow-md">
                  <BarChart3 className="h-7 w-7 text-white" />
                </div>
                <span className="text-sm font-semibold text-[#0A4D3E]">Facilitated Emission</span>
                <span className="text-xs text-[#1C7A53]">
                  Reporting year {reportingYear}
                  {unassignedFacilitated != null ? ` · Unassigned ${formatEmissionValue(unassignedFacilitated)} tCO₂e` : ""}
                </span>
              </div>
              
              {loading ? (
                <div className="text-center py-6">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1C7A53] border-t-transparent mx-auto mb-3"></div>
                  <p className="text-xs text-[#1C7A53] font-medium">Loading...</p>
                </div>
              ) : facilitatedResult ? (
                <>
                  <motion.div 
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                    className="text-5xl font-bold text-[#1C7A53] mb-3"
                  >
                    {formatEmissionValue(facilitatedResult?.financed_emissions)}
                  </motion.div>
                  <div className="mb-5 space-y-2">
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-[#1C7A53] font-medium">tCO₂e</span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="h-3 w-3 text-[#1D9E75] cursor-help" />
                        </TooltipTrigger>
                        <TooltipPortal>
                          <TooltipContent className="max-w-xs">
                            <p>Tonnes of carbon dioxide equivalent - a standard unit for measuring carbon footprint.</p>
                          </TooltipContent>
                        </TooltipPortal>
                      </Tooltip>
                    </div>
                    {getDistinctDataQualityScores(facilitatedResult).length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-[#0A4D3E]/90 font-medium">Data quality score</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3 w-3 text-[#1C7A53] cursor-help shrink-0" />
                          </TooltipTrigger>
                          <TooltipPortal>
                            <TooltipContent className="max-w-xs">
                              <p>
                                Data quality scores from 1 (highest certainty) to 5 (lowest), based on the
                                methodology and inputs used for this calculation.
                              </p>
                            </TooltipContent>
                          </TooltipPortal>
                        </Tooltip>
                        {getDistinctDataQualityScores(facilitatedResult).map((s) => (
                          <Badge
                            key={s}
                            variant="outline"
                            className={`text-xs font-semibold border ${getDataQualityScoreBadgeClass(s)}`}
                          >
                            Score {s}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-5xl font-bold text-[#9ECFB8] mb-3">—</div>
                  <div className="text-xs text-[#1C7A53] mt-2 mb-4 font-medium">Not calculated</div>
                </>
              )}
              
              <Button
                onClick={() =>
                  navigate('/finance-emission', {
                    state: {
                      ...cleanPortfolioData,
                      mode: 'facilitated',
                      startFresh: false,
                      returnUrl: currentPath,
                    },
                  })
                }
                className="w-full mt-4 bg-[#1C7A53] hover:bg-[#0A4D3E] text-white shadow-md hover:shadow-xl hover:scale-105 transition-all duration-200 rounded-xl h-11"
                size="default"
              >
                {facilitatedResult ? (
                  <>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit facilitated calculation
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4 mr-2" />
                    Calculate Emissions
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        </div>

        <AnimatePresence>
          {expandedBreakdown && (
            <motion.div
              initial={{ opacity: 0, y: -16, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -10, height: 0 }}
              transition={{ duration: 0.25 }}
              className="mb-6 overflow-hidden"
            >
              <Card className={`border-2 shadow-2xl rounded-2xl overflow-hidden ${expandedBreakdown === 'finance' ? 'border-[#BFE3D3] bg-gradient-to-br from-[#EAF7F1]/90 to-[#EDF8F3]/50' : 'border-[#BFE3D3] bg-gradient-to-br from-[#EDF8F3]/90 to-[#EAF7F1]/50'}`}>
                <CardHeader className={`${expandedBreakdown === 'finance' ? 'bg-gradient-to-r from-[#EAF7F1] to-[#DDF3EA]/60' : 'bg-gradient-to-r from-[#EDF8F3] to-[#EAF7F1]/60'} border-b`}>
                  <CardTitle className={`text-xl font-bold flex items-center gap-2 ${expandedBreakdown === 'finance' ? 'text-[#0F6E56]' : 'text-[#0F6E56]'}`}>
                    <Sparkles className="h-5 w-5" />
                    {expandedBreakdown === 'finance' ? 'Finance Emission Breakdown' : 'Facilitated Emission Breakdown'}
                  </CardTitle>
                  <CardDescription className="text-gray-600">
                    Detailed questionnaire inputs and calculated loan-level results.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="max-h-[70vh] overflow-y-auto">
                    <div className="sticky top-0 z-10 border-b bg-white/95 backdrop-blur px-6 py-3">
                      <div className="inline-flex rounded-xl border border-gray-200 p-1 bg-gray-50">
                        <button
                          type="button"
                          onClick={() => setBreakdownTab('context')}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${breakdownTab === 'context' ? (expandedBreakdown === 'finance' ? 'bg-[#1D9E75] text-white' : 'bg-[#1C7A53] text-white') : 'text-gray-600 hover:bg-gray-100'}`}
                        >
                          Context
                        </button>
                        <button
                          type="button"
                          onClick={() => setBreakdownTab('inputs')}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${breakdownTab === 'inputs' ? (expandedBreakdown === 'finance' ? 'bg-[#1D9E75] text-white' : 'bg-[#1C7A53] text-white') : 'text-gray-600 hover:bg-gray-100'}`}
                        >
                          Inputs
                        </button>
                        <button
                          type="button"
                          onClick={() => setBreakdownTab('results')}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${breakdownTab === 'results' ? (expandedBreakdown === 'finance' ? 'bg-[#1D9E75] text-white' : 'bg-[#1C7A53] text-white') : 'text-gray-600 hover:bg-gray-100'}`}
                        >
                          Results
                        </button>
                      </div>
                    </div>

                    <div className="space-y-6 p-6">
                      {breakdownTab === 'context' && (
                        <div>
                          <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Calculation Context</h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(() => {
                              const c = getCalcContext(expandedBreakdown === 'finance' ? financeResult : facilitatedResult);
                              return (
                                <>
                                  <div className="rounded-xl border bg-white/95 px-4 py-3 text-sm shadow-sm">
                                    <div className="text-xs text-gray-500 mb-1">Used calculator</div>
                                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.calculatorUsed ? 'bg-[#EAF7F1] text-[#0A4D3E]' : 'bg-gray-100 text-gray-600'}`}>
                                      {c.calculatorUsed ? 'Yes' : 'No'}
                                    </span>
                                  </div>
                                  <div className="rounded-xl border bg-white/95 px-4 py-3 text-sm shadow-sm">
                                    <div className="text-xs text-gray-500 mb-1">Verification status</div>
                                    <span className="font-semibold text-gray-900">{prettifyKey(c.verificationStatus)}</span>
                                  </div>
                                  <div className="rounded-xl border bg-white/95 px-4 py-3 text-sm shadow-sm">
                                    <div className="text-xs text-gray-500 mb-1">Verified by</div>
                                    <span className="font-semibold text-gray-900">{c.verifierName}</span>
                                  </div>
                                  <div className="rounded-xl border bg-white/95 px-4 py-3 text-sm shadow-sm">
                                    <div className="text-xs text-gray-500 mb-1">Counterparty Type</div>
                                    <span className="font-semibold text-gray-900">{prettifyKey(String(c.companyType))}</span>
                                  </div>
                                  <div className="rounded-xl border bg-white/95 px-4 py-3 text-sm shadow-sm">
                                    <div className="text-xs text-gray-500 mb-1">Counterparty has emissions</div>
                                    <span className="font-semibold text-gray-900">{c.hasEmissions}</span>
                                  </div>
                                  <div className="rounded-xl border bg-white/95 px-4 py-3 text-sm shadow-sm">
                                    <div className="text-xs text-gray-500 mb-1">Last updated</div>
                                    <span className="font-semibold text-gray-900">{c.updatedAt}</span>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      )}

                      {breakdownTab === 'inputs' && (
                        <div>
                          <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Questionnaire Inputs</h4>
                          <div className="rounded-xl border bg-white/95 overflow-hidden shadow-sm">
                            <table className="w-full text-sm">
                              <tbody>
                                {getInputRows(expandedBreakdown === 'finance' ? financeResult : facilitatedResult).map(([key, value], idx) => (
                                  <tr key={`${key}-${idx}`} className={`border-t first:border-t-0 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'}`}>
                                    <td className="px-4 py-2.5 text-gray-600 font-medium w-1/2">{prettifyKey(key)}</td>
                                    <td className="px-4 py-2.5 text-gray-900 text-right font-semibold">{String(value)}</td>
                                  </tr>
                                ))}
                                {getInputRows(expandedBreakdown === 'finance' ? financeResult : facilitatedResult).length === 0 && (
                                  <tr>
                                    <td className="px-3 py-3 text-gray-500" colSpan={2}>No questionnaire input details available.</td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {breakdownTab === 'results' && (
                        <div>
                          <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Result Breakdown</h4>
                          <div className="rounded-xl border bg-white/95 overflow-hidden shadow-sm">
                            <table className="w-full text-sm">
                              <thead className={`${expandedBreakdown === 'finance' ? 'bg-[#EAF7F1] text-[#0F6E56]' : 'bg-[#EDF8F3] text-[#0F6E56]'}`}>
                                <tr>
                                  <th className="text-left px-4 py-2.5 font-semibold">Loan Type</th>
                                  <th className="text-center px-4 py-2.5 font-semibold">Data quality score</th>
                                  <th className="text-right px-4 py-2.5 font-semibold">Attribution Factor</th>
                                  <th className="text-right px-4 py-2.5 font-semibold">Financed Emissions</th>
                                  <th className="text-right px-4 py-2.5 font-semibold">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(expandedBreakdown === 'finance' ? financeBreakdown : facilitatedBreakdown).map((row, idx) => (
                                  <tr key={`detail-${idx}`} className={`border-t ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'}`}>
                                    <td className="px-4 py-2.5 text-gray-800 font-medium">{row.label}</td>
                                    <td className="px-4 py-2.5 text-center">
                                      {row.dataQualityScore != null && isFinite(row.dataQualityScore) ? (
                                        <Badge
                                          variant="outline"
                                          className={`text-xs font-semibold border ${getDataQualityScoreBadgeClass(row.dataQualityScore)}`}
                                        >
                                          {Math.round(row.dataQualityScore)}
                                        </Badge>
                                      ) : (
                                        <span className="text-gray-400 text-xs">—</span>
                                      )}
                                    </td>
                                    <td className="px-4 py-2.5 text-right text-gray-700 font-semibold">{row.attributionFactor == null ? "—" : `${(row.attributionFactor * 100).toFixed(2)}%`}</td>
                                    <td className="px-4 py-2.5 text-right font-bold text-gray-900">{row.financedEmissions == null ? "—" : `${row.financedEmissions.toFixed(2)} tCO₂e`}</td>
                                    <td className="px-4 py-2.5 text-right">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                                        disabled={!row.financingInstanceId}
                                        title={row.financingInstanceId ? 'Delete this asset-class calculation' : 'No instance id on this row'}
                                        onClick={() =>
                                          handleDeleteBreakdownRow(
                                            expandedBreakdown === 'finance' ? 'finance' : 'facilitated',
                                            row.financingInstanceId,
                                            row.label,
                                          )
                                        }
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </td>
                                  </tr>
                                ))}
                                {(expandedBreakdown === 'finance' ? financeBreakdown : facilitatedBreakdown).length === 0 && (
                                  <tr>
                                    <td className="px-3 py-3 text-gray-500" colSpan={5}>No result breakdown available.</td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                          <div className="mt-4 space-y-3">
                            {(expandedBreakdown === 'finance' ? financeBreakdown : facilitatedBreakdown).map((row, idx) => (
                              <div key={`scope-${idx}`}>
                                {(expandedBreakdown === 'finance' ? financeBreakdown : facilitatedBreakdown).length > 1 && (
                                  <p className="text-xs font-semibold text-gray-500 mb-1">{row.label}</p>
                                )}
                                {row.scopeBreakdown && row.financedEmissions != null ? (
                                  <FinancedScopeBreakdownPanel
                                    breakdown={row.scopeBreakdown}
                                    totalTco2e={row.financedEmissions}
                                  />
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </div>
    </TooltipProvider>
  );
};

export default CompanyDetail;


