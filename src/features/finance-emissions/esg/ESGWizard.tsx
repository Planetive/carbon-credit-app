import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { readSelectedReportingYear } from '@/features/emission-calculator/results/reportingYear';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChevronLeft, ChevronRight, Plus, Building2, CheckCircle, BarChart3, Building, ArrowLeft, FileText, Shield, AlertCircle, Calculator, Save, Car, Landmark, Minus, Home, Layers, Boxes } from 'lucide-react';
import { FinanceEmissionCalculator } from './FinanceEmissionCalculator';
import { boundCalculationSkipsLegacyExposureWrite } from '../financing/legacyExposureWrite';
import {
  FINANCE_LOAN_TYPE_DEFS,
  UOP_LOAN_TYPE,
  SSP_LOAN_TYPE,
  filterQuestionnaireOnlyLoanTypes,
  financeLoanTypeLabel,
  isExistingFinanceLoanType,
  isUopLoanType,
} from '../config/loanTypeOptions';
import {
  UopBackendUnavailableBanner,
  UopQuestionnaire,
  ensureUopInstances,
  rejectUopReportableResults,
  resolveUopAccounting,
  uopInstanceKey,
  uopQualifiesForMethod,
  uopWizardSteps,
  useUopDraftPersistence,
  validateUopStep,
  type UopByInstance,
} from '../uop';
import {
  SspBackendUnavailableBanner,
  SspQuestionnaire,
  ensureSspInstances,
  rejectSspReportableResults,
  sspInstanceKey,
  sspWizardSteps,
  useSspDraftPersistence,
  validateSspStep,
  type SspByInstance,
} from '../ssp';
import { FormattedNumberInput } from "@/components/shared/finance/FormattedNumberInput";
import { PortfolioClient } from '@/integrations/supabase/portfolioClient';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import type { EmissionResultRow, FinanceMode, WizardLocationState, WizardResumePayload } from "../types/contracts";
import { assertReportableResults } from "../utils/pcafAuthority";
import { serializeFinancedScopeBreakdown, sumReportedScopes } from "../utils/financedScopeBreakdown";
import { FinancedScopeBreakdownPanel } from "../components/FinancedScopeBreakdownPanel";
import type { LucideIcon } from 'lucide-react';
import {
  countResultsForFormula,
  extractFinancingInstanceId,
  identityFieldsForSave,
  loanTypeQuantitiesFromCalculations,
} from "@/utils/financedExposureIdentity";
import {
  EPA_COMPANY_INVENTORY_MESSAGE,
  IGNORED_AUTOMATIC_EMISSIONS_NOTICE,
  hasUntrustedAutomaticEmissions,
  isEpaCompanyInventoryBlocked,
  questionnaireScopeAfterHandoff,
  sanitizeUntrustedWizardSession,
  wizardScopesAfterResume,
  wizardShouldApplyResumeScopes,
} from "@/features/emission-calculator/methodologies/epa-ipcc/epaCompanyHandoff";

type RefreshPortfolioWindow = Window & {
  refreshPortfolioData?: () => Promise<void>;
};

interface WizardStep {
  id: string;
  title: string;
  shortTitle?: string;
  description: string;
  icon?: React.ComponentType<{ className?: string }>;
}

const LOAN_TYPE_ICONS: Record<string, LucideIcon> = {
  'corporate-bond': Landmark,
  'business-loan': Building2,
  'project-finance': BarChart3,
  mortgage: Home,
  'sovereign-debt': FileText,
  'motor-vehicle-loan': Car,
  'commercial-real-estate': Building,
  [UOP_LOAN_TYPE]: Layers,
  [SSP_LOAN_TYPE]: Boxes,
};

const LOAN_TYPE_OPTIONS: Array<{
  value: string;
  label: string;
  description: string;
  icon: LucideIcon;
}> = FINANCE_LOAN_TYPE_DEFS.map((item) => ({
  ...item,
  icon: LOAN_TYPE_ICONS[item.value] || FileText,
}));

const loanTypeLabel = (type: string) => financeLoanTypeLabel(type);

const BOND_FAMILY = ['corporate-bond', 'business-loan', 'project-finance'];
const PROPERTY_FAMILY = ['commercial-real-estate', 'mortgage'];

const VEHICLE_METHODS = [
  {
    id: '1a',
    title: 'I have fuel use data',
    score: 'Score 1',
    description: 'Enter how much fuel the vehicle used. Pick brand, model, and year — we handle the rest.',
  },
  {
    id: '1b',
    title: 'I have kilometres and make/model',
    score: 'Score 1',
    description: 'Enter kilometres driven and the vehicle’s brand, model, and year. We estimate fuel use from typical efficiency.',
  },
  {
    id: '2a',
    title: 'Local average distance',
    score: 'Score 2',
    description: 'Use local average kilometres for this vehicle type, plus brand, model, and year for efficiency.',
  },
  {
    id: '2b',
    title: 'Regional average distance',
    score: 'Score 3',
    description: 'Same as local averages, but using regional or national average kilometres instead.',
  },
  {
    id: '3a',
    title: 'Vehicle type only',
    score: 'Score 4',
    description: 'Pick private or public use and a broad type (hatchback, sedan, and so on). Distance and efficiency come from averages.',
  },
  {
    id: '3b',
    title: 'Engine size estimate',
    score: 'Score 5',
    description: 'Pick use, local or regional averages, fuel type, and engine size. We use average efficiency for that band.',
  },
];

const vehicleMethodLabel = (id: string) => {
  const m = VEHICLE_METHODS.find((x) => x.id === id);
  return m ? `${m.score.replace(/^Score\s+/i, 'Quality ')} — ${m.title}` : id;
};

type YesNo = 'yes' | 'no' | '';
type DistanceScope = 'local' | 'regional' | '';

function resolveVehicleOptionFromAnswers(answers: {
  hasFuel: YesNo;
  hasKmAndModel: YesNo;
  hasModelOnly: YesNo;
  distanceScope: DistanceScope;
  hasVehicleType: YesNo;
}): string {
  if (answers.hasFuel === 'yes') return '1a';
  if (answers.hasFuel !== 'no') return '';
  if (answers.hasKmAndModel === 'yes') return '1b';
  if (answers.hasKmAndModel !== 'no') return '';
  if (answers.hasModelOnly === 'yes') {
    if (answers.distanceScope === 'local') return '2a';
    if (answers.distanceScope === 'regional') return '2b';
    return '';
  }
  if (answers.hasModelOnly !== 'no') return '';
  if (answers.hasVehicleType === 'yes') return '3a';
  if (answers.hasVehicleType === 'no') return '3b';
  return '';
}

function answersFromVehicleOption(optionId: string): {
  hasFuel: YesNo;
  hasKmAndModel: YesNo;
  hasModelOnly: YesNo;
  distanceScope: DistanceScope;
  hasVehicleType: YesNo;
} {
  switch (optionId) {
    case '1a':
      return { hasFuel: 'yes', hasKmAndModel: '', hasModelOnly: '', distanceScope: '', hasVehicleType: '' };
    case '1b':
      return { hasFuel: 'no', hasKmAndModel: 'yes', hasModelOnly: '', distanceScope: '', hasVehicleType: '' };
    case '2a':
      return {
        hasFuel: 'no',
        hasKmAndModel: 'no',
        hasModelOnly: 'yes',
        distanceScope: 'local',
        hasVehicleType: '',
      };
    case '2b':
      return {
        hasFuel: 'no',
        hasKmAndModel: 'no',
        hasModelOnly: 'yes',
        distanceScope: 'regional',
        hasVehicleType: '',
      };
    case '3a':
      return {
        hasFuel: 'no',
        hasKmAndModel: 'no',
        hasModelOnly: 'no',
        distanceScope: '',
        hasVehicleType: 'yes',
      };
    case '3b':
      return {
        hasFuel: 'no',
        hasKmAndModel: 'no',
        hasModelOnly: 'no',
        distanceScope: '',
        hasVehicleType: 'no',
      };
    default:
      return { hasFuel: '', hasKmAndModel: '', hasModelOnly: '', distanceScope: '', hasVehicleType: '' };
  }
}

function VehicleProgressiveCapabilityPicker({
  selectedId,
  onSelect,
  error,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
  error?: string;
}) {
  const [answers, setAnswers] = useState(() => answersFromVehicleOption(selectedId));

  useEffect(() => {
    if (!selectedId) return;
    const resolved = resolveVehicleOptionFromAnswers(answers);
    if (resolved !== selectedId) {
      setAnswers(answersFromVehicleOption(selectedId));
    }
    // Only re-sync when the wizard restores a different method id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const applyAnswers = (next: typeof answers) => {
    setAnswers(next);
    const resolved = resolveVehicleOptionFromAnswers(next);
    onSelect(resolved);
  };

  const resolved = resolveVehicleOptionFromAnswers(answers);
  const resolvedMeta = VEHICLE_METHODS.find((m) => m.id === resolved);

  return (
    <div className="space-y-4">
      <p className="text-xs text-[#64748B] leading-relaxed">
        Answer in order. We pick the strongest result your data supports — better data means a higher quality score.
      </p>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-[#0F172A]">Can you provide actual fuel consumption?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <ChoiceTile
            selected={answers.hasFuel === 'yes'}
            title="Yes — I have fuel use"
            description="How much fuel the vehicle used over the year"
            onClick={() =>
              applyAnswers({
                hasFuel: 'yes',
                hasKmAndModel: '',
                hasModelOnly: '',
                distanceScope: '',
                hasVehicleType: '',
              })
            }
          />
          <ChoiceTile
            selected={answers.hasFuel === 'no'}
            title="No"
            description="Continue with distance or vehicle details"
            onClick={() =>
              applyAnswers({
                hasFuel: 'no',
                hasKmAndModel: '',
                hasModelOnly: '',
                distanceScope: '',
                hasVehicleType: '',
              })
            }
          />
        </div>
      </div>

      {answers.hasFuel === 'no' && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#0F172A]">
            Can you provide actual km driven and make/model?
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <ChoiceTile
              selected={answers.hasKmAndModel === 'yes'}
              title="Yes — I have kilometres and make/model"
              description="Kilometres driven plus brand, model, and year"
              onClick={() =>
                applyAnswers({
                  ...answers,
                  hasKmAndModel: 'yes',
                  hasModelOnly: '',
                  distanceScope: '',
                  hasVehicleType: '',
                })
              }
            />
            <ChoiceTile
              selected={answers.hasKmAndModel === 'no'}
              title="No"
              onClick={() =>
                applyAnswers({
                  ...answers,
                  hasKmAndModel: 'no',
                  hasModelOnly: '',
                  distanceScope: '',
                  hasVehicleType: '',
                })
              }
            />
          </div>
        </div>
      )}

      {answers.hasFuel === 'no' && answers.hasKmAndModel === 'no' && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#0F172A]">Can you provide make/model only?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <ChoiceTile
              selected={answers.hasModelOnly === 'yes'}
              title="Yes — make/model only"
              description="Brand, model, and year; distance comes from averages"
              onClick={() =>
                applyAnswers({
                  ...answers,
                  hasModelOnly: 'yes',
                  distanceScope: '',
                  hasVehicleType: '',
                })
              }
            />
            <ChoiceTile
              selected={answers.hasModelOnly === 'no'}
              title="No"
              onClick={() =>
                applyAnswers({
                  ...answers,
                  hasModelOnly: 'no',
                  distanceScope: '',
                  hasVehicleType: '',
                })
              }
            />
          </div>
        </div>
      )}

      {answers.hasFuel === 'no' && answers.hasKmAndModel === 'no' && answers.hasModelOnly === 'yes' && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#0F172A]">Which distance statistics will you use?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <ChoiceTile
              selected={answers.distanceScope === 'local'}
              title="Local averages"
              description="Average distance for local / city driving"
              onClick={() => applyAnswers({ ...answers, distanceScope: 'local', hasVehicleType: '' })}
            />
            <ChoiceTile
              selected={answers.distanceScope === 'regional'}
              title="Regional averages"
              description="Regional or national average distance"
              onClick={() => applyAnswers({ ...answers, distanceScope: 'regional', hasVehicleType: '' })}
            />
          </div>
        </div>
      )}

      {answers.hasFuel === 'no' &&
        answers.hasKmAndModel === 'no' &&
        answers.hasModelOnly === 'no' && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0F172A]">
              Can you provide a broad vehicle type?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <ChoiceTile
                selected={answers.hasVehicleType === 'yes'}
                title="Yes — I know the vehicle type"
                description="Motorcycle, small car, large car, van, truck, or bus"
                onClick={() => applyAnswers({ ...answers, hasVehicleType: 'yes' })}
              />
              <ChoiceTile
                selected={answers.hasVehicleType === 'no'}
                title="No — use a broad estimate"
                description="Average distance and efficiency when type is unknown"
                onClick={() => applyAnswers({ ...answers, hasVehicleType: 'no' })}
              />
            </div>
          </div>
        )}

      {resolvedMeta && (
        <div className="rounded-[14px] border border-[#BFE3D3] bg-[#EAF7F1]/70 px-4 py-3">
          <p className="text-sm font-semibold text-[#0F6E56]">
            Using {resolvedMeta.score.replace(/^Score\s+/i, 'Quality ')} — {resolvedMeta.title}
          </p>
          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{resolvedMeta.description}</p>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-600 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

const PROPERTY_METHODS = [
  {
    id: '1a',
    title: 'Measured energy — your supplier’s rate',
    score: 'Score 1',
    description: 'You know how much energy the building used, and you have the emissions rate from the electricity supplier.',
  },
  {
    id: '1b',
    title: 'Measured energy — our average rate',
    score: 'Score 2',
    description: 'You know how much energy the building used. Pick the country and we apply the average grid rate.',
  },
  {
    id: '2a',
    title: 'Energy label estimate',
    score: 'Score 3',
    description: 'Use the building’s energy label, the floor area covered by the loan, and our average grid rate.',
  },
  {
    id: '2b',
    title: 'Building type by floor area',
    score: 'Score 4',
    description: 'Pick a building type (office, retail, and so on), enter floor area, and we estimate from typical use.',
  },
  {
    id: '3',
    title: 'Building type by number of buildings',
    score: 'Score 5',
    description: 'Pick a building type, enter how many buildings, and we estimate from typical use per building.',
  },
];

const SOVEREIGN_METHODS = [
  {
    id: '1a',
    title: 'Verified country emissions',
    score: 'Score 1',
    description: 'Use independently verified country emissions (Pakistan or UAE).',
  },
  {
    id: '1b',
    title: 'Country emissions you enter',
    score: 'Score 2',
    description: 'Enter the country’s total emissions yourself when you do not have verified figures.',
  },
  {
    id: '2a',
    title: 'Country energy use',
    score: 'Score 3',
    description: 'Enter the country’s energy use; we convert it using a standard emissions rate.',
  },
  {
    id: '3a',
    title: 'Sector revenue estimate',
    score: 'Score 4',
    description: 'Enter revenue for a country sector. We apply that sector’s emissions intensity from our table.',
  },
  {
    id: '3b',
    title: 'Similar-country estimate',
    score: 'Score 5',
    description: 'Use a similar country’s emissions relative to the size of its economy as a proxy.',
  },
];

const BOND_NO_GHG_METHODS = [
  {
    id: '2a',
    title: 'Energy or fuel use',
    score: 'Score 2',
    description: 'Enter how much energy or fuel the company used; we apply a standard emissions rate.',
  },
  {
    id: '2b',
    title: 'Production volume',
    score: 'Score 3',
    description: 'Enter how much the company produced; we apply a product emissions rate.',
  },
  {
    id: '3a',
    title: 'Company revenue',
    score: 'Score 4',
    description: 'Enter company revenue. We apply sector emissions intensity from our reference table.',
  },
  {
    id: '3c',
    title: 'Asset turnover estimate',
    score: 'Score 5',
    description: 'Use the outstanding amount and a sector asset-turnover rate with intensity from our table.',
  },
];

const FACILITATED_NO_GHG_METHODS = [
  {
    id: '2a',
    title: 'Energy or fuel use',
    score: 'Score 2',
    description: 'Enter energy or fuel use; we apply a standard emissions rate and your share of the deal.',
  },
  {
    id: '2b',
    title: 'Production volume',
    score: 'Score 3',
    description: 'Enter production volume; we apply a product emissions rate and your share of the deal.',
  },
  {
    id: '3a',
    title: 'Company revenue',
    score: 'Score 4',
    description: 'Enter company revenue with sector intensity from our table, plus your share of the deal.',
  },
  {
    id: '3c',
    title: 'Asset turnover estimate',
    score: 'Score 5',
    description: 'Use the facilitated amount and sector asset-turnover intensity, plus your share of the deal.',
  },
];

const ALL_METHOD_LOOKUPS = [
  ...PROPERTY_METHODS,
  ...SOVEREIGN_METHODS,
  ...BOND_NO_GHG_METHODS,
  ...FACILITATED_NO_GHG_METHODS,
  ...VEHICLE_METHODS,
];

const methodDisplayLabel = (methodId: string, loanType?: string) => {
  // Re-export pattern kept local for wizard; prefer shared util below when used elsewhere
  if (loanType === 'motor-vehicle-loan') return vehicleMethodLabel(methodId);
  const family =
    loanType === 'commercial-real-estate' || loanType === 'mortgage'
      ? PROPERTY_METHODS
      : loanType === 'sovereign-debt'
        ? SOVEREIGN_METHODS
        : loanType === 'facilitated-emission'
          ? FACILITATED_NO_GHG_METHODS
          : BOND_NO_GHG_METHODS;
  const m = family.find((x) => x.id === methodId) || ALL_METHOD_LOOKUPS.find((x) => x.id === methodId);
  return m ? `${m.score.replace(/^Score\s+/i, 'Quality ')} — ${m.title}` : methodId;
};

const TILE =
  'w-full text-left rounded-[14px] border p-4 transition-all duration-200';
const TILE_ON = 'border-[#0F6E56] bg-[#EAF7F1]/70 shadow-[0_8px_20px_rgba(15,110,86,0.08)]';
const TILE_OFF = 'border-[#E8EEF0] bg-white hover:border-[#BFE3D3] hover:shadow-[0_8px_20px_rgba(15,23,42,0.04)]';

function MethodOptionGrid({
  methods,
  selectedId,
  onSelect,
  error,
}: {
  methods: Array<{ id: string; title: string; score: string; description: string }>;
  selectedId: string;
  onSelect: (id: string) => void;
  error?: string;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {methods.map((method) => {
          const selected = selectedId === method.id;
          return (
            <button
              key={method.id}
              type="button"
              onClick={() => onSelect(method.id)}
              className={cn(TILE, selected ? TILE_ON : TILE_OFF)}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-[#0F172A] tracking-[-0.01em]">{method.title}</p>
                <span className="shrink-0 text-[11px] font-semibold text-[#0F6E56] bg-[#EAF7F1] px-2 py-0.5 rounded-full">
                  {method.score.replace(/^Score\s+/i, 'Quality ')}
                </span>
              </div>
              <p className="text-sm text-[#64748B] mt-1.5 leading-relaxed">{method.description}</p>
            </button>
          );
        })}
      </div>
      {error && (
        <p className="text-sm text-red-600 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function ChoiceTile({
  selected,
  title,
  description,
  onClick,
}: {
  selected: boolean;
  title: string;
  description?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={cn(TILE, selected ? TILE_ON : TILE_OFF)}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
            selected ? 'border-[#0F6E56] bg-[#0F6E56]' : 'border-slate-300 bg-white'
          )}
        >
          {selected && <CheckCircle className="h-3.5 w-3.5 text-white" />}
        </span>
        <div>
          <p className="font-semibold text-[#0F172A]">{title}</p>
          {description && <p className="text-sm text-[#64748B] mt-1 leading-relaxed">{description}</p>}
        </div>
      </div>
    </button>
  );
}

export const ESGWizard: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const locationState = (location.state || {}) as WizardLocationState;
  const mode: FinanceMode = locationState.mode || 'finance';
  const getCounterpartyIdFromSources = (): string | undefined => {
    const stateId = locationState.counterpartyId || locationState.counterparty || locationState.id;
    if (stateId) return stateId;

    try {
      const saved = sessionStorage.getItem('esgWizardState');
      if (saved) {
        const parsed = JSON.parse(saved);
        const sessionId = parsed?.counterpartyId || parsed?.formData?.counterpartyId;
        if (sessionId) return sessionId;
      }
    } catch (error) {
      void error;
    }

    const params = new URLSearchParams(window.location.search);
    return params.get('counterpartyId') || params.get('counterparty_id') || undefined;
  };
  const launchParams = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  const preferredFacilityId = String(locationState.facilityId || launchParams.get("facilityId") || launchParams.get("facility_id") || "") || undefined;
  const preferredSnapshotId = String(locationState.snapshotId || launchParams.get("snapshotId") || launchParams.get("snapshot_id") || "") || undefined;
  const launchedLoanType = String(locationState.loanType || launchParams.get("loanType") || launchParams.get("loan_type") || "");

  // Keep counterparty stable across rerenders/navigation state updates.
  const [counterpartyId, setCounterpartyId] = useState<string | undefined>(() => getCounterpartyIdFromSources());
  useEffect(() => {
    const latest = getCounterpartyIdFromSources();
    if (latest && latest !== counterpartyId) {
      setCounterpartyId(latest);
    }
  }, [location.state, counterpartyId]);
  const startFresh: boolean = locationState.startFresh === true;
  const returnUrl: string | undefined = locationState.returnUrl;
  const originalState = locationState;
  const hasPortfolioState = !!(originalState?.company || originalState?.counterpartyId || originalState?.id);
  const resolvedReturnUrl = returnUrl || "/emission-calculator";
  
  // Debug logging to see what we're receiving
  useEffect(() => {
    console.log('ESGWizard - location.state:', location.state);
    console.log('ESGWizard - counterpartyId:', counterpartyId);
    console.log('ESGWizard - startFresh:', startFresh);
  }, [location.state, counterpartyId, startFresh]);

  // Reset form data when startFresh is true
  useEffect(() => {
    if (startFresh) {
      console.log('ESGWizard - startFresh flag is true, resetting form data');
      setFormData({
        corporateStructure: '',
        loanTypes: [],
        hasEmissions: '',
        verificationStatus: '',
        calculationMethod: '',
        calculationMethods: {} as Record<string, string>,
        score: 0,
        scope1Emissions: null as number | null,
        scope2Emissions: null as number | null,
        scope3Emissions: null as number | null,
        verifierName: '',
        verified_emissions: 0,
        unverified_emissions: 0,
        uopByInstance: {} as UopByInstance,
        uopActiveKey: '',
        sspByInstance: {} as SspByInstance,
        sspActiveKey: '',
      });
      setResults([]);
      setCurrentStep(0);
    }
  }, [startFresh]);

  // Load existing questionnaire data when counterpartyId is provided (unless startFresh is true)
  useEffect(() => {
    const loadExistingQuestionnaire = async () => {
      if (!counterpartyId) return;
      if (startFresh) {
        console.log('ESGWizard - startFresh flag is true, skipping existing questionnaire load and clearing sessionStorage');
        // Clear any session storage when starting fresh
        try {
          sessionStorage.removeItem('esgWizardState');
          console.log('Cleared sessionStorage');
        } catch (e) {
          console.warn('Failed to clear sessionStorage:', e);
        }
        return;
      }

      // IMPORTANT: Check if sessionStorage has data for a different mode and clear it
      let resumePayload: WizardResumePayload | null = null;
      try {
        const saved = sessionStorage.getItem('esgWizardState');
        if (saved) {
          const parsed = JSON.parse(saved);
          resumePayload = parsed;
          if (parsed.mode && parsed.mode !== mode) {
            console.log('ESGWizard - Clearing sessionStorage: previous mode was', parsed.mode, 'current mode is', mode);
            sessionStorage.removeItem('esgWizardState');
            resumePayload = null;
          }
        }
      } catch (e) {
        console.warn('Error checking sessionStorage mode:', e);
      }

      const shouldPreserveReturnedScopeValues =
        wizardShouldApplyResumeScopes(resumePayload) &&
        !!resumePayload &&
        resumePayload.mode === mode;

      try {
        console.log('Loading existing questionnaire for counterpartyId:', counterpartyId);
        const questionnaire = await PortfolioClient.getQuestionnaire(counterpartyId);
        
        if (questionnaire) {
          console.log('Found existing questionnaire:', questionnaire);
          
          // Load loan types from emission calculations for this counterparty (only for finance mode)
          let loanTypes: Array<{ type: string; quantity: number }> = [];
          if (mode === 'finance') {
            const emissionCalculations = (
              await PortfolioClient.getEmissionCalculations(counterpartyId)
            ).filter((c) => c.calculation_type === 'finance');
            loanTypes = loanTypeQuantitiesFromCalculations(emissionCalculations);
          }
          // For facilitated mode, loanTypes should always be empty array
          
          // Prefer fresh values returned from emission calculator when resuming;
          // otherwise use persisted questionnaire scope values.
          const unsafeHandoff =
            hasUntrustedAutomaticEmissions(resumePayload) || isEpaCompanyInventoryBlocked(resumePayload);
          const asScope = (value: unknown): number | null => {
            if (value == null || value === "") return null;
            const n = Number(value);
            return Number.isFinite(n) ? n : null;
          };
          const resumedScope1 = asScope(resumePayload?.scope1Emissions);
          const resumedScope2 = asScope(resumePayload?.scope2Emissions);
          const resumedScope3 = asScope(resumePayload?.scope3Emissions);
          const scope1Emissions = shouldPreserveReturnedScopeValues
            ? resumedScope1
            : unsafeHandoff
              ? (questionnaireScopeAfterHandoff(questionnaire.scope1_emissions, resumePayload) ?? null)
              : asScope(questionnaire.scope1_emissions);
          const scope2Emissions = shouldPreserveReturnedScopeValues
            ? resumedScope2
            : unsafeHandoff
              ? (questionnaireScopeAfterHandoff(questionnaire.scope2_emissions, resumePayload) ?? null)
              : asScope(questionnaire.scope2_emissions);
          const scope3Emissions = shouldPreserveReturnedScopeValues
            ? resumedScope3
            : unsafeHandoff
              ? (questionnaireScopeAfterHandoff(questionnaire.scope3_emissions, resumePayload) ?? null)
              : asScope(questionnaire.scope3_emissions);

          // Auto-calculate verified/unverified emissions when scope emissions change
          const totalEmissions = sumReportedScopes(scope1Emissions, scope2Emissions, scope3Emissions) ?? 0;
          let verified_emissions = 0;
          let unverified_emissions = 0;
          
          if (questionnaire.verification_status === 'verified') {
            verified_emissions = totalEmissions;
            unverified_emissions = 0;
          } else if (questionnaire.verification_status === 'unverified') {
            unverified_emissions = totalEmissions;
            verified_emissions = 0;
          }

          setFormData({
            corporateStructure: questionnaire.corporate_structure || '',
            loanTypes: loanTypes.length === 0 && isExistingFinanceLoanType(launchedLoanType)
              ? [{ type: launchedLoanType, quantity: 1 }]
              : loanTypes,
            hasEmissions: questionnaire.has_emissions ? 'yes' : 'no',
            verificationStatus: questionnaire.verification_status || '',
            calculationMethod: '',
            calculationMethods: {} as Record<string, string>,
            score: 0,
            scope1Emissions,
            scope2Emissions,
            scope3Emissions,
            verifierName: questionnaire.verifier_name || '',
            verified_emissions,
            unverified_emissions,
            uopByInstance: {} as UopByInstance,
            uopActiveKey: '',
            sspByInstance: {} as SspByInstance,
            sspActiveKey: '',
          });

          console.log('Loaded questionnaire data into form:', {
            corporateStructure: questionnaire.corporate_structure,
            loanTypes: loanTypes,
            hasEmissions: questionnaire.has_emissions,
            verificationStatus: questionnaire.verification_status,
            scope1Emissions: questionnaire.scope1_emissions,
            scope2Emissions: questionnaire.scope2_emissions,
            scope3Emissions: questionnaire.scope3_emissions,
            verified_emissions,
            unverified_emissions
          });

          // Only skip to emission calculation step if we're resuming from emission calculator
          // Don't auto-skip for facilitated mode - user should see the questionnaire steps
          // This allows users to see and potentially modify their selections
          // Only do this if we haven't already restored (handled by the other useEffect)
          // AND we're not already on the results step (don't override results page)
          if (!hasRestoredRef.current) {
            try {
              const saved = sessionStorage.getItem('esgWizardState');
              if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.resumeAtCalculation === true && parsed.mode === mode) {
                  const hasRequiredData = mode === 'finance'
                    ? loanTypes.length > 0
                    : !!questionnaire.corporate_structure;
                  if (hasRequiredData) {
                    pendingStepIdRef.current = 'emission-calculation';
                  }
                }
              }
            } catch (e) {
              console.log('Not skipping to calculation step - no resume flag');
            }
          }
        } else {
          console.log('No existing questionnaire found for counterpartyId:', counterpartyId);
          if (isExistingFinanceLoanType(launchedLoanType)) {
            setFormData((previous) => ({
              ...previous,
              loanTypes: previous.loanTypes?.length ? previous.loanTypes : [{ type: launchedLoanType, quantity: 1 }],
            }));
          }
        }
      } catch (error) {
        console.error('Error loading existing questionnaire:', error);
        if (isExistingFinanceLoanType(launchedLoanType)) {
          setFormData((previous) => ({
            ...previous,
            loanTypes: previous.loanTypes?.length ? previous.loanTypes : [{ type: launchedLoanType, quantity: 1 }],
          }));
        }
        toast({
          title: "Unable to Load Previous Data",
          description: error instanceof Error 
            ? `Could not load your previous responses: ${error.message}. You can start fresh or try again.`
            : "Could not load your previous responses. You can start fresh or try again.",
          variant: "destructive"
        });
      }
    };

    loadExistingQuestionnaire();
  }, [counterpartyId, toast, launchedLoanType]);

  // Shared answers cache (frontend-only for now)
  type SharedAnswers = {
    corporateStructure?: string;
    hasEmissions?: string;
    scope1Emissions?: number;
    scope2Emissions?: number;
    scope3Emissions?: number;
    verificationStatus?: string;
  };

  const sharedKey = counterpartyId ? `esgSharedAnswers:${counterpartyId}` : undefined;
  const loadSharedAnswers = (): SharedAnswers | null => {
    if (!sharedKey) return null;
    try {
      const raw = localStorage.getItem(sharedKey);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };
  const saveSharedAnswers = (data: SharedAnswers) => {
    if (!sharedKey) return;
    try {
      localStorage.setItem(sharedKey, JSON.stringify(data));
    } catch (error) {
      void error;
    }
  };

  const sharedPrefill = loadSharedAnswers();

  const catalogFinance: WizardStep[] = [
    { id: 'loan-type', title: 'Loan type', description: 'What are you financing?', icon: FileText },
    { id: 'corporate-structure', title: 'Listed or unlisted', description: 'Needed for EVIC vs equity + debt', icon: Building2 },
    { id: 'emission-status', title: 'Company GHG', description: 'Do you have company emissions data?', icon: AlertCircle },
    { id: 'verification', title: 'Verification', description: 'Verification details', icon: Shield },
    { id: 'emission-calculation', title: 'Inputs', description: 'Enter the data for this option', icon: Calculator },
    { id: 'results', title: 'Results', description: 'Financed emissions', icon: CheckCircle }
  ];
  const catalogFacilitated: WizardStep[] = [
    { id: 'corporate-structure', title: 'Listed or unlisted', description: 'Is the company listed or unlisted?', icon: Building2 },
    { id: 'emission-status', title: 'Company GHG', description: 'Do you have company emissions data?', icon: AlertCircle },
    { id: 'verification', title: 'Verification', description: 'Verification details', icon: Shield },
    { id: 'emission-calculation', title: 'Inputs', description: 'Calculate facilitated emissions', icon: Calculator },
    { id: 'results', title: 'Results', description: 'Facilitated emissions', icon: CheckCircle }
  ];

  const pendingStepIdRef = useRef<string | null>(null);
  const lastStepIdRef = useRef(mode === 'finance' ? 'loan-type' : 'corporate-structure');
  const [currentStep, setCurrentStep] = useState(0);

  // Check if we should resume at calculation step (coming back from emission calculator)
  // Use ref to track if we've already restored to prevent infinite loops
  const hasRestoredRef = useRef(false);
  
  useEffect(() => {
    if (startFresh) {
      hasRestoredRef.current = false; // Reset flag when starting fresh
      return; // Don't resume if starting fresh
    }
    
    // Only run once per component mount/mode change
    if (hasRestoredRef.current) return;
    
    try {
      const saved = sessionStorage.getItem('esgWizardState');
      if (saved) {
        const parsed = JSON.parse(saved);
        // IMPORTANT: Only restore if the mode matches! Don't use finance data for facilitated mode
        if (parsed.resumeAtCalculation === true && parsed.mode === mode) {
          hasRestoredRef.current = true; // Mark as restored to prevent re-runs
          const sanitized = sanitizeUntrustedWizardSession(parsed);
          const session = sanitized.state;
          const sessionForm =
            session.formData && typeof session.formData === "object"
              ? (session.formData as Record<string, unknown>)
              : undefined;
          if (sanitized.ignoredAutomatic) {
            toast({
              title: "Automatic emissions were not used",
              description: IGNORED_AUTOMATIC_EMISSIONS_NOTICE,
            });
          }
          try {
            sessionStorage.setItem("esgWizardState", JSON.stringify(session));
          } catch (storageError) {
            console.warn("Could not strip untrusted wizard emissions:", storageError);
          }
          const restoredCounterpartyId =
            (typeof session.counterpartyId === "string" ? session.counterpartyId : undefined) ||
            (typeof sessionForm?.counterpartyId === "string" ? sessionForm.counterpartyId : undefined);
          if (restoredCounterpartyId) {
            setCounterpartyId(restoredCounterpartyId);
          }
          
          // Restore form data from sessionStorage
          if (sessionForm) {
            setFormData(prev => {
              const carried = wizardScopesAfterResume(session, sessionForm, {
                scope1Emissions: prev.scope1Emissions,
                scope2Emissions: prev.scope2Emissions,
                scope3Emissions: prev.scope3Emissions,
                verified_emissions: prev.verified_emissions,
                unverified_emissions: prev.unverified_emissions,
              });
              return {
                ...prev,
                ...sessionForm,
                // For facilitated mode, ensure loanTypes is empty (facilitated doesn't have loan types)
                loanTypes: mode === 'facilitated' ? [] : (sessionForm.loanTypes || []),
                scope1Emissions: carried.scope1Emissions,
                scope2Emissions: carried.scope2Emissions,
                scope3Emissions: carried.scope3Emissions,
                verified_emissions: carried.verified_emissions,
                unverified_emissions: carried.unverified_emissions,
              };
            });
            if (isEpaCompanyInventoryBlocked(session)) {
              toast({
                title: "Company inventory not available",
                description: EPA_COMPANY_INVENTORY_MESSAGE,
              });
            }
            console.log('ESGWizard - Restored form data from sessionStorage for mode:', mode, sessionForm);
          }
          
          if (lastStepIdRef.current !== 'results') {
            pendingStepIdRef.current = 'emission-calculation';
          }
          
          // Clear sessionStorage after restoring to prevent it from running again
          sessionStorage.removeItem('esgWizardState');
        } else if (parsed.mode && parsed.mode !== mode) {
          // Different mode detected - clear the sessionStorage to avoid confusion
          console.log('ESGWizard - Different mode detected, clearing sessionStorage. Previous:', parsed.mode, 'Current:', mode);
          sessionStorage.removeItem('esgWizardState');
          hasRestoredRef.current = true; // Mark as handled
        }
      } else {
        hasRestoredRef.current = true; // Mark as handled even if no saved state
      }
    } catch (error) {
      console.error('Error checking resumeAtCalculation:', error);
      hasRestoredRef.current = true; // Mark as handled to prevent retry loops
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startFresh, mode]); // Removed 'steps' from dependencies to prevent infinite loops

  const [formData, setFormData] = useState({
    corporateStructure: '', // 'listed' or 'unlisted'
    loanTypes: [], // Array of loan type objects with quantity
    hasEmissions: '',
    verificationStatus: '',
    calculationMethod: '',
    calculationMethods: {} as Record<string, string>,
    score: 0,
    // Emission scopes (tCO2e)
    scope1Emissions: null as number | null,
    scope2Emissions: null as number | null,
    scope3Emissions: null as number | null,
    // Verification details
    verifierName: '',
    // Auto-calculated emissions
    verified_emissions: 0,
    unverified_emissions: 0,
    uopByInstance: {} as UopByInstance,
    uopActiveKey: '',
    sspByInstance: {} as SspByInstance,
    sspActiveKey: '',
  });

  const PROPERTY_DIRECT_TYPES = ['commercial-real-estate', 'mortgage'];
  const LISTING_TYPES = ['corporate-bond', 'business-loan'];
  const isPropertyDirect =
    mode === 'finance' &&
    formData.loanTypes.length > 0 &&
    formData.loanTypes.every((item) => PROPERTY_DIRECT_TYPES.includes(item.type));
  const isVehicleDirect =
    mode === 'finance' &&
    formData.loanTypes.length > 0 &&
    formData.loanTypes.every((item) => item.type === 'motor-vehicle-loan');
  const isSovereignDirect =
    mode === 'finance' &&
    formData.loanTypes.length > 0 &&
    formData.loanTypes.every((item) => item.type === 'sovereign-debt');
  const isDirectMethod = isPropertyDirect || isVehicleDirect || isSovereignDirect;
  const needsListing =
    mode === 'finance' &&
    formData.loanTypes.some((item) => LISTING_TYPES.includes(item.type));
  const selectedTypeIds = formData.loanTypes.map((item) => item.type);
  const hasBondFamily = selectedTypeIds.some((t) => BOND_FAMILY.includes(t));
  const hasVehicleFamily = selectedTypeIds.includes('motor-vehicle-loan');
  const hasPropertyFamily = selectedTypeIds.some((t) => PROPERTY_FAMILY.includes(t));
  const hasSovereignFamily = selectedTypeIds.includes('sovereign-debt');
  const hasUopFamily = selectedTypeIds.includes(UOP_LOAN_TYPE);
  const hasSspFamily = selectedTypeIds.includes(SSP_LOAN_TYPE);
  const uopQuantity = formData.loanTypes.find((item) => item.type === UOP_LOAN_TYPE)?.quantity || 0;
  const sspQuantity = formData.loanTypes.find((item) => item.type === SSP_LOAN_TYPE)?.quantity || 0;
  const isUopOnly = hasUopFamily && formData.loanTypes.every((item) => item.type === UOP_LOAN_TYPE);
  const isSspOnly = hasSspFamily && formData.loanTypes.every((item) => item.type === SSP_LOAN_TYPE);
  const isQuestionnaireOnly = isUopOnly || isSspOnly;
  const calculatorLoanTypes = filterQuestionnaireOnlyLoanTypes(formData.loanTypes);
  const activeUopKey = formData.uopActiveKey || uopInstanceKey(1);
  const activeUopDraft = formData.uopByInstance?.[activeUopKey];
  const activeSspKey = formData.sspActiveKey || sspInstanceKey(1);
  const activeSspDraft = formData.sspByInstance?.[activeSspKey];
  const uopPersistence = useUopDraftPersistence({
    enabled: isUopOnly,
    drafts: formData.uopByInstance || {},
    activeKey: activeUopKey,
    counterpartyId,
    onReplace: (next) => {
      setFormData((prev) => ({ ...prev, uopByInstance: next }));
    },
  });
  const sspPersistence = useSspDraftPersistence({
    enabled: isSspOnly,
    drafts: formData.sspByInstance || {},
    activeKey: activeSspKey,
    counterpartyId,
    onReplace: (next) => {
      setFormData((prev) => ({ ...prev, sspByInstance: next }));
    },
  });
  const isMixedFamilies =
    [hasBondFamily, hasVehicleFamily, hasPropertyFamily, hasSovereignFamily, hasUopFamily, hasSspFamily].filter(Boolean).length > 1;
  const skipCompanyGhg = isDirectMethod || isQuestionnaireOnly || (isMixedFamilies && !hasBondFamily);
  const methodFor = (type: string) => formData.calculationMethods?.[type] || '';
  const methodForFamily = (types: string[]) => types.map(methodFor).find(Boolean) || '';
  const activityMixLabels = [
    hasVehicleFamily && 'motor vehicle',
    hasPropertyFamily && 'property',
    hasSovereignFamily && 'sovereign',
  ].filter(Boolean) as string[];
  const activityMixPhrase =
    activityMixLabels.length === 0
      ? 'activity loans'
      : activityMixLabels.length === 1
        ? activityMixLabels[0]
        : `${activityMixLabels.slice(0, -1).join(', ')} and ${activityMixLabels[activityMixLabels.length - 1]}`;

  const steps = (() => {
    let next = mode === 'finance' ? [...catalogFinance] : [...catalogFacilitated];
    if (mode === 'finance' && !needsListing) {
      next = next.filter((s) => s.id !== 'corporate-structure');
    }
    if (skipCompanyGhg) {
      next = next.filter((s) => s.id !== 'emission-status');
      if (isQuestionnaireOnly) {
        next = next.filter((s) => s.id !== 'verification');
      } else {
        next = next.map((s) =>
          s.id === 'verification'
            ? isMixedFamilies
              ? { ...s, title: 'Methods by loan', description: 'Choose how you will estimate emissions for each loan type' }
              : { ...s, title: 'How will you estimate emissions?', description: 'Pick the option that best matches the data you have' }
            : s
        );
      }
    } else if (isMixedFamilies) {
      next = next.map((s) => {
        if (s.id === 'emission-status') {
          return {
            ...s,
            title: 'Bond company GHG',
            description: `Only for the corporate bond / business loan — not ${activityMixPhrase}`,
          };
        }
        if (s.id === 'verification') {
          return {
            ...s,
            title: 'Methods by loan',
            description: `Bond can use company GHG; ${activityMixPhrase} always use activity data`,
          };
        }
        return s;
      });
    }
    if (mode === 'finance' && hasUopFamily) {
      const activeDraft = formData.uopByInstance?.[formData.uopActiveKey || uopInstanceKey(1)];
      const uopSteps = uopWizardSteps(activeDraft).map((step) => ({
        id: step.id,
        title: step.title,
        shortTitle: step.shortTitle,
        description: step.description,
        icon: Layers,
      }));
      if (isUopOnly) {
        next = next.filter((s) => s.id !== 'emission-calculation' && s.id !== 'results');
      }
      const insertAt = next.findIndex((s) => s.id === 'emission-calculation' || s.id === 'results');
      const at = insertAt >= 0 ? insertAt : next.length;
      next = [...next.slice(0, at), ...uopSteps, ...next.slice(at)];
    }
    if (mode === 'finance' && hasSspFamily) {
      const activeDraft = formData.sspByInstance?.[formData.sspActiveKey || sspInstanceKey(1)];
      const sspSteps = sspWizardSteps(activeDraft).map((step) => ({
        id: step.id,
        title: step.title,
        shortTitle: step.shortTitle,
        description: step.description,
        icon: Boxes,
      }));
      if (isSspOnly) {
        next = next.filter((s) => s.id !== 'emission-calculation' && s.id !== 'results');
      }
      const insertAt = next.findIndex((s) => s.id === 'emission-calculation' || s.id === 'results');
      const at = insertAt >= 0 ? insertAt : next.length;
      next = [...next.slice(0, at), ...sspSteps, ...next.slice(at)];
    }
    return next;
  })();

  useEffect(() => {
    if (mode !== 'finance' || formData.loanTypes.length === 0) return;
    if (!needsListing && formData.corporateStructure !== 'unlisted') {
      setFormData((prev) => ({ ...prev, corporateStructure: 'unlisted' }));
    }
  }, [mode, needsListing, formData.loanTypes.length, formData.corporateStructure]);

  useEffect(() => {
    if (mode !== 'finance') return;
    setFormData((prev) => {
      const qty = prev.loanTypes.find((item) => item.type === UOP_LOAN_TYPE)?.quantity || 0;
      const nextMap = ensureUopInstances(prev.uopByInstance, qty);
      const keys = Object.keys(nextMap);
      const prevKeys = Object.keys(prev.uopByInstance || {});
      const sameShape =
        keys.length === prevKeys.length &&
        keys.every((key) => prev.uopByInstance?.[key]?.financingInstanceId === nextMap[key]?.financingInstanceId);
      const active = keys.includes(prev.uopActiveKey) ? prev.uopActiveKey : keys[0] || '';
      if (sameShape && prev.uopActiveKey === active) return prev;
      return { ...prev, uopByInstance: nextMap, uopActiveKey: active };
    });
  }, [mode, uopQuantity]);

  useEffect(() => {
    if (mode !== 'finance') return;
    setFormData((prev) => {
      const qty = prev.loanTypes.find((item) => item.type === SSP_LOAN_TYPE)?.quantity || 0;
      const nextMap = ensureSspInstances(prev.sspByInstance, qty);
      const keys = Object.keys(nextMap);
      const prevKeys = Object.keys(prev.sspByInstance || {});
      const sameShape =
        keys.length === prevKeys.length &&
        keys.every((key) => prev.sspByInstance?.[key]?.financingInstanceId === nextMap[key]?.financingInstanceId);
      const active = keys.includes(prev.sspActiveKey) ? prev.sspActiveKey : keys[0] || '';
      if (sameShape && prev.sspActiveKey === active) return prev;
      return { ...prev, sspByInstance: nextMap, sspActiveKey: active };
    });
  }, [mode, sspQuantity]);

  useEffect(() => {
    const currentId = steps[currentStep]?.id;
    if (currentId) {
      lastStepIdRef.current = currentId;
      return;
    }
    const mapped = steps.findIndex((s) => s.id === lastStepIdRef.current);
    setCurrentStep(mapped >= 0 ? mapped : 0);
  }, [steps, currentStep]);

  useEffect(() => {
    const target = pendingStepIdRef.current;
    if (!target) return;
    const idx = steps.findIndex((s) => s.id === target);
    if (idx >= 0) {
      setCurrentStep(idx);
      pendingStepIdRef.current = null;
    }
  }, [steps]);

  // Track completed steps for visual indicators
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  
  // Track validation errors for inline display
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  
  // Auto-save state
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const autoSaveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [results, setResults] = useState<EmissionResultRow[]>([]);

  // Helper function to sanitize numeric values for database storage
  const sanitizeNumericValue = (value: unknown): number | null => {
    if (value === null || value === undefined || value === "") return null;
    const n = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(n)) return null;
    return n;
  };

  // Save questionnaire data to database
  const saveQuestionnaireData = async () => {
    if (!counterpartyId) {
      console.warn('No counterparty ID available for saving questionnaire data');
      return;
    }

    // Validate that counterpartyId is a UUID (not a string code)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(counterpartyId)) {
      console.error('Invalid counterparty ID format (not a UUID):', counterpartyId);
      toast({
        title: "Invalid Company ID",
        description: "The company ID format is invalid. Please try again.",
        variant: "destructive"
      });
      return;
    }

    // Convert form data to match database schema
    const questionnaireData = {
      counterparty_id: counterpartyId,
      corporate_structure: formData.corporateStructure || 'unlisted',
      has_emissions: formData.hasEmissions === 'yes',
      scope1_emissions: formData.scope1Emissions ?? null,
      scope2_emissions: formData.scope2Emissions ?? null,
      scope3_emissions: formData.scope3Emissions ?? null,
      verification_status: formData.verificationStatus || 'unverified',
      verifier_name: formData.verifierName || null,
      // These fields are not captured in the current questionnaire but are required by the schema
      evic: null,
      total_equity_plus_debt: null,
      share_price: null,
      outstanding_shares: null,
      total_debt: null,
      minority_interest: null,
      preferred_stock: null,
      total_equity: null
    };

    try {
      console.log('Saving questionnaire data to database:', {
        counterpartyId,
        questionnaireData,
        formData: {
          scope1Emissions: formData.scope1Emissions,
          scope2Emissions: formData.scope2Emissions,
          scope3Emissions: formData.scope3Emissions,
          hasEmissions: formData.hasEmissions,
          verificationStatus: formData.verificationStatus
        }
      });
      
      await PortfolioClient.upsertCounterpartyQuestionnaire(questionnaireData);

      console.log('✅ Questionnaire data saved successfully to database');
      toast({
        title: "Questionnaire Data Saved",
        description: "Successfully saved questionnaire responses to the database.",
        variant: "default"
      });
    } catch (error) {
      console.error('❌ Error saving questionnaire data:', error);
      console.error('Questionnaire data being saved:', questionnaireData);
      console.error('Counterparty ID being used:', counterpartyId);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast({
        title: "Unable to Save Progress",
        description: `Your responses could not be saved: ${errorMessage}. Please check your internet connection and try again. Your data is safe in your browser.`,
        variant: "destructive"
      });
      throw error; // Re-throw so auto-save can handle it
    }
  };

  // Save questionnaire data to database and return the questionnaire record
  const saveQuestionnaireDataAndGetId = async () => {
    if (!counterpartyId) {
      console.warn('No counterparty ID available for saving questionnaire data');
      return null;
    }

    // Validate that counterpartyId is a UUID (not a string code)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(counterpartyId)) {
      console.error('Invalid counterparty ID format (not a UUID):', counterpartyId);
      toast({
        title: "Invalid Company ID",
        description: "The company ID format is invalid. Please go back and select a company again, or contact support if this issue persists.",
        variant: "destructive"
      });
      return null;
    }

    // Convert form data to match database schema
    const questionnaireData = {
      counterparty_id: counterpartyId,
      corporate_structure: formData.corporateStructure || 'unlisted',
      has_emissions: formData.hasEmissions === 'yes',
      scope1_emissions: formData.scope1Emissions ?? null,
      scope2_emissions: formData.scope2Emissions ?? null,
      scope3_emissions: formData.scope3Emissions ?? null,
      verification_status: formData.verificationStatus || 'unverified',
      verifier_name: formData.verifierName || null,
      // These fields are not captured in the current questionnaire but are required by the schema
      evic: null,
      total_equity_plus_debt: null,
      share_price: null,
      outstanding_shares: null,
      total_debt: null,
      minority_interest: null,
      preferred_stock: null,
      total_equity: null
    };

    try {
      const questionnaire = await PortfolioClient.upsertCounterpartyQuestionnaire(questionnaireData);
      return questionnaire;
    } catch (error) {
      console.error('Error saving questionnaire data:', error);
      console.error('Questionnaire data being saved:', questionnaireData);
      console.error('Counterparty ID being used:', counterpartyId);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast({
        title: "Unable to Save Progress",
        description: `Your responses could not be saved: ${errorMessage}. Please check your internet connection and try again.`,
        variant: "destructive"
      });
      return null;
    }
  };

  // Delete ALL finance emission calculations for a counterparty and mode (used when startFresh is true)
  const deleteAllFinanceEmissionCalculations = async (counterpartyId: string, calculationMode: 'finance' | 'facilitated') => {
    try {
      await PortfolioClient.deleteAllEmissionCalculationsForMode(counterpartyId, calculationMode);
      console.log('Deleted all emission calculations for fresh start');
    } catch (error) {
      console.warn('Error in deleteAllFinanceEmissionCalculations:', error);
    }
  };

  // Clean up old finance emission calculations that are no longer needed
  const cleanupOldFinanceEmissionCalculations = async (
    counterpartyId: string,
    currentResults: Array<{
      type: string;
      label: string;
      attributionFactor: number;
      financedEmissions: number;
      denominatorLabel: string;
      denominatorValue: number;
      dataQualityScore?: number;
      financingInstanceId?: string;
    }>
  ) => {
    try {
      await PortfolioClient.cleanupStaleEmissionCalculations(
        counterpartyId,
        mode,
        currentResults.map((r) => r.type),
        currentResults
          .map((r) => r.financingInstanceId)
          .filter((id): id is string => Boolean(id)),
      );
      console.log('Cleaned up old emission calculations');
    } catch (error) {
      console.warn('Error in cleanup function:', error);
    }
  };

  // Save emission calculations to database
  const saveEmissionCalculations = async (
    calculationResults: EmissionResultRow[],
    formData?: Record<string, unknown>
  ) => {
    console.log('🔍 ESGWizard - saveEmissionCalculations called');
    console.log('🔍 ESGWizard - counterpartyId:', counterpartyId);
    console.log('🔍 ESGWizard - calculationResults:', calculationResults);
    console.log('🔍 ESGWizard - mode:', mode);
    
    if (!counterpartyId) {
      console.warn('❌ ESGWizard - No counterparty ID available for saving emission calculations');
      throw new Error("No company ID available. Please try again.");
    }

    // Validate that counterpartyId is a UUID (not a string code)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(counterpartyId)) {
      console.error('❌ ESGWizard - Invalid counterparty ID format (not a UUID):', counterpartyId);
      throw new Error("The company ID format is invalid. Please try again.");
    }

    console.log('✅ ESGWizard - Counterparty ID is valid UUID:', counterpartyId);
    rejectUopReportableResults(calculationResults);
    rejectSspReportableResults(calculationResults);
    assertReportableResults(calculationResults);

    try {
      // Save questionnaire data first and get the questionnaire ID
      const questionnaire = await saveQuestionnaireDataAndGetId();

      // Never wipe prior asset-class calculations on save.
      // startFresh only clears the wizard form — existing DB rows are merged below.
      void startFresh;
      void deleteAllFinanceEmissionCalculations;

      // Merge with previously saved component rows so adding Vehicle Loan later
      // does not overwrite Project Finance (etc.).
      const currentInstanceIds = new Set(
        calculationResults
          .map((r) => r.financingInstanceId || extractFinancingInstanceId(r.pcafInputs))
          .filter((id): id is string => Boolean(id))
      );
      let preservedResults: EmissionResultRow[] = [];
      try {
        const existingAgg = await PortfolioClient.getEmissionCalculations(counterpartyId);
        const prior = (existingAgg || []).find(
          (row: { calculation_type?: string; formula_id?: string }) =>
            row.calculation_type === mode && row.formula_id === 'aggregate'
        );
        const priorRows = Array.isArray(prior?.results?.allResults) ? prior.results.allResults : [];
        preservedResults = priorRows
          .filter((row: { financingInstanceId?: string; type?: string }) => {
            const id = row.financingInstanceId;
            if (id && currentInstanceIds.has(id)) return false;
            // If current session recalculated this formula without instance id, prefer current.
            if (!id && calculationResults.some((r) => r.type === row.type)) return false;
            return Boolean(row.type || row.label);
          })
          .map((row: Record<string, unknown>) => ({
            type: String(row.type || 'unknown'),
            label: String(row.label || row.type || 'Loan'),
            attributionFactor: Number(row.attributionFactor || 0),
            financedEmissions: Number(row.financedEmissions || 0),
            denominatorLabel: String(row.denominatorLabel || ''),
            denominatorValue: Number(row.denominatorValue || 0),
            dataQualityScore:
              typeof row.dataQualityScore === 'number' && isFinite(row.dataQualityScore)
                ? Number(row.dataQualityScore)
                : undefined,
            financingInstanceId:
              typeof row.financingInstanceId === 'string' ? row.financingInstanceId : undefined,
            instanceKey: typeof row.instanceKey === 'string' ? row.instanceKey : undefined,
            scopeBreakdown: row.scopeBreakdown as EmissionResultRow['scopeBreakdown'],
          }));
      } catch (mergeErr) {
        console.warn('Could not load prior emission rows for merge:', mergeErr);
      }

      const mergedResults: EmissionResultRow[] = [...preservedResults, ...calculationResults];

      // Calculate aggregated values across preserved + newly calculated results
      const totalFinancedEmissions = mergedResults.reduce(
        (sum, r) => sum + (sanitizeNumericValue(r.financedEmissions) || 0), 
        0
      );
      const averageAttributionFactor = mergedResults.length > 0
        ? mergedResults.reduce((sum, r) => sum + (sanitizeNumericValue(r.attributionFactor) || 0), 0) / mergedResults.length
        : 0;
      const firstResult = mergedResults[0];

      const resultsWithDataQualityScores = mergedResults.filter(
        (r) => r.dataQualityScore != null && isFinite(r.dataQualityScore)
      );
      const averageDataQualityScore =
        resultsWithDataQualityScores.length > 0
          ? resultsWithDataQualityScores.reduce((sum, r) => sum + (r.dataQualityScore as number), 0) /
            resultsWithDataQualityScores.length
          : null;

      const reportingYear = readSelectedReportingYear();
      if (!Number.isFinite(reportingYear)) {
        throw new Error("Select a reporting year before saving this calculation.");
      }
      const outstandingAmount = sanitizeNumericValue(formData?.outstandingLoan);

      // Save individual records for each loan type (for detailed tracking)
      for (const result of calculationResults) {
        const instanceId =
          result.financingInstanceId || extractFinancingInstanceId(result.pcafInputs);
        const identity = identityFieldsForSave(instanceId, result.instanceKey, result.type);
        await PortfolioClient.saveFinanceEmissionCalculation({
          counterparty_id: counterpartyId,
          outstanding_amount:
            sanitizeNumericValue(result.pcafInputs?.outstanding_amount) ?? outstandingAmount,
          reporting_year: String(reportingYear),
          calculation_type: mode === 'finance' ? 'finance_emission' : 'facilitated_emission',
          formula_id: result.type,
          formula_name: result.label,
          company_type: (formData?.corporateStructure as 'listed' | 'unlisted') || 'unlisted',
          total_assets: sanitizeNumericValue(formData?.totalAssets || 0),
          evic: sanitizeNumericValue(result.denominatorValue),
          total_equity_plus_debt: sanitizeNumericValue(result.denominatorValue),
          financed_emissions: sanitizeNumericValue(result.financedEmissions),
          attribution_factor: sanitizeNumericValue(result.attributionFactor),
          data_quality_score: sanitizeNumericValue(
            result.dataQualityScore != null && isFinite(result.dataQualityScore)
              ? result.dataQualityScore
              : null
          ),
          status: 'completed',
          share_price: sanitizeNumericValue(formData?.sharePrice || 0),
          outstanding_shares: sanitizeNumericValue(formData?.outstandingShares || 0),
          total_debt: sanitizeNumericValue(formData?.totalDebt || 0),
          total_equity: sanitizeNumericValue(formData?.totalEquity || 0),
          minority_interest: sanitizeNumericValue(formData?.minorityInterest || 0),
          preferred_stock: sanitizeNumericValue(formData?.preferredStock || 0),
          pcaf_formula_id: result.pcafFormulaId,
          pcaf_inputs: {
            ...(result.pcafInputs || {}),
            ...identity,
          },
          financing_instance_id: instanceId,
          instance_key: result.instanceKey,
          current_count_for_formula: countResultsForFormula(calculationResults, result.type),
        });
      }

      // Save a single aggregate record to emission_calculations table (this is what the portfolio view reads from)
      // Use 'aggregate' as formula_id to ensure we have one record per calculation_type
      console.log('🔍 ESGWizard - About to save aggregate record with:');
      console.log('  - counterparty_id:', counterpartyId);
      console.log('  - calculation_type:', mode);
      console.log('  - formula_id: aggregate');
      console.log('  - totalFinancedEmissions:', totalFinancedEmissions);
      
      const savedCalculation = await PortfolioClient.upsertEmissionCalculation({
        counterparty_id: counterpartyId,
        exposure_id: null,
        questionnaire_id: questionnaire?.id || null,
        calculation_type: mode, // 'finance' or 'facilitated'
        company_type: (() => {
          const structure = formData?.corporateStructure;
          return typeof structure === "string" && structure ? structure : "unlisted";
        })(),
        formula_id: 'aggregate', // Always use 'aggregate' for the main record shown in Company Detail
        inputs: {
          corporateStructure: formData?.corporateStructure,
          hasEmissions: formData?.hasEmissions,
          verificationStatus: formData?.verificationStatus,
          scope1Emissions: formData?.scope1Emissions,
          scope2Emissions: formData?.scope2Emissions,
          scope3Emissions: formData?.scope3Emissions,
          verifierName: formData?.verifierName,
          outstandingLoan: outstandingAmount,
          reporting_year: String(reportingYear),
          sharePrice: formData?.sharePrice,
          outstandingShares: formData?.outstandingShares,
          totalDebt: formData?.totalDebt,
          totalEquity: formData?.totalEquity,
          minorityInterest: formData?.minorityInterest,
          preferredStock: formData?.preferredStock,
          loanTypes: mergedResults.map(r => r.type),
          loanLabels: mergedResults.map(r => r.label)
        },
        results: {
          // Aggregate preserved prior rows + newly calculated rows (additive, not overwrite)
          allResults: mergedResults.map(r => ({
            type: r.type,
            label: r.label,
            attributionFactor: sanitizeNumericValue(r.attributionFactor),
            financedEmissions: sanitizeNumericValue(r.financedEmissions),
            denominatorLabel: r.denominatorLabel,
            denominatorValue: sanitizeNumericValue(r.denominatorValue),
            dataQualityScore:
              r.dataQualityScore != null && isFinite(r.dataQualityScore)
                ? sanitizeNumericValue(r.dataQualityScore)
                : null,
            financingInstanceId: r.financingInstanceId || extractFinancingInstanceId(r.pcafInputs),
            instanceKey: r.instanceKey || null,
            ...serializeFinancedScopeBreakdown(r.scopeBreakdown),
          })),
          // Use first result for single values (usually same for all)
          attributionFactor: sanitizeNumericValue(averageAttributionFactor),
          financedEmissions: sanitizeNumericValue(totalFinancedEmissions),
          denominatorLabel: firstResult?.denominatorLabel || '',
          denominatorValue: sanitizeNumericValue(firstResult?.denominatorValue || 0),
          loanType: mergedResults.length === 1 ? firstResult?.type : 'multiple',
          loanLabel: mergedResults.length === 1 ? firstResult?.label : `${mergedResults.length} loan types`,
          dataQualityScore:
            averageDataQualityScore != null && isFinite(averageDataQualityScore)
              ? sanitizeNumericValue(averageDataQualityScore)
              : null
        },
        financed_emissions: sanitizeNumericValue(totalFinancedEmissions), // Sum all financed emissions
        attribution_factor: sanitizeNumericValue(averageAttributionFactor),
        data_quality_score:
          averageDataQualityScore != null && isFinite(averageDataQualityScore)
            ? sanitizeNumericValue(averageDataQualityScore)
            : null,
        evic: sanitizeNumericValue(firstResult?.denominatorValue || 0),
        total_equity_plus_debt: sanitizeNumericValue(firstResult?.denominatorValue || 0),
        status: 'completed'
      });

      console.log('✅ Successfully saved aggregate record to emission_calculations table:', savedCalculation);
      console.log('✅ Total financed emissions:', totalFinancedEmissions);
      console.log('✅ Calculation type:', mode);
      console.log('✅ Counterparty ID:', counterpartyId);

      // Cache enough for Company Detail to show breakdown (+) and data quality scores immediately — not only after DB refetch
      try {
        const cacheKey = `latestEmissionSummary:${counterpartyId}:${mode}`;
        const summary = {
          financed_emissions: totalFinancedEmissions,
          attribution_factor: averageAttributionFactor,
          denominator_value: firstResult?.denominatorValue || 0,
          updated_at: new Date().toISOString(),
          calculation_type: mode,
          allResults: mergedResults.map((r) => ({
            type: r.type,
            label: r.label,
            attributionFactor: sanitizeNumericValue(r.attributionFactor),
            financedEmissions: sanitizeNumericValue(r.financedEmissions),
            denominatorLabel: r.denominatorLabel,
            denominatorValue: sanitizeNumericValue(r.denominatorValue),
            dataQualityScore:
              r.dataQualityScore != null && isFinite(r.dataQualityScore)
                ? sanitizeNumericValue(r.dataQualityScore)
                : null,
            financingInstanceId: r.financingInstanceId || extractFinancingInstanceId(r.pcafInputs),
            instanceKey: r.instanceKey || null,
            ...serializeFinancedScopeBreakdown(r.scopeBreakdown),
          })),
          dataQualityScore:
            averageDataQualityScore != null && isFinite(averageDataQualityScore)
              ? sanitizeNumericValue(averageDataQualityScore)
              : null,
          inputs: {
            corporateStructure: formData?.corporateStructure,
            hasEmissions: formData?.hasEmissions,
            verificationStatus: formData?.verificationStatus,
            scope1Emissions: formData?.scope1Emissions,
            scope2Emissions: formData?.scope2Emissions,
            scope3Emissions: formData?.scope3Emissions,
            verifierName: formData?.verifierName,
            outstandingLoan: outstandingAmount,
            reporting_year: String(reportingYear),
            sharePrice: formData?.sharePrice,
            outstandingShares: formData?.outstandingShares,
            totalDebt: formData?.totalDebt,
            totalEquity: formData?.totalEquity,
            minorityInterest: formData?.minorityInterest,
            preferredStock: formData?.preferredStock,
            loanTypes: mergedResults.map((r) => r.type),
            loanLabels: mergedResults.map((r) => r.label)
          }
        };
        sessionStorage.setItem(cacheKey, JSON.stringify(summary));
        console.log('✅ Cached latest emission summary:', cacheKey, summary);
      } catch (e) {
        console.warn('Failed to cache latest emission summary:', e);
      }

      // Bound facility calculations keep the register snapshot as the financing balance.
      // Manual-entry saves still update the legacy exposure record.
      const outstandingLoan = sanitizeNumericValue(formData?.outstandingLoan);
      if (
        outstandingLoan != null &&
        outstandingLoan > 0 &&
        !boundCalculationSkipsLegacyExposureWrite(calculationResults)
      ) {
        try {
          await PortfolioClient.updateExposureAmountForCounterparty(
            counterpartyId,
            outstandingLoan
          );
          console.log('Successfully updated exposure amount');
        } catch (error) {
          console.warn('Failed to update exposure amount:', error);
        }
      }

      // Do not delete prior asset-class instances after save (additive calculations).
      void cleanupOldFinanceEmissionCalculations;

      toast({
        title: "Emission Calculations Saved",
        description: `Saved ${calculationResults.length} new calculation(s). Company total now includes ${mergedResults.length} asset-class row(s).`,
        variant: "default"
      });

      // Refresh portfolio data if available
      const appWindow = window as RefreshPortfolioWindow;
      if (typeof appWindow.refreshPortfolioData === 'function') {
        try {
          await appWindow.refreshPortfolioData();
          console.log('Portfolio data refreshed after saving emission calculations');
        } catch (error) {
          console.warn('Failed to refresh portfolio data:', error);
        }
      }
    } catch (error) {
      console.error('Error saving emission calculations:', error);
      console.error('Counterparty ID being used for emission calculations:', counterpartyId);
      console.error('Calculation results being saved:', calculationResults);
      throw error;
    }
  };

  // Remove the loadQuestionnaireFromDatabase function - always start fresh

  // Always start completely fresh - no pre-filling from database or sessionStorage

  // Auto-save functionality
  const performAutoSave = useRef(async () => {
    if (!counterpartyId || startFresh) return;
    
    setAutoSaveStatus('saving');
    try {
      await saveQuestionnaireData();
      setAutoSaveStatus('saved');
      setTimeout(() => setAutoSaveStatus('idle'), 2000);
    } catch (error) {
      setAutoSaveStatus('error');
      setTimeout(() => setAutoSaveStatus('idle'), 3000);
    }
  });

  // Update the ref when formData changes
  useEffect(() => {
    performAutoSave.current = async () => {
      if (!counterpartyId || startFresh) return;
      
      setAutoSaveStatus('saving');
      try {
        await saveQuestionnaireData();
        setAutoSaveStatus('saved');
        setTimeout(() => setAutoSaveStatus('idle'), 2000);
      } catch (error) {
        setAutoSaveStatus('error');
        setTimeout(() => setAutoSaveStatus('idle'), 3000);
      }
    };
  }, [counterpartyId, startFresh, formData]);

  // Set up auto-save interval
  useEffect(() => {
    if (!counterpartyId || startFresh) return;

    // Clear any existing interval
    if (autoSaveIntervalRef.current) {
      clearInterval(autoSaveIntervalRef.current);
    }

    // Set up new interval (30 seconds)
    autoSaveIntervalRef.current = setInterval(() => {
      performAutoSave.current();
    }, 30000);

    // Cleanup on unmount
    return () => {
      if (autoSaveIntervalRef.current) {
        clearInterval(autoSaveIntervalRef.current);
      }
    };
  }, [counterpartyId, startFresh]);

  // Mark step as completed when moving forward
  useEffect(() => {
    if (canProceed() && currentStep > 0) {
      setCompletedSteps(prev => new Set([...prev, currentStep - 1]));
    }
  }, [currentStep]);

  const handleNext = () => {
    // Validate before proceeding
    const errors = validateCurrentStep();
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      toast({
        title: "Validation Error",
        description: "Please fix the errors before proceeding",
        variant: "destructive"
      });
      return;
    }

    // Mark current step as completed
    setCompletedSteps(prev => new Set([...prev, currentStep]));
    setValidationErrors({});

    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      setValidationErrors({});
    }
  };

  const handleLeaveUop = (suggestedLoanType?: string | null) => {
    setValidationErrors({});
    if (suggestedLoanType) {
      pendingStepIdRef.current = 'loan-type';
      setFormData((prev) => {
        const remaining = prev.loanTypes.filter((item) => item.type !== UOP_LOAN_TYPE);
        if (!remaining.some((item) => item.type === suggestedLoanType)) {
          remaining.push({ type: suggestedLoanType, quantity: 1 });
        }
        return { ...prev, loanTypes: remaining };
      });
      return;
    }
    const idx = steps.findIndex((s) => s.id === 'loan-type');
    if (idx >= 0) setCurrentStep(idx);
  };

  const handleLeaveSsp = (suggestedLoanType?: string | null) => {
    setValidationErrors({});
    if (suggestedLoanType) {
      pendingStepIdRef.current = 'loan-type';
      setFormData((prev) => {
        const remaining = prev.loanTypes.filter((item) => item.type !== SSP_LOAN_TYPE);
        if (!remaining.some((item) => item.type === suggestedLoanType)) {
          remaining.push({ type: suggestedLoanType, quantity: 1 });
        }
        return { ...prev, loanTypes: remaining };
      });
      return;
    }
    const idx = steps.findIndex((s) => s.id === 'loan-type');
    if (idx >= 0) setCurrentStep(idx);
  };

  // Handle step click with confirmation if data will be lost
  const handleStepClick = (stepIndex: number) => {
    if (stepIndex === currentStep) return;
    
    // If going backwards, allow it
    if (stepIndex < currentStep) {
      setCurrentStep(stepIndex);
      setValidationErrors({});
      return;
    }

    // If going forwards, validate current step first
    const errors = validateCurrentStep();
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      toast({
        title: "Complete Current Step",
        description: "Please complete the current step before proceeding",
        variant: "destructive"
      });
      return;
    }

    setCurrentStep(stepIndex);
    setValidationErrors({});
  };

  // Validate current step fields
  const validateCurrentStep = (customFormData?: typeof formData): Record<string, string> => {
    const dataToValidate = customFormData || formData;
    const errors: Record<string, string> = {};
    const stepId = steps[currentStep]?.id;

    switch (stepId) {
      case 'corporate-structure':
        if (!dataToValidate.corporateStructure) {
          errors.corporateStructure = 'Please select a corporate structure';
        }
        break;
      case 'loan-type':
        if (dataToValidate.loanTypes.length === 0) {
          errors.loanTypes = 'Please select at least one loan type';
        }
        break;
      case 'emission-status':
        if (!dataToValidate.hasEmissions) {
          errors.hasEmissions = 'Please indicate if you have emissions calculated';
        }
        break;
      case 'verification':
        if (isMixedFamilies) {
          if (hasBondFamily && dataToValidate.hasEmissions === 'yes' && !dataToValidate.verificationStatus) {
            errors.verificationStatus = 'Please select verification status for the bond / loan';
          }
          if (hasBondFamily && dataToValidate.hasEmissions === 'yes' && dataToValidate.verificationStatus === 'verified' && !dataToValidate.verifierName.trim()) {
            errors.verifierName = 'Please enter the verifier name';
          }
          if (hasBondFamily && dataToValidate.hasEmissions === 'no' && !BOND_FAMILY.some((t) => dataToValidate.calculationMethods?.[t])) {
            errors.calculationMethod = 'Select a calculation method for the corporate bond / business loan';
          }
          if (hasVehicleFamily && !dataToValidate.calculationMethods?.['motor-vehicle-loan']) {
            errors.vehicleMethod = 'Answer the motor vehicle data questions to choose a method';
          }
          if (hasPropertyFamily && !PROPERTY_FAMILY.some((t) => dataToValidate.calculationMethods?.[t])) {
            errors.propertyMethod = 'Select a calculation method for the property loan';
          }
          if (hasSovereignFamily && !dataToValidate.calculationMethods?.['sovereign-debt']) {
            errors.sovereignMethod = 'Select a calculation method for sovereign debt';
          }
          break;
        }
        if (isDirectMethod) {
          if (!dataToValidate.calculationMethod) {
            errors.calculationMethod = isVehicleDirect
              ? 'Answer the motor vehicle data questions to choose a method'
              : 'Please select a calculation method';
          }
          break;
        }
        if (dataToValidate.hasEmissions === 'yes' && !dataToValidate.verificationStatus) {
          errors.verificationStatus = 'Please select verification status';
        } else if (dataToValidate.hasEmissions === 'yes' && dataToValidate.verificationStatus === 'verified' && !dataToValidate.verifierName.trim()) {
          errors.verifierName = 'Please enter the verifier name';
        } else if (dataToValidate.hasEmissions === 'no' && !dataToValidate.calculationMethod) {
          errors.calculationMethod = 'Please select a calculation method';
        }
        if (dataToValidate.hasEmissions === 'yes') {
          const reported = sumReportedScopes(
            dataToValidate.scope1Emissions,
            dataToValidate.scope2Emissions,
            dataToValidate.scope3Emissions
          );
          if (reported == null) {
            errors.scopeEmissions = 'Enter at least one scope. Leave a field blank if it is not reported; enter 0 only when emissions are reported as zero.';
          }
        }
        break;
      case 'uop-eligibility':
      case 'uop-structure':
      case 'uop-allocation':
      case 'uop-emissions':
      case 'uop-review':
      case 'uop-emissions-path':
      case 'uop-holdings':
      case 'uop-assets': {
        const draft = dataToValidate.uopByInstance?.[dataToValidate.uopActiveKey || uopInstanceKey(1)];
        if (!draft) {
          errors.uop = 'Complete the Use of Proceeds questions for this structure.';
          break;
        }
        Object.assign(errors, validateUopStep(stepId, draft));
        break;
      }
      case 'ssp-eligibility':
      case 'ssp-deal':
      case 'ssp-structure':
      case 'ssp-review': {
        const draft = dataToValidate.sspByInstance?.[dataToValidate.sspActiveKey || sspInstanceKey(1)];
        if (!draft) {
          errors.ssp = 'Complete the Securitization questions for this investment.';
          break;
        }
        Object.assign(errors, validateSspStep(draft, stepId));
        break;
      }
    }

    return errors;
  };

  const updateFormData = (
    field: string,
    value: string | number | null | Array<{ type: string; quantity: number }>,
  ) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Auto-calculate verified/unverified emissions when scope emissions change
      if (['scope1Emissions', 'scope2Emissions', 'scope3Emissions', 'verificationStatus'].includes(field)) {
        const totalEmissions = sumReportedScopes(
          updated.scope1Emissions,
          updated.scope2Emissions,
          updated.scope3Emissions
        ) ?? 0;
        
        if (updated.verificationStatus === 'verified') {
          updated.verified_emissions = totalEmissions;
          updated.unverified_emissions = 0;
        } else if (updated.verificationStatus === 'unverified') {
          updated.unverified_emissions = totalEmissions;
          updated.verified_emissions = 0;
        }
      }
      
      // Immediately validate with the updated form data
      const errors = validateCurrentStep(updated);
      
      // Update validation errors immediately - replace all errors for current step
      setValidationErrors(errors);
      
      return updated;
    });
  };

  const updateActiveUop = (nextDraft: NonNullable<typeof activeUopDraft>) => {
    setFormData((prev) => {
      const key = prev.uopActiveKey || uopInstanceKey(1);
      const updated = {
        ...prev,
        uopByInstance: { ...prev.uopByInstance, [key]: nextDraft },
      };
      setValidationErrors((prev) =>
        Object.keys(prev).length === 0 ? prev : validateUopStep(steps[currentStep]?.id, nextDraft)
      );
      return updated;
    });
  };

  const updateActiveSsp = (nextDraft: NonNullable<typeof activeSspDraft>) => {
    setFormData((prev) => {
      const key = prev.sspActiveKey || sspInstanceKey(1);
      const updated = {
        ...prev,
        sspByInstance: { ...prev.sspByInstance, [key]: nextDraft },
      };
      setValidationErrors((prev) =>
        Object.keys(prev).length === 0 ? prev : validateSspStep(nextDraft, steps[currentStep]?.id)
      );
      return updated;
    });
  };

  const applyMethods = (types: string[], method: string) => {
    setFormData((prev) => {
      const calculationMethods = { ...(prev.calculationMethods || {}) };
      types.forEach((type) => {
        if (prev.loanTypes.some((item) => item.type === type)) {
          calculationMethods[type] = method;
        }
      });
      const updated = { ...prev, calculationMethod: method, calculationMethods };
      setValidationErrors(validateCurrentStep(updated));
      return updated;
    });
  };

  // No persistence - always start fresh

  const addLoanType = (loanType: string, quantity: number = 1) => {
    const existingIndex = formData.loanTypes.findIndex(item => item.type === loanType);
    if (existingIndex >= 0) {
      // Update quantity if already exists
      setFormData(prev => ({
        ...prev,
        loanTypes: prev.loanTypes.map((item, index) => 
          index === existingIndex 
            ? { ...item, quantity: item.quantity + quantity }
            : item
        )
      }));
    } else {
      // Add new loan type
      setFormData(prev => ({
        ...prev,
        loanTypes: [...prev.loanTypes, { type: loanType, quantity }]
      }));
    }
  };

  const removeLoanType = (loanType: string) => {
    setFormData(prev => ({
      ...prev,
      loanTypes: prev.loanTypes.filter(item => item.type !== loanType)
    }));
  };

  const updateLoanTypeQuantity = (loanType: string, quantity: number) => {
    if (quantity <= 0) {
      removeLoanType(loanType);
      return;
    }
    
    setFormData(prev => ({
      ...prev,
      loanTypes: prev.loanTypes.map(item => 
        item.type === loanType 
          ? { ...item, quantity }
          : item
      )
    }));
  };

  // Remove tab handling since we only show one form based on mode

  const renderStepContent = () => {
    if (!steps[currentStep]) {
      return <div className="text-center text-muted-foreground py-8">Loading step content...</div>;
    }
    
    switch (steps[currentStep].id) {
      case 'corporate-structure': {
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ChoiceTile
                selected={formData.corporateStructure === 'listed'}
                title="Listed company"
                description="Shares trade on a public exchange. Attribution uses EVIC."
                onClick={() => updateFormData('corporateStructure', 'listed')}
              />
              <ChoiceTile
                selected={formData.corporateStructure === 'unlisted'}
                title="Unlisted company"
                description="Private company. Attribution uses total equity + debt."
                onClick={() => updateFormData('corporateStructure', 'unlisted')}
              />
            </div>
            {validationErrors.corporateStructure && (
              <p className="text-sm text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {validationErrors.corporateStructure}
              </p>
            )}
          </div>
        );
      }

      case 'loan-type': {
        if (mode === 'facilitated') {
          return null;
        }

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LOAN_TYPE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isSelected = formData.loanTypes.some(item => item.type === option.value);
                const selectedItem = formData.loanTypes.find(item => item.type === option.value);

                return (
                  <div
                    key={option.value}
                    className={cn(TILE, isSelected ? TILE_ON : TILE_OFF, 'relative')}
                  >
                    <button
                      type="button"
                      data-testid={`loan-type-${option.value}`}
                      onClick={() => {
                        if (isSelected) removeLoanType(option.value);
                        else addLoanType(option.value, 1);
                      }}
                      className="w-full text-left"
                    >
                      <div className="flex gap-3">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                            isSelected ? 'bg-[#0F6E56] text-white' : 'bg-[#F1F5F9] text-[#64748B]'
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 pr-6">
                          <p className="font-semibold text-[#0F172A] tracking-[-0.01em]">{option.label}</p>
                          <p className="text-sm text-[#64748B] mt-1 leading-relaxed">{option.description}</p>
                        </div>
                      </div>
                    </button>
                    {isSelected && (
                      <div className="mt-3 ml-[52px] flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <span className="text-xs font-medium text-[#64748B]">
                          {option.value === SSP_LOAN_TYPE ? "Number of investments" : "Quantity"}
                        </span>
                        <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white">
                          <button
                            type="button"
                            className="h-8 w-8 flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                            onClick={() => updateLoanTypeQuantity(option.value, (selectedItem?.quantity || 1) - 1)}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold text-[#0F172A]">
                            {selectedItem?.quantity || 1}
                          </span>
                          <button
                            type="button"
                            className="h-8 w-8 flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                            onClick={() => updateLoanTypeQuantity(option.value, (selectedItem?.quantity || 1) + 1)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {option.value === SSP_LOAN_TYPE ? (
                          <span className="text-[11px] text-[#94A3B8]">
                            Separate holdings in the same or different deals
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {isMixedFamilies && (
              <p className="text-sm text-[#64748B]">
                Mixed loan types each use their own calculation options. You will pick a method for each on the next steps.
              </p>
            )}
            {validationErrors.loanTypes && (
              <p className="text-sm text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {validationErrors.loanTypes}
              </p>
            )}
          </div>
        );
      }

      case 'emission-status':
        return (
          <div className="space-y-6">
            {isMixedFamilies && (
              <div className="rounded-[14px] border border-[#E8EEF0] bg-[#F8FAFC] p-4 space-y-2">
                <p className="text-sm font-semibold text-[#0F172A]">This question is only for the bond / business loan</p>
                <p className="text-sm text-[#64748B]">
                  {activityMixPhrase.charAt(0).toUpperCase() + activityMixPhrase.slice(1)} never use company GHG.
                  They get their own calculation options on the next step.
                </p>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ChoiceTile
                selected={formData.hasEmissions === 'yes'}
                title={isMixedFamilies ? 'Yes — the company has GHG data' : 'Yes — we have company GHG data'}
                description={
                  isMixedFamilies
                    ? 'Used for the corporate bond / business loan only.'
                    : 'Enter Scope 1, 2 and 3 totals in tCO₂e.'
                }
                onClick={() => updateFormData('hasEmissions', 'yes')}
              />
              <ChoiceTile
                selected={formData.hasEmissions === 'no'}
                title={isMixedFamilies ? 'No — estimate the bond from activity' : 'No — estimate from activity'}
                description={
                  isMixedFamilies
                    ? `Bond uses energy, production, or sector proxies. ${activityMixPhrase.charAt(0).toUpperCase() + activityMixPhrase.slice(1)} still use their own activity methods.`
                    : 'Use energy, production, or sector proxies.'
                }
                onClick={() => updateFormData('hasEmissions', 'no')}
              />
            </div>
            {validationErrors.hasEmissions && (
              <p className="text-sm text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {validationErrors.hasEmissions}
              </p>
            )}

            {formData.hasEmissions === 'yes' && (
              <div className="rounded-[14px] border border-[#E8EEF0] bg-[#F8FAFC] p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">Emissions by scope</h3>
                  <p className="text-sm text-[#64748B] mt-0.5">Values in tCO₂e. Leave blank if not reported. Enter 0 only when the counterparty reported zero emissions.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="scope1" className="text-sm font-medium text-[#334155]">Scope 1</Label>
                    <FormattedNumberInput
                      id="scope1"
                      placeholder="Not reported"
                      value={formData.scope1Emissions}
                      onChange={(value) => updateFormData('scope1Emissions', value)}
                      onClear={() => updateFormData('scope1Emissions', null)}
                      className={`h-11 ${validationErrors.scopeEmissions ? 'border-red-400' : 'border-[#E2E8F0] bg-white'}`}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="scope2" className="text-sm font-medium text-[#334155]">Scope 2</Label>
                    <FormattedNumberInput
                      id="scope2"
                      placeholder="Not reported"
                      value={formData.scope2Emissions}
                      onChange={(value) => updateFormData('scope2Emissions', value)}
                      onClear={() => updateFormData('scope2Emissions', null)}
                      className={`h-11 ${validationErrors.scopeEmissions ? 'border-red-400' : 'border-[#E2E8F0] bg-white'}`}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="scope3" className="text-sm font-medium text-[#334155]">Scope 3</Label>
                    <FormattedNumberInput
                      id="scope3"
                      placeholder="Not reported"
                      value={formData.scope3Emissions}
                      onChange={(value) => updateFormData('scope3Emissions', value)}
                      onClear={() => updateFormData('scope3Emissions', null)}
                      className={`h-11 ${validationErrors.scopeEmissions ? 'border-red-400' : 'border-[#E2E8F0] bg-white'}`}
                    />
                  </div>
                </div>
                {validationErrors.scopeEmissions && (
                  <p className="text-sm text-red-600 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {validationErrors.scopeEmissions}
                  </p>
                )}
              </div>
            )}
          </div>
        );

      case 'verification':
        if (isMixedFamilies) {
          return (
            <div className="space-y-6">
              <p className="text-sm text-[#64748B]">
                {hasBondFamily && formData.hasEmissions === 'yes'
                  ? `Bond uses the company GHG you just entered. ${activityMixPhrase.charAt(0).toUpperCase() + activityMixPhrase.slice(1)} still need their own activity option.`
                  : 'Each loan type has its own options. Pick a method for every group below.'}
              </p>
              {hasBondFamily && formData.hasEmissions === 'yes' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Corporate bond / business loan</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ChoiceTile
                      selected={formData.verificationStatus === 'verified'}
                      title="Verified by a third party"
                      description="Company GHG has been independently checked."
                      onClick={() => updateFormData('verificationStatus', 'verified')}
                    />
                    <ChoiceTile
                      selected={formData.verificationStatus === 'unverified'}
                      title="Not verified"
                      description="Use company GHG totals that have not been independently checked."
                      onClick={() => updateFormData('verificationStatus', 'unverified')}
                    />
                  </div>
                  {formData.verificationStatus === 'verified' && (
                    <Input
                      id="verifier-name-mixed"
                      placeholder="e.g., SGS, DNV, Bureau Veritas"
                      className="h-11 bg-white border-[#E2E8F0]"
                      value={formData.verifierName}
                      onChange={(e) => updateFormData('verifierName', e.target.value)}
                    />
                  )}
                  {validationErrors.verificationStatus && (
                    <p className="text-sm text-red-600">{validationErrors.verificationStatus}</p>
                  )}
                </div>
              )}
              {hasBondFamily && formData.hasEmissions === 'no' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Corporate bond / business loan</h3>
                  <MethodOptionGrid
                    methods={BOND_NO_GHG_METHODS}
                    selectedId={methodForFamily(BOND_FAMILY)}
                    onSelect={(id) => applyMethods(BOND_FAMILY, id)}
                    error={validationErrors.calculationMethod}
                  />
                </div>
              )}
              {hasVehicleFamily && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Motor vehicle loan — activity data</h3>
                  <VehicleProgressiveCapabilityPicker
                    selectedId={methodFor('motor-vehicle-loan')}
                    onSelect={(id) => applyMethods(['motor-vehicle-loan'], id)}
                    error={validationErrors.vehicleMethod}
                  />
                </div>
              )}
              {hasPropertyFamily && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Property loan — activity data</h3>
                  <p className="text-xs text-[#64748B]">Not company GHG. Choose how you know building energy.</p>
                  <MethodOptionGrid
                    methods={PROPERTY_METHODS}
                    selectedId={methodForFamily(PROPERTY_FAMILY)}
                    onSelect={(id) => applyMethods(PROPERTY_FAMILY, id)}
                    error={validationErrors.propertyMethod}
                  />
                </div>
              )}
              {hasSovereignFamily && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Sovereign debt — country data</h3>
                  <p className="text-xs text-[#64748B]">Not company GHG. Choose the country data-quality option.</p>
                  <MethodOptionGrid
                    methods={SOVEREIGN_METHODS}
                    selectedId={methodFor('sovereign-debt')}
                    onSelect={(id) => applyMethods(['sovereign-debt'], id)}
                    error={validationErrors.sovereignMethod}
                  />
                </div>
              )}
            </div>
          );
        }
        if (isSovereignDirect) {
          return (
            <MethodOptionGrid
              methods={SOVEREIGN_METHODS}
              selectedId={formData.calculationMethod}
              onSelect={(id) => applyMethods(['sovereign-debt'], id)}
              error={validationErrors.calculationMethod}
            />
          );
        }
        if (isVehicleDirect) {
          return (
            <VehicleProgressiveCapabilityPicker
              selectedId={formData.calculationMethod}
              onSelect={(id) => applyMethods(['motor-vehicle-loan'], id)}
              error={validationErrors.calculationMethod}
            />
          );
        }
        if (isPropertyDirect) {
          return (
            <MethodOptionGrid
              methods={PROPERTY_METHODS}
              selectedId={formData.calculationMethod}
              onSelect={(id) => applyMethods(PROPERTY_FAMILY, id)}
              error={validationErrors.calculationMethod}
            />
          );
        }
        if (formData.hasEmissions === 'yes') {
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ChoiceTile
                  selected={formData.verificationStatus === 'verified'}
                  title="Verified by a third party"
                  description="Reported GHG has been independently verified."
                  onClick={() => updateFormData('verificationStatus', 'verified')}
                />
                <ChoiceTile
                  selected={formData.verificationStatus === 'unverified'}
                  title="Not verified"
                  description="Use unverified company GHG totals."
                  onClick={() => updateFormData('verificationStatus', 'unverified')}
                />
              </div>
              {validationErrors.verificationStatus && (
                <p className="text-sm text-red-600 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {validationErrors.verificationStatus}
                </p>
              )}

              {formData.verificationStatus === 'verified' && (
                <div className="rounded-[14px] border border-[#E8EEF0] bg-[#F8FAFC] p-4 space-y-2">
                  <Label htmlFor="verifier-name" className="text-sm font-medium text-[#334155]">
                    Verified by
                  </Label>
                  <Input
                    id="verifier-name"
                    placeholder="e.g., SGS, DNV, Bureau Veritas"
                    className={`h-11 bg-white ${validationErrors.verifierName ? 'border-red-400' : 'border-[#E2E8F0]'}`}
                    value={formData.verifierName}
                    onChange={(e) => updateFormData('verifierName', e.target.value)}
                  />
                  {validationErrors.verifierName && (
                    <p className="text-sm text-red-600 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      {validationErrors.verifierName}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        } else if (formData.hasEmissions === 'no') {
          if (mode === 'facilitated') {
            return (
              <MethodOptionGrid
                methods={FACILITATED_NO_GHG_METHODS}
                selectedId={formData.calculationMethod}
                onSelect={(id) => updateFormData('calculationMethod', id)}
                error={validationErrors.calculationMethod}
              />
            );
          }
          const hasCommercialRealEstate = formData.loanTypes.some(
            (item) => item.type === 'commercial-real-estate'
          );
          const usesBondLoanMethods = formData.loanTypes.some(
            (item) =>
              item.type === 'corporate-bond' ||
              item.type === 'business-loan' ||
              item.type === 'project-finance'
          );
          if (hasCommercialRealEstate) {
            return (
              <MethodOptionGrid
                methods={PROPERTY_METHODS.filter((m) => m.id === '2a' || m.id === '2b' || m.id === '3')}
                selectedId={formData.calculationMethod}
                onSelect={(id) => applyMethods(PROPERTY_FAMILY, id)}
                error={validationErrors.calculationMethod}
              />
            );
          }
          if (usesBondLoanMethods) {
            return (
              <MethodOptionGrid
                methods={BOND_NO_GHG_METHODS}
                selectedId={formData.calculationMethod}
                onSelect={(id) => applyMethods(BOND_FAMILY, id)}
                error={validationErrors.calculationMethod}
              />
            );
          }
          return (
            <div className="space-y-6">
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-4">
                  Since you don't have emissions calculated, please use our emission calculator to calculate them first.
                </p>
                <Button
                  type="button"
                  onClick={() => {
                    // Set calculationMethod to indicate user has chosen to use the emission calculator
                    updateFormData('calculationMethod', 'emission-calculator');
                    // Persist current state and mark to resume at calculation
                    try {
                      sessionStorage.setItem('esgWizardState', JSON.stringify({ 
                        formData: { ...formData, calculationMethod: 'emission-calculator' }, 
                        resumeAtCalculation: true, 
                        counterpartyId,
                        mode, 
                        ts: Date.now() 
                      }));
                    } catch (error) {
                      void error;
                    }
                    // Navigate to the site's main emission calculator with counterpartyId
                    const url = `/emission-calculator?from=wizard&mode=${mode}${counterpartyId ? `&counterpartyId=${counterpartyId}` : ''}`;
                    window.location.href = url;
                  }}
                  className="w-full h-12 text-base font-semibold"
                >
                  <Calculator className="w-5 h-5 mr-2" />
                  Open Emission Calculator
                </Button>
                {validationErrors.calculationMethod && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm text-red-700 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      {validationErrors.calculationMethod}
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        }
        return (
          <div className="text-center py-8">
            <p className="text-muted-foreground">Please complete the previous step first.</p>
          </div>
        );

      case 'emission-calculation':
        console.log('ESGWizard passing props to FinanceEmissionCalculator:', {
          hasEmissions: formData.hasEmissions,
          verificationStatus: formData.verificationStatus,
          corporateStructure: formData.corporateStructure,
          loanTypes: formData.loanTypes,
          counterpartyId
        });
        // Facilitated mode forces empty loanTypes — still mount the facilitated form.
        if (calculatorLoanTypes.length === 0 && mode !== 'facilitated') {
          return (
            <div className="space-y-4">
              {activeUopDraft ? (
                <p className="text-sm text-[#64748B]">Use of Proceeds results are calculated on the Review step.</p>
              ) : activeSspDraft ? (
                <p className="text-sm text-[#64748B]">Securitization results are calculated on the Review step.</p>
              ) : (
                <>
                  <UopBackendUnavailableBanner />
                  <SspBackendUnavailableBanner />
                </>
              )}
            </div>
          );
        }
        return <FinanceEmissionCalculator 
          hasEmissions={formData.hasEmissions}
          verificationStatus={formData.verificationStatus}
          corporateStructure={formData.corporateStructure}
          loanTypes={calculatorLoanTypes}
          calculationMethod={formData.calculationMethod}
          calculationMethods={formData.calculationMethods}
          counterpartyId={counterpartyId}
          preferredFacilityId={preferredFacilityId}
          preferredSnapshotId={preferredSnapshotId}
          scope1Emissions={formData.scope1Emissions}
          scope2Emissions={formData.scope2Emissions}
          scope3Emissions={formData.scope3Emissions}
          verifiedEmissions={formData.verified_emissions}
          unverifiedEmissions={formData.unverified_emissions}
          activeTab={mode}
          onTabChange={() => {}} // No tab change needed since we only show one form
          onResults={(r, formData) => {
            console.log('✅ ESGWizard - Received results and form data:', { results: r, formData });
            void (async () => {
              try {
                await saveEmissionCalculations(r, formData);
                setResults(r);
                const resultsStepIndex = steps.findIndex(s => s.id === 'results');
                if (resultsStepIndex >= 0) {
                  setCurrentStep(resultsStepIndex);
                }
              } catch (error) {
                console.error('Error saving emission calculations:', error);
                toast({
                  title: 'Save failed',
                  description:
                    error instanceof Error
                      ? error.message
                      : 'The calculation could not be saved. Questionnaire data was kept.',
                  variant: 'destructive',
                });
              }
            })();
          }}
        />;

      case 'results': {
        console.log('ESGWizard - Results array:', results);
        
        // Calculate totals for summary
        // Filter out Infinity and NaN values
        const validResults = results?.filter(r => 
          r.financedEmissions !== null && 
          r.financedEmissions !== undefined && 
          isFinite(r.financedEmissions) &&
          r.attributionFactor !== null && 
          r.attributionFactor !== undefined && 
          isFinite(r.attributionFactor)
        ) || [];
        
        const totalEmissions = validResults.reduce((sum, r) => sum + (r.financedEmissions || 0), 0);
        // Get shared EVIC value from first result (only for listed companies using EVIC)
        const sharedEVIC = validResults.length > 0 && formData.corporateStructure === 'listed' 
          ? validResults.find(r => r.denominatorLabel === 'EVIC')?.denominatorValue || 0
          : validResults.length > 0 && formData.corporateStructure === 'unlisted'
          ? validResults.find(r => r.denominatorLabel === 'Total Equity + Debt')?.denominatorValue || 0
          : 0;
        const averageAttributionFactor = validResults.length > 0 
          ? validResults.reduce((sum, r) => sum + (r.attributionFactor || 0), 0) / validResults.length 
          : 0;

        const formatWithSeparators = (value: number, maximumFractionDigits = 2): string =>
          new Intl.NumberFormat("en-US", {
            minimumFractionDigits: 0,
            maximumFractionDigits,
          }).format(Number.isFinite(value) ? value : 0);

        const formatCompact = (value: number): string =>
          new Intl.NumberFormat("en-US", {
            notation: "compact",
            maximumFractionDigits: 2,
          }).format(Number.isFinite(value) ? value : 0);

        const metricCard =
          "rounded-[16px] border border-[rgba(15,23,42,0.06)] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_22px_rgba(15,23,42,0.025)]";

        return (
          <div className="space-y-6">
            {hasUopFamily && activeUopDraft?.lastCalculation && (
              <p className="text-sm text-[#64748B]">
                Use of Proceeds preview: {activeUopDraft.lastCalculation.financed_emissions ?? "—"} tCO₂e. Recalculate on the Review step.
              </p>
            )}
            {!results || results.length === 0 ? (
              <div className="space-y-4">
                {hasUopFamily ? null : (
                  <div className="py-14 text-center">
                    <div className="w-12 h-12 bg-[#F1F5F9] rounded-xl flex items-center justify-center mx-auto mb-3">
                      <Calculator className="h-6 w-6 text-[#94A3B8]" />
                    </div>
                    <p className="text-[#0F172A] font-medium">No results yet</p>
                    <p className="text-sm text-[#64748B] mt-1">Run a calculation to see financed emissions.</p>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className={metricCard}>
                    <p className="text-[13px] font-medium text-[#64748B]">Total emissions</p>
                    <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]" title={formatWithSeparators(totalEmissions, 2)}>
                      {formatCompact(totalEmissions)} <span className="text-sm font-medium text-[#64748B]">tCO₂e</span>
                    </p>
                    <p className="text-xs text-[#94A3B8] mt-1">{formatWithSeparators(totalEmissions, 2)} tCO₂e</p>
                  </div>
                  <div className={metricCard}>
                    <p className="text-[13px] font-medium text-[#64748B]">Average attribution</p>
                    <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">
                      {formatWithSeparators(averageAttributionFactor * 100, 2)}%
                    </p>
                  </div>
                  <div className={metricCard}>
                    <p className="text-[13px] font-medium text-[#64748B]">
                      {formData.corporateStructure === 'listed' ? 'EVIC' : 'Total equity + debt'}
                    </p>
                    <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]" title={`${formatWithSeparators(sharedEVIC, 0)} PKR`}>
                      {formatCompact(sharedEVIC)} <span className="text-sm font-medium text-[#64748B]">PKR</span>
                    </p>
                  </div>
                </div>

                <FinancedScopeBreakdownPanel
                  breakdown={validResults.length === 1 ? validResults[0].scopeBreakdown : undefined}
                  totalTco2e={totalEmissions}
                />
                {validResults.length > 1 && (
                  <div className="space-y-3">
                    {validResults.map((result, index) => (
                      <div key={index}>
                        <p className="text-xs font-semibold text-[#64748B] mb-1">{result.label}</p>
                        <FinancedScopeBreakdownPanel
                          breakdown={result.scopeBreakdown}
                          totalTco2e={result.financedEmissions}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {validResults.length > 0 && (
                  <div className="rounded-[16px] border border-[rgba(15,23,42,0.06)] overflow-hidden">
                    <div className="px-5 py-3 border-b border-[#E8EEF0]">
                      <p className="text-sm font-semibold text-[#0F172A]">By loan type</p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-[#E8EEF0] bg-[#F8FAFC]">
                            <th className="text-left py-2.5 px-5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Loan type</th>
                            <th className="text-right py-2.5 px-5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Attribution</th>
                            <th className="text-right py-2.5 px-5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Emissions</th>
                            <th className="text-right py-2.5 px-5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Denominator</th>
                          </tr>
                        </thead>
                        <tbody>
                          {validResults.map((result, index) => (
                            <tr key={index} className="border-b border-[#F1F5F9] last:border-0">
                              <td className="py-3.5 px-5 font-medium text-[#0F172A]">{result.label}</td>
                              <td className="py-3.5 px-5 text-right text-[#0F6E56] font-medium">
                                {formatWithSeparators(result.attributionFactor * 100, 2)}%
                              </td>
                              <td className="py-3.5 px-5 text-right font-semibold text-[#0F172A]">
                                {formatWithSeparators(result.financedEmissions, 2)} <span className="text-xs font-normal text-[#64748B]">tCO₂e</span>
                              </td>
                              <td className="py-3.5 px-5 text-right text-sm text-[#64748B]">
                                <div className="font-medium text-[#334155]">{result.denominatorLabel}</div>
                                <div className="text-xs">{formatWithSeparators(result.denominatorValue, 0)} PKR</div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                  {steps.some((s) => s.id === 'emission-calculation') && (
                  <Button 
                    onClick={() => setCurrentStep(steps.findIndex(s => s.id === 'emission-calculation'))}
                    variant="outline" 
                    className="w-full sm:w-auto h-10 border-[#E2E8F0] text-[#334155]"
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Recalculate
                  </Button>
                  )}
                  {mode === 'finance' ? (
                    <Button 
                      onClick={() => navigate('/finance-emission', { 
                        state: { 
                          ...originalState,
                          mode: 'facilitated',
                          // Keep company questionnaire; do not wipe financed rows.
                          startFresh: false,
                          returnUrl
                        } 
                      })}
                      className="w-full sm:w-auto h-10 bg-[#0F6E56] hover:bg-[#0C5A47] text-white"
                    >
                      Next: Facilitated emission
                    </Button>
                  ) : (
                    <Button 
                      onClick={() => {
                        const target = resolvedReturnUrl;
                        if (hasPortfolioState && returnUrl) {
                          navigate(target, { state: originalState });
                        } else {
                          navigate(target);
                        }
                      }}
                      className="w-full sm:w-auto h-10 bg-[#0F6E56] hover:bg-[#0C5A47] text-white"
                    >
                      Complete & return
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const target = resolvedReturnUrl;
                      if (hasPortfolioState && returnUrl) {
                        navigate(target, { state: originalState });
                      } else {
                        navigate(target);
                      }
                    }}
                    className="w-full sm:w-auto h-10 text-[#64748B]"
                  >
                    Return
                  </Button>
                </div>
              </>
            )}
          </div>
        );
      }

      case 'uop-eligibility':
      case 'uop-structure':
      case 'uop-allocation':
      case 'uop-emissions':
      case 'uop-review':
      case 'uop-emissions-path':
      case 'uop-holdings':
      case 'uop-assets': {
        const uopKeys = Object.keys(formData.uopByInstance || {});
        if (!activeUopDraft) {
          return <p className="text-sm text-[#64748B]">Select Use of Proceeds Structures to continue.</p>;
        }
        return (
          <div className="space-y-4">
            {uopKeys.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {uopKeys.map((key, index) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => updateFormData('uopActiveKey', key)}
                    className={cn(
                      'h-9 rounded-lg border px-3 text-sm font-medium',
                      key === activeUopKey
                        ? 'border-[#0F6E56] bg-[#EAF7F1] text-[#0F6E56]'
                        : 'border-[#E2E8F0] bg-white text-[#64748B]'
                    )}
                  >
                    Structure {index + 1}
                  </button>
                ))}
              </div>
            )}
            <UopQuestionnaire
              draft={activeUopDraft}
              onChange={updateActiveUop}
              stepId={steps[currentStep].id}
              errors={validationErrors}
              counterpartyId={counterpartyId}
              siblingHoldings={uopKeys
                .map((key, index) => {
                  const other = formData.uopByInstance?.[key];
                  if (!other?.structureId) return null;
                  return {
                    key,
                    label: `Structure ${index + 1}`,
                    structureId: other.structureId,
                    structureName: other.structureName,
                    draft: other,
                  };
                })
                .filter((item): item is NonNullable<typeof item> => Boolean(item))}
              saveStatus={uopPersistence.enabled ? uopPersistence.status : undefined}
              saveError={uopPersistence.errorMessage}
              onRetrySave={uopPersistence.retry}
              onRefreshDraft={uopPersistence.refresh}
              onApplyShared={uopPersistence.applyShared}
              onLeaveUop={handleLeaveUop}
            />
          </div>
        );
      }

      case 'ssp-eligibility':
      case 'ssp-deal':
      case 'ssp-structure':
      case 'ssp-review': {
        const sspKeys = Object.keys(formData.sspByInstance || {});
        if (!activeSspDraft) {
          return <p className="text-sm text-[#64748B]">Select Securitization & Structured Products to continue.</p>;
        }
        return (
          <div className="space-y-4">
            {sspKeys.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {sspKeys.map((key, index) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => updateFormData('sspActiveKey', key)}
                    className={cn(
                      'h-9 rounded-lg border px-3 text-sm font-medium',
                      key === activeSspKey
                        ? 'border-[#0F6E56] bg-[#EAF7F1] text-[#0F6E56]'
                        : 'border-[#E2E8F0] bg-white text-[#64748B]'
                    )}
                  >
                    Investment {index + 1}
                  </button>
                ))}
              </div>
            )}
            <SspQuestionnaire
              draft={activeSspDraft}
              onChange={updateActiveSsp}
              stepId={steps[currentStep].id}
              errors={validationErrors}
              onLeaveSsp={handleLeaveSsp}
              saveStatus={sspPersistence.enabled ? sspPersistence.status : undefined}
              saveError={sspPersistence.errorMessage}
              saveConflict={sspPersistence.conflict}
              sharedWritePending={sspPersistence.sharedWritePending}
              onRetrySave={sspPersistence.retry}
              onRefreshDraft={sspPersistence.refresh}
              onApplyShared={sspPersistence.applyShared}
              onReviewMine={sspPersistence.dismissConflict}
              onReopenSharedConflict={sspPersistence.reopenSharedConflict}
              counterpartyId={counterpartyId}
            />
          </div>
        );
      }

      default:
        return null;
    }
  };

  const canProceed = () => {
    switch (steps[currentStep].id) {
      case 'corporate-structure':
        return formData.corporateStructure !== '';
      case 'loan-type':
        return formData.loanTypes.length > 0;
      case 'emission-status':
        return formData.hasEmissions !== '';
      case 'verification':
        if (isMixedFamilies) {
          const bondOk = !hasBondFamily || (
            formData.hasEmissions === 'yes'
              ? formData.verificationStatus !== ''
              : !!methodForFamily(BOND_FAMILY)
          );
          const vehicleOk = !hasVehicleFamily || !!methodFor('motor-vehicle-loan');
          const propertyOk = !hasPropertyFamily || !!methodForFamily(PROPERTY_FAMILY);
          const sovereignOk = !hasSovereignFamily || !!methodFor('sovereign-debt');
          return bondOk && vehicleOk && propertyOk && sovereignOk;
        }
        if (isDirectMethod) {
          return formData.calculationMethod !== '';
        }
        if (formData.hasEmissions === 'yes') {
          return formData.verificationStatus !== '';
        } else if (formData.hasEmissions === 'no') {
          return formData.calculationMethod !== '';
        }
        return false;
      case 'uop-eligibility':
      case 'uop-structure':
      case 'uop-allocation':
      case 'uop-emissions':
      case 'uop-review':
      case 'uop-emissions-path':
      case 'uop-holdings':
      case 'uop-assets':
        if (!activeUopDraft) return false;
        return Object.keys(validateUopStep(steps[currentStep].id, activeUopDraft)).length === 0;
      case 'ssp-eligibility':
      case 'ssp-deal':
      case 'ssp-structure':
      case 'ssp-review':
        if (!activeSspDraft) return false;
        return Object.keys(validateSspStep(activeSspDraft, steps[currentStep].id)).length === 0;
      default:
        return true;
    }
  };

  const progressPct = steps.length > 1 ? Math.round((currentStep / (steps.length - 1)) * 100) : 0;
  const isResultsStep = steps[currentStep]?.id === 'results';
  const isEmissionStep = steps[currentStep]?.id === 'emission-calculation';
  const isUopStep = String(steps[currentStep]?.id || '').startsWith('uop-');
  const uopNeedsDifferentMethod =
    steps[currentStep]?.id === 'uop-eligibility' &&
    Boolean(activeUopDraft) &&
    !uopQualifiesForMethod(resolveUopAccounting(activeUopDraft.eligibility));
  const listingLabel =
    formData.corporateStructure === 'listed'
      ? 'Listed'
      : formData.corporateStructure === 'unlisted'
        ? 'Unlisted'
        : null;

  return (
    <div className="relative min-h-screen bg-[#F8FAF8]">
      <div className="mx-auto max-w-[1200px] px-4 pb-28 pt-6 md:px-6 md:pt-8">
        <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0F172A] mb-3"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A] sm:text-[32px]">
              {mode === 'finance' ? 'Financed emissions' : 'Facilitated emissions'}
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              {mode === 'finance'
                ? 'Calculation for this counterparty'
                : 'Facilitated emissions for this counterparty'}
            </p>
          </div>
          <div className="w-full shrink-0 sm:w-[220px] sm:pt-10">
            <div className="mb-1.5 flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Step <span className="font-semibold text-[#0F172A]">{currentStep + 1}</span> of {steps.length}
              </span>
              <span className="font-medium text-[#0F6E56]">{progressPct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className="h-full rounded-full bg-[#0F6E56] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {counterpartyId && !startFresh && (
              <p className="mt-1.5 text-[11px] text-[#94A3B8] text-right">
                {autoSaveStatus === 'saving' && 'Saving…'}
                {autoSaveStatus === 'saved' && 'Saved'}
                {autoSaveStatus === 'error' && 'Save failed'}
                {autoSaveStatus === 'idle' && 'Auto-save on'}
              </p>
            )}
          </div>
        </header>

        <nav aria-label="Calculation steps" className="mb-8">
          <ol className="flex items-start justify-between gap-1">
            {steps.map((s, i) => {
              const active = i === currentStep;
              const done = i < currentStep;
              return (
                <li key={s.id} className="relative flex min-w-0 flex-1 flex-col items-center">
                  {i < steps.length - 1 ? (
                    <div
                      className={cn(
                        'absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-[15px] h-0.5',
                        done || active ? 'bg-[#0F6E56]' : 'bg-[#E2E8F0]'
                      )}
                      aria-hidden
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleStepClick(i)}
                    className="relative z-[1] flex flex-col items-center gap-2"
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold transition-colors',
                        active || done
                          ? 'bg-[#0F6E56] text-white'
                          : 'border-2 border-[#E2E8F0] bg-white text-[#94A3B8]'
                      )}
                    >
                      {done ? <CheckCircle className="h-4 w-4" /> : i + 1}
                    </span>
                    <span
                      className={cn(
                        'max-w-[7.5rem] text-center text-[11px] font-medium leading-snug sm:text-xs',
                        active ? 'text-[#0F6E56]' : 'text-[#94A3B8]'
                      )}
                    >
                      {s.shortTitle || s.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className={cn("grid grid-cols-1 gap-6 lg:items-start", !isUopStep && "lg:grid-cols-[minmax(0,1fr)_280px]")}>
          <div className="rounded-2xl border border-[#E8EEF0] bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)] sm:p-8">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-[#0F172A] tracking-[-0.02em]">
                {steps[currentStep]?.title || 'Loading...'}
              </h2>
              <p className="text-sm text-[#64748B] mt-1">
                {steps[currentStep]?.description || 'Please wait...'}
              </p>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                {renderStepContent()}
              </motion.div>
            </AnimatePresence>

            {!isResultsStep && (
              <div className="mt-8 flex flex-col gap-3 border-t border-[#E8EEF0] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={handlePrevious}
                    disabled={currentStep === 0}
                    className="h-10 border-[#E2E8F0] text-[#334155]"
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Previous
                  </Button>
                  {counterpartyId && !startFresh && (
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await saveQuestionnaireData();
                          toast({
                            title: 'Progress Saved',
                            description: 'Your progress has been saved. You can continue later.',
                            variant: 'default'
                          });
                        } catch {
                          toast({
                            title: 'Save Failed',
                            description: 'Failed to save progress. Please try again.',
                            variant: 'destructive'
                          });
                        }
                      }}
                      className="h-10 text-[#64748B]"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  )}
                </div>
                {!isEmissionStep && currentStep < steps.length - 1 && !uopNeedsDifferentMethod && (
                  <Button
                    data-testid="esg-wizard-next"
                    onClick={handleNext}
                    disabled={isUopStep ? false : !canProceed() || Object.keys(validationErrors).length > 0}
                    className="h-10 bg-[#0F6E56] hover:bg-[#0C5A47] text-white disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                )}
              </div>
            )}
          </div>

          <aside className={cn("lg:sticky lg:top-6 rounded-2xl border border-[#E8EEF0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]", isUopStep && "hidden")}>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">This calculation</p>
            <dl className="mt-4 space-y-3">
              {formData.loanTypes.length > 0 && (
                <div>
                  <dt className="text-xs text-[#64748B]">Loan type</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A]">
                    {formData.loanTypes.map((lt) => `${loanTypeLabel(lt.type)}${lt.quantity > 1 ? ` × ${lt.quantity}` : ''}`).join(', ')}
                  </dd>
                </div>
              )}
              {needsListing && listingLabel && (
                <div>
                  <dt className="text-xs text-[#64748B]">Structure</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A]">{listingLabel}</dd>
                </div>
              )}
              {formData.hasEmissions && (
                <div>
                  <dt className="text-xs text-[#64748B]">
                    {hasBondFamily && isMixedFamilies ? 'Bond company GHG' : 'Company GHG'}
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A]">
                    {formData.hasEmissions === 'yes' ? 'Available' : 'Estimate from activity'}
                  </dd>
                </div>
              )}
              {Object.keys(formData.calculationMethods || {}).length > 0 ? (
                <div>
                  <dt className="text-xs text-[#64748B]">Method</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A] space-y-0.5">
                    {formData.loanTypes.map((lt) => {
                      const method = formData.calculationMethods?.[lt.type] || formData.calculationMethod;
                      if (!method) return null;
                      const label = methodDisplayLabel(method, lt.type);
                      return (
                        <div key={lt.type}>
                          {loanTypeLabel(lt.type)} · {label}
                        </div>
                      );
                    })}
                  </dd>
                </div>
              ) : formData.calculationMethod ? (
                <div>
                  <dt className="text-xs text-[#64748B]">Method</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A]">
                    {methodDisplayLabel(
                      formData.calculationMethod,
                      formData.loanTypes[0]?.type ||
                        (hasVehicleFamily || isVehicleDirect ? 'motor-vehicle-loan' : undefined)
                    )}
                  </dd>
                </div>
              ) : null}
              {formData.verificationStatus && (
                <div>
                  <dt className="text-xs text-[#64748B]">Verification</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A] capitalize">{formData.verificationStatus}</dd>
                </div>
              )}
            </dl>
            {formData.loanTypes.length === 0 && !formData.calculationMethod && (
              <p className="mt-4 text-sm text-[#94A3B8]">Selections will appear here as you go.</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};