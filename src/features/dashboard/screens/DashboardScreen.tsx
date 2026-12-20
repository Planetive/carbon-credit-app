import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link, useNavigate, useLocation, useOutletContext } from "react-router-dom";
import { 
  Plus, 
  FolderOpen, 
  BarChart3, 
  Settings, 
  LogOut, 
  User, 
  Globe, 
  TrendingUp, 
  FileText, 
  Factory,
  Grid3X3,
  Info,
  Shield,
  Sparkles,
  ArrowRight,
  Activity,
  Zap,
  Building2,
  Edit,
  Trash2,
  MoreVertical,
  Calendar,
  Leaf,
  Download,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { listProjectInputs } from "@/integrations/supabase/projectInputsClient";
import { USE_JWT_AUTH } from "@/api/config";
import { getExposureReconciliation, reconciledReportingAmount, type ExposureReconciliation } from "@/api/exposureReconciliation";
import { CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE } from "@/features/climate-risk/legacyExposureSource";
import { recordedNumber, toClimateRiskEntry } from "@/features/climate-risk/portfolioExposure";
import { getMyProfile, patchMyProfile } from "@/api/profile";
import { patchOrganization } from "@/api/organizations";
import {
  getEsgScoreByAssessment,
  getLatestEsgAssessment,
  isEsgApiEnabled,
  type EsgAssessment,
  type EsgScore,
} from "@/api/esg";
import { ApiError } from "@/api/client";
import { ESG_READINESS_ASSESSMENT_TYPE } from "@/features/esg-readiness/constants";
import { loadEpaIpccResults } from "@/lib/epaIpccResults";
import { listFacilities, type FacilityRow } from "@/features/workspace/api";
import { ReportingFacilityControl } from "@/features/emission-calculator/results/ReportingFacilityControl";
import { readSelectedFacilityId } from "@/utils/browserTenant";
import {
  readSelectedReportingYear,
  writeSelectedReportingYear,
} from "@/features/emission-calculator/results/reportingYear";
import { useReportingYearSync } from "@/components/enterprise/ReportingPeriodControl";
import {
  dashboardStationaryContext,
  failedDashboardSummary,
  missingOrganizationSummary,
  summarizeDashboardEmissions,
  type DashboardEmissionsSummary,
} from "@/features/dashboard/dashboardEmissions";
import { motion, AnimatePresence } from "framer-motion";
import { PortfolioClient, Counterparty, Exposure } from "@/integrations/supabase/portfolioClient";
import DashboardSidebar from "@/components/DashboardSidebar";
import { exportPortfolioPdfReport, formatDataQualityScoresFromStoredResults } from "@/utils/portfolioPdfExport";
import {
  officialReportedTotal,
  summarizeFinancedPortfolio,
} from "@/utils/financedEmissionsReporting";
import CompanyOverviewScreen from "@/features/dashboard/CompanyOverviewScreen";
import BankingDashboard from "@/features/dashboard/banking/BankingDashboard";

function readinessPillarPercent(results: unknown, pillarId: string): number | null {
  const summary = (results as { pillarSummary?: Array<{ pillarId?: string; pillarPercent?: unknown }> } | null)?.pillarSummary;
  const found = summary?.find((pillar) => pillar.pillarId === pillarId);
  if (!found || found.pillarPercent == null || found.pillarPercent === "") return null;
  const value = Number(found.pillarPercent);
  return Number.isFinite(value) ? value : null;
}
// Onboarding wizard gate removed; users go straight to dashboard

const Dashboard2 = () => {
  const { signOut, user } = useAuth();
  const { currentOrganization, loading: organizationLoading } = useOrganization();
  const { toast } = useToast();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileForm, setProfileForm] = useState({ organizationName: "", displayName: "", phone: "" });
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [displayName, setDisplayName] = useState<string>("");
  const [organizationName, setOrganizationName] = useState<string>("");
  const [userType, setUserType] = useState<string>("corporate");
  const [userTypeResolved, setUserTypeResolved] = useState(false);
  const [esgAssessment, setEsgAssessment] = useState<any>(null);
  const [esgScores, setEsgScores] = useState<any>(null);
  const [emissionData, setEmissionData] = useState<any>(null);
  const [emissionsLoading, setEmissionsLoading] = useState<boolean>(true);
  const [emissionsRetry, setEmissionsRetry] = useState(0);
  const [reportingYear, setReportingYear] = useState(readSelectedReportingYear);
  useReportingYearSync(setReportingYear);
  const [facilities, setFacilities] = useState<FacilityRow[]>([]);
  const [facilityId, setFacilityId] = useState<string | null>(readSelectedFacilityId());

  useEffect(() => {
    setFacilityId(readSelectedFacilityId());
    if (!currentOrganization?.id) {
      setFacilities([]);
      return;
    }
    let cancelled = false;
    listFacilities()
      .then((rows) => {
        if (!cancelled) setFacilities(rows.filter((site) => site.status === "active"));
      })
      .catch(() => {
        if (!cancelled) setFacilities([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id]);
  const [emissionsSummary, setEmissionsSummary] = useState<DashboardEmissionsSummary | null>(null);
  const [financeEmissionData, setFinanceEmissionData] = useState<any>(null);
  const [facilitatedEmissionData, setFacilitatedEmissionData] = useState<any>(null);
  const [riskAssessmentData, setRiskAssessmentData] = useState<any>(null);
  const [portfolioCompanies, setPortfolioCompanies] = useState<any[]>([]);
  const [portfolioReconciliation, setPortfolioReconciliation] = useState<ExposureReconciliation | null>(null);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [isGeneratingPortfolioPdf, setIsGeneratingPortfolioPdf] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  // Get activeSection from MainLayout via outlet context
  const outletContext = useOutletContext<{ activeSection?: string; setActiveSection?: (section: string) => void }>();
  const activeSection = outletContext?.activeSection || 'overview';
  const setActiveSection = outletContext?.setActiveSection || (() => {});

  // Sync activeSection from navigation state (e.g. sidebar / account menu)
  useEffect(() => {
    const sectionFromState = (location.state as { activeSection?: string } | null)?.activeSection;
    if (sectionFromState && setActiveSection) {
      setActiveSection(sectionFromState);
    }
  }, [location.state, setActiveSection]);

  useEffect(() => {
    const checkProfile = async () => {
      if (!user) {
        setProfileLoading(false);
        return;
      }

      // Clear immediately so a previous session's name never flashes
      setProfileLoading(true);
      setDisplayName("");
      setOrganizationName("");
      setProfileForm({ organizationName: "", displayName: "", phone: "" });

      try {
        if (USE_JWT_AUTH) {
          const data = await getMyProfile();
          const displayNameIsDefault =
            !data.display_name || data.display_name === user.email?.split("@")[0];
          const phoneIsMissing = !data.phone || data.phone.trim() === "";
          const organizationNameIsMissing =
            !data.organization_name ||
            data.organization_name.trim() === "" ||
            data.organization_name === "My Organization";

          setProfileMissing(
            displayNameIsDefault || phoneIsMissing || organizationNameIsMissing
          );

          if (data.organization_name && !organizationNameIsMissing) {
            setProfileForm((prev) => ({
              ...prev,
              organizationName: data.organization_name || "",
            }));
            setOrganizationName(data.organization_name || "");
          } else {
            setOrganizationName("");
          }
          if (data.display_name && !displayNameIsDefault) {
            setProfileForm((prev) => ({
              ...prev,
              displayName: data.display_name,
            }));
            setDisplayName(data.display_name);
          } else {
            setDisplayName("");
          }
          if (data.phone && !phoneIsMissing) {
            setProfileForm((prev) => ({ ...prev, phone: data.phone || "" }));
          }
          setUserType(data.user_type || "corporate");
          setUserTypeResolved(true);
        } else {
          const { data, error } = await (supabase as any)
            .from("profiles")
            .select("id, user_type, organization_name, display_name, phone")
            .eq("user_id", user.id)
            .single();
          if (!data || error) {
            setProfileMissing(true);
            setDisplayName("");
          } else {
            // Check if organization_name, display_name, or phone are missing or just default values
            // If display_name is just the email prefix (from default), phone is null, or organization_name is missing, show the form
            const displayNameIsDefault = !data.display_name || data.display_name === user.email?.split('@')[0];
            const phoneIsMissing = !data.phone || data.phone.trim() === '';
            const organizationNameIsMissing = !data.organization_name || data.organization_name.trim() === '' || data.organization_name === 'My Organization';
            
            // Show questionnaire if any required field is missing
            setProfileMissing(displayNameIsDefault || phoneIsMissing || organizationNameIsMissing);
            
            // Pre-fill the form with existing data if available
            if (data.organization_name && !organizationNameIsMissing) {
              setProfileForm(prev => ({ ...prev, organizationName: data.organization_name }));
              setOrganizationName(data.organization_name);
            } else {
              setOrganizationName("");
            }
            if (data.display_name && !displayNameIsDefault) {
              setProfileForm(prev => ({ ...prev, displayName: data.display_name }));
              setDisplayName(data.display_name);
            } else {
              setDisplayName("");
            }
            if (data.phone && !phoneIsMissing) {
              setProfileForm(prev => ({ ...prev, phone: data.phone }));
            }
          }
          if (data && data.user_type) {
            setUserType(data.user_type);
          } else {
            setUserType("corporate"); // Default to corporate for safety
          }
          setUserTypeResolved(true);
        }
      } finally {
        setProfileLoading(false);
      }

      // Onboarding completion check removed
    };
    checkProfile();
  }, [user]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.organizationName || !profileForm.displayName || !profileForm.phone) {
      toast({ title: "Missing fields", description: "Organization name, your name, and phone number are required.", variant: "destructive" });
      return;
    }
    setProfileSubmitting(true);

    if (USE_JWT_AUTH) {
      try {
        const updated = await patchMyProfile({
          organization_name: profileForm.organizationName,
          display_name: profileForm.displayName,
          phone: profileForm.phone || null,
          user_type: userType,
        });
        if (updated.current_organization_id) {
          try {
            await patchOrganization(updated.current_organization_id, {
              name: profileForm.organizationName,
            });
          } catch {
            // Org rename is best-effort
          }
        }
        setProfileMissing(false);
        setDisplayName(profileForm.displayName);
        setOrganizationName(profileForm.organizationName);
        toast({ title: "Profile saved!", description: "Your profile has been saved." });
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Profile update failed";
        toast({ title: "Profile error", description: message, variant: "destructive" });
      } finally {
        setProfileSubmitting(false);
      }
      return;
    }
    
    // Use upsert to handle both insert and update
    const { error } = await (supabase as any)
      .from("profiles")
      .upsert({
        user_id: user.id,
        organization_name: profileForm.organizationName,
        display_name: profileForm.displayName,
        phone: profileForm.phone || null,
        user_type: userType, // Preserve user type
      }, {
        onConflict: 'user_id'
      });
    
    // Also update the organization name if it exists
    if (!error) {
      const { data: profileData } = await (supabase as any)
        .from("profiles")
        .select("current_organization_id")
        .eq("user_id", user.id)
        .single();
      
      if (profileData?.current_organization_id) {
        await (supabase as any)
          .from("organizations")
          .update({ name: profileForm.organizationName })
          .eq("id", profileData.current_organization_id);
      }
    }
    
    setProfileSubmitting(false);
    if (error) {
      toast({ title: "Profile error", description: error.message, variant: "destructive" });
    } else {
      setProfileMissing(false);
      setDisplayName(profileForm.displayName);
      toast({ title: "Profile saved!", description: "Your profile has been saved." });
    }
  };

  useEffect(() => {
    if (!user || profileMissing) return;
    const fetchData = async () => {
      setLoading(true);
      setError(null);

      const projectsPromise = (async () => {
        try {
          const projectsData = await listProjectInputs(user.id);
          setProjects(projectsData || []);
        } catch {
          setError("Failed to load projects");
          setProjects([]);
        }
      })();

      const esgPromise = (async () => {
        try {
          let esgData: EsgAssessment | null = null;
          let scoresData: EsgScore | null = null;

          if (isEsgApiEnabled()) {
            esgData = await getLatestEsgAssessment(ESG_READINESS_ASSESSMENT_TYPE);
            if (esgData?.id) {
              try {
                scoresData = await getEsgScoreByAssessment(esgData.id);
              } catch (scoreErr) {
                console.warn("Dashboard ESG score fetch failed:", scoreErr);
                scoresData = null;
              }
            }
          } else {
            const { data, error: esgError } = await (supabase as any)
              .from("esg_assessments")
              .select("id, status, total_completion, submitted_at, updated_at, assessment_type")
              .eq("user_id", user.id)
              .eq("assessment_type", ESG_READINESS_ASSESSMENT_TYPE)
              .order("updated_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            if (!esgError && data) {
              esgData = data as EsgAssessment;
              const { data: scoresRow, error: scoresError } = await supabase
                .from("esg_scores")
                .select(
                  "readiness_overall_score, readiness_maturity_band, readiness_results, scored_at"
                )
                .eq("assessment_id", esgData.id)
                .maybeSingle();
              if (!scoresError && scoresRow) {
                scoresData = scoresRow as EsgScore;
              }
            }
          }

          if (esgData) {
            setEsgAssessment(esgData);
            if (scoresData) {
              let results = scoresData.readiness_results;
              if (typeof results === "string") {
                try {
                  results = JSON.parse(results);
                } catch {
                  results = null;
                }
              }
              setEsgScores({ ...scoresData, readiness_results: results });
            } else {
              setEsgScores(null);
            }
          } else {
            setEsgAssessment(null);
            setEsgScores(null);
          }
        } catch (esgLoadError) {
          console.error("Dashboard ESG overview load failed:", esgLoadError);
          setEsgAssessment(null);
          setEsgScores(null);
        }
      })();

      const emissionCalculatorPromise = USE_JWT_AUTH
        ? Promise.resolve()
        : (async () => {
            const { data: emissionRow, error: emissionError } = await (supabase as any)
              .from("emission_calculator")
              .select("*")
              .eq("user_id", user.id)
              .single();
            if (!emissionError && emissionRow) {
              setEmissionData(emissionRow);
            }
          })();

      await Promise.all([
        projectsPromise,
        esgPromise,
        emissionCalculatorPromise,
      ]);

      if (userType === 'financial_institution') {
        try {
          const reportingRows = await PortfolioClient.listFinancedReportingRows();
          const summary = summarizeFinancedPortfolio(reportingRows, { reportingYear: String(reportingYear) });
          const financeTotal = officialReportedTotal(summary, "finance");
          const facilitatedTotal = officialReportedTotal(summary, "facilitated");
          setFinanceEmissionData(
            financeTotal == null
              ? null
              : {
                  financed_emissions: financeTotal,
                  total_companies: summary.financeCounterparties,
                }
          );
          setFacilitatedEmissionData(
            facilitatedTotal == null
              ? null
              : {
                  financed_emissions: facilitatedTotal,
                  total_companies: summary.facilitatedCounterparties,
                }
          );
        } catch (error) {
          console.error('Error fetching financed emissions totals:', error);
          setFinanceEmissionData(null);
          setFacilitatedEmissionData(null);
        }

        // TODO: Fetch Risk Assessment data (placeholder for now)
        setRiskAssessmentData(null);
      } else {
        // Corporate users don't need these
        setFinanceEmissionData(null);
        setFacilitatedEmissionData(null);
        setRiskAssessmentData(null);
      }
      
      setLoading(false);
    };
    fetchData();
    }, [user, profileMissing, userType, reportingYear]);

  useEffect(() => {
    if (!user || profileMissing || organizationLoading) return;
    let cancelled = false;
    const loadEmissions = async () => {
      setEmissionsLoading(true);
      const organizationId = currentOrganization?.id;
      if (!organizationId) {
        if (!cancelled) {
          setEmissionsSummary(missingOrganizationSummary());
          setEmissionsLoading(false);
        }
        return;
      }
      try {
        const names = Object.fromEntries(facilities.map((site) => [site.id, site.name]));
        const epaResults = await loadEpaIpccResults(
          user.id,
          dashboardStationaryContext(organizationId, reportingYear, facilityId, names)
        );
        if (cancelled) return;
        setEmissionsSummary(summarizeDashboardEmissions(epaResults));
      } catch (loadError) {
        console.error("Error loading emission totals:", loadError);
        if (!cancelled) {
          setEmissionsSummary(
            failedDashboardSummary(
              loadError instanceof Error && loadError.message
                ? loadError.message
                : undefined
            )
          );
        }
      } finally {
        if (!cancelled) setEmissionsLoading(false);
      }
    };
    void loadEmissions();
    return () => {
      cancelled = true;
    };
  }, [user, profileMissing, organizationLoading, currentOrganization?.id, emissionsRetry, reportingYear, facilityId, facilities]);

  // Fetch portfolio companies when portfolio section is active (financial institution)
  useEffect(() => {
    setPortfolioCompanies([]);
    if (activeSection === 'portfolio' && userType === 'financial_institution' && user && !profileMissing && currentOrganization?.id) {
      const loadPortfolioCompanies = async () => {
        try {
          setPortfolioLoading(true);
          const counterparties = await PortfolioClient.getCounterparties();
          const exposures = await PortfolioClient.getExposures();
          const reconciliation = USE_JWT_AUTH
            ? await getExposureReconciliation(reportingYear, "PKR").catch(() => null)
            : null;
          setPortfolioReconciliation(reconciliation);

          // Climate-risk navigation keeps the stored exposure amount.
          // Portfolio display and the PDF use the reconciled reporting amount when available.
          const companies = counterparties.map(counterparty => {
            const exposure = exposures.find(e => e.counterparty_id === counterparty.id);
            const amount = recordedNumber(exposure?.amount_pkr);
            return {
              id: counterparty.id,
              name: counterparty.name,
              sector: counterparty.sector || 'N/A',
              geography: counterparty.geography || 'N/A',
              counterpartyType: counterparty.counterparty_type || 'SME',
              amount,
              reportingAmount: amount == null ? null : reconciledReportingAmount(reconciliation, counterparty.id, amount),
              exposureId: exposure?.exposure_id || null,
              probabilityOfDefault: recordedNumber(exposure?.probability_of_default),
              lossGivenDefault: recordedNumber(exposure?.loss_given_default),
              tenor: recordedNumber(exposure?.tenor_months)
            };
          });
          
          setPortfolioCompanies(companies);
        } catch (error) {
          console.error('Error loading portfolio companies:', error);
          setPortfolioCompanies([]);
        } finally {
          setPortfolioLoading(false);
        }
      };
      
      loadPortfolioCompanies();
    }
  }, [activeSection, userType, user, profileMissing, currentOrganization?.id]);

  // Fetch projects when My Projects section is active
  useEffect(() => {
    if (activeSection === 'projects' && user && !profileMissing) {
      const loadProjects = async () => {
        try {
          setLoading(true);
          const projectsData = await listProjectInputs(user.id);
          setProjects(projectsData || []);
        } catch (error) {
          console.error('Error loading projects:', error);
          setProjects([]);
        } finally {
          setLoading(false);
        }
      };
      
      loadProjects();
    }
  }, [activeSection, user, profileMissing]);

  // Delete company function
  const handleDeleteCompany = async (companyId: string) => {
    try {
      setDeletingCompanyId(companyId);
      
      // Get the exposure for this counterparty
      const exposures = await PortfolioClient.getExposures();
      const exposure = exposures.find(e => e.counterparty_id === companyId);
      
      if (exposure && !USE_JWT_AUTH) {
        const { error: exposureError } = await supabase
          .from('exposures')
          .delete()
          .eq('id', exposure.id)
          .eq('user_id', user?.id);
        
        if (exposureError) throw exposureError;
      }
      
      await PortfolioClient.deleteCounterparty(companyId);
      
      // Refresh the list
      const counterparties = await PortfolioClient.getCounterparties();
      const updatedExposures = await PortfolioClient.getExposures();
      
      const companies = counterparties.map(counterparty => {
        const exp = updatedExposures.find(e => e.counterparty_id === counterparty.id);
        return {
          id: counterparty.id,
          name: counterparty.name,
          sector: counterparty.sector || 'N/A',
          geography: counterparty.geography || 'N/A',
          counterpartyType: counterparty.counterparty_type || 'SME',
          amount: exp?.amount_pkr || 0,
          exposureId: exp?.exposure_id || null
        };
      });
      
      setPortfolioCompanies(companies);
      setShowDeleteConfirm(null);
      toast({
        title: "Counterparty deleted",
        description: "The counterparty has been removed from the portfolio.",
      });
    } catch (error: any) {
      console.error('Error deleting company:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete counterparty.",
        variant: "destructive",
      });
    } finally {
      setDeletingCompanyId(null);
    }
  };

  // Edit company - navigate to bank portfolio with company data
  const handleEditCompany = (company: any) => {
    navigate('/bank-portfolio', { 
      state: { 
        editCompany: company,
        exposureId: company.exposureId 
      } 
    });
  };

  const handleDownloadPortfolioReport = async () => {
    if (isGeneratingPortfolioPdf) return;
    try {
      setIsGeneratingPortfolioPdf(true);

      const dataQualityScoresByCounterparty = new Map<string, { finance: string; facilitated: string }>();
      let financeEmissions: number | null = null;
      let facilitatedEmissions: number | null = null;
      if (user?.id) {
        const reportingRows = await PortfolioClient.listFinancedReportingRows();
        const summary = summarizeFinancedPortfolio(reportingRows, { reportingYear: String(reportingYear) });
        financeEmissions = officialReportedTotal(summary, "finance");
        facilitatedEmissions = officialReportedTotal(summary, "facilitated");
        for (const group of summary.groups) {
          const cid = group.counterpartyId;
          if (!cid || group.reason === "empty") continue;
          const displayRow = group.selectedRows[0];
          const formatted = formatDataQualityScoresFromStoredResults(
            group.reason === "aggregate"
              ? displayRow?.results
              : {
                  allResults: group.selectedRows.map((row) => ({
                    dataQualityScore: row.dataQualityScore ?? null,
                  })),
                },
            displayRow?.dataQualityScore
          );
          const prev = dataQualityScoresByCounterparty.get(cid) || { finance: "—", facilitated: "—" };
          if (group.calcKind === "finance") {
            dataQualityScoresByCounterparty.set(cid, { ...prev, finance: formatted });
          } else if (group.calcKind === "facilitated") {
            dataQualityScoresByCounterparty.set(cid, { ...prev, facilitated: formatted });
          }
        }
      }

      await exportPortfolioPdfReport({
        organizationName: organizationName || "Organization",
        displayName: displayName || user?.email?.split("@")[0] || "User",
        generatedAt: new Date().toISOString(),
        financeEmissions,
        facilitatedEmissions,
        reportingYear,
        reconciliationNote:
          portfolioReconciliation?.status === "unreconciled"
            ? "Registered financing and unmatched legacy exposure are not combined. This report keeps the stored legacy exposure amounts until each relationship is confirmed."
            : portfolioReconciliation?.consolidated_available
              ? "Exposure amounts use the reconciled portfolio position for this reporting year."
              : undefined,
        companies: portfolioCompanies.map((company) => {
          const dqs = dataQualityScoresByCounterparty.get(company.id);
          return {
            name: company.name || "N/A",
            counterpartyType: company.counterpartyType || "N/A",
            sector: company.sector || "N/A",
            geography: company.geography || "N/A",
            amount: Number(company.reportingAmount ?? company.amount ?? 0),
            probabilityOfDefault: Number(company.probabilityOfDefault || 0),
            lossGivenDefault: Number(company.lossGivenDefault || 0),
            tenor: Number(company.tenor || 0),
            financeDataQualityScores: dqs?.finance ?? "—",
            facilitatedDataQualityScores: dqs?.facilitated ?? "—",
          };
        }),
      });
      toast({
        title: "Report ready",
        description: "Portfolio PDF report has been downloaded.",
      });
    } catch (error: any) {
      console.error("Error generating portfolio report:", error);
      toast({
        title: "Export failed",
        description: error?.message || "Could not generate portfolio PDF report.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingPortfolioPdf(false);
    }
  };


  if (profileMissing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-[#EAF7F1]/30 to-[#EDF8F3]/50 p-4 relative overflow-hidden">
        {/* Animated Background Elements */}
        <motion.div
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.1, 0.2, 0.1],
            x: [0, 100, 0],
            y: [0, -50, 0]
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-20 left-20 w-72 h-72 bg-teal-400/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ 
            scale: [1, 1.3, 1],
            opacity: [0.1, 0.2, 0.1],
            x: [0, -80, 0],
            y: [0, 60, 0]
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-20 right-20 w-96 h-96 bg-cyan-400/20 rounded-full blur-3xl"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="relative z-10"
        >
          <Card className="w-full max-w-md shadow-2xl border-0 bg-white/80 backdrop-blur-xl">
            <CardHeader className="text-center pb-6">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring", bounce: 0.5 }}
                className="mx-auto w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-[0_10px_24px_-8px_rgba(29,158,117,0.35)]"
              >
                <User className="h-8 w-8 sm:h-10 sm:w-10 text-white" />
              </motion.div>
              <CardTitle className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#1C7A53] to-[#1D9E75] bg-clip-text text-transparent mb-2">
                Complete Your Profile
              </CardTitle>
              <CardDescription className="text-base text-gray-600">
                To continue, please provide your organization name, your name, and phone number.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProfileSubmit} className="space-y-5">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <label className="block font-semibold text-gray-700 mb-2 text-sm">Organization Name <span className="text-red-500">*</span></label>
                  <input
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-[#1D9E75]/30 focus:border-[#1D9E75] transition-all text-base bg-white/50 backdrop-blur-sm"
                    name="organizationName"
                    type="text"
                    value={profileForm.organizationName}
                    onChange={e => setProfileForm(f => ({ ...f, organizationName: e.target.value }))}
                    required
                    placeholder="Enter your organization name"
                  />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <label className="block font-semibold text-gray-700 mb-2 text-sm">Your Name <span className="text-red-500">*</span></label>
                  <input
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-[#1D9E75]/30 focus:border-[#1D9E75] transition-all text-base bg-white/50 backdrop-blur-sm"
                    name="displayName"
                    type="text"
                    value={profileForm.displayName}
                    onChange={e => setProfileForm(f => ({ ...f, displayName: e.target.value }))}
                    required
                    placeholder="Enter your full name"
                  />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <label className="block font-semibold text-gray-700 mb-2 text-sm">Phone Number <span className="text-red-500">*</span></label>
                  <input
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-[#1D9E75]/30 focus:border-[#1D9E75] transition-all text-base bg-white/50 backdrop-blur-sm"
                    name="phone"
                    type="tel"
                    value={profileForm.phone}
                    onChange={e => setProfileForm(f => ({ ...f, phone: e.target.value }))}
                    required
                    placeholder="03XX-XXXXXXX"
                  />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button 
                    type="submit" 
                    className="w-full py-3 text-lg font-semibold bg-gradient-to-r from-[#1C7A53] to-[#1D9E75] hover:from-[#0F6E56] hover:to-[#1C7A53] text-white shadow-lg shadow-[0_10px_24px_-8px_rgba(29,158,117,0.35)]" 
                    disabled={profileSubmitting}
                  >
                    {profileSubmitting ? "Saving..." : "Complete Profile"}
                  </Button>
                </motion.div>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // Onboarding gate removed; continue to dashboard

  // Section title mapping
  const sectionTitles: Record<string, string> = {
    'overview': 'Executive Dashboard',
    'portfolio': 'Portfolio Carbon Accounting',
    'projects': 'Project & Asset Register',
    'reports': 'Reporting & Disclosures',
    'esg': 'ESG Assessment',
    'emissions': 'Emission Calculator',
    'supply-chain-intel': 'Supply Chain intelligence',
  };

  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
            {activeSection === 'overview' ? (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
              >
                {userTypeResolved && userType === "financial_institution" ? (
                  <BankingDashboard
                    reportingYear={reportingYear}
                    emissionsSummary={emissionsSummary}
                    emissionsLoading={emissionsLoading}
                    onRetryEmissions={() => setEmissionsRetry((count) => count + 1)}
                    reportingSite={
                      <ReportingFacilityControl
                        facilities={facilities}
                        facilityId={facilityId}
                        onChange={setFacilityId}
                      />
                    }
                    esgScorePercent={
                      esgScores?.readiness_overall_score != null
                        ? Math.round(Number(esgScores.readiness_overall_score))
                        : null
                    }
                    esgMaturityLabel={esgScores?.readiness_maturity_band || (esgAssessment ? "In progress" : "Not scored")}
                    assessmentProgressPercent={
                      esgAssessment && typeof esgAssessment.total_completion === "number"
                        ? Math.round(esgAssessment.total_completion)
                        : null
                    }
                    environmentPercent={readinessPillarPercent(esgScores?.readiness_results, "climate_metrics")}
                    governancePercent={readinessPillarPercent(esgScores?.readiness_results, "governance")}
                  />
                ) : !userTypeResolved ? (
                  <p className="text-sm text-rc-muted">Loading the organisation view…</p>
                ) : (
                <CompanyOverviewScreen
                  displayName={displayName || profileForm.displayName || undefined}
                  organizationName={organizationName || profileForm.organizationName || undefined}
                  profileLoading={profileLoading}
                  projectsCount={projects.length}
                  esgScorePercent={
                    esgScores?.readiness_overall_score != null
                      ? Math.round(Number(esgScores.readiness_overall_score))
                      : null
                  }
                  esgMaturityLabel={esgScores?.readiness_maturity_band || (esgAssessment ? "In progress" : "Not scored")}
                  assessmentStatusLabel={
                    esgAssessment?.status === "submitted"
                      ? "Complete"
                      : esgAssessment
                        ? "Draft"
                        : "Not started"
                  }
                  assessmentProgressPercent={
                    typeof esgAssessment?.total_completion === "number"
                      ? Math.round(esgAssessment.total_completion)
                      : 0
                  }
                  impactEnvironmentPercent={
                    Number(
                      (esgScores?.readiness_results as any)?.pillarSummary?.find(
                        (p: any) => p.pillarId === "climate_metrics"
                      )?.pillarPercent
                    ) || 0
                  }
                  impactSocialPercent={
                    Number(
                      (esgScores?.readiness_results as any)?.pillarSummary?.find(
                        (p: any) => p.pillarId === "strategy"
                      )?.pillarPercent
                    ) || 0
                  }
                  impactGovernancePercent={
                    Number(
                      (esgScores?.readiness_results as any)?.pillarSummary?.find(
                        (p: any) => p.pillarId === "governance"
                      )?.pillarPercent
                    ) || 0
                  }
                  emissionsSummary={emissionsSummary}
                  emissionsLoading={emissionsLoading}
                  reportingYear={reportingYear}
                  reportingSite={
                    <ReportingFacilityControl
                      facilities={facilities}
                      facilityId={facilityId}
                      onChange={setFacilityId}
                    />
                  }
                  onReportingYearChange={(year) => {
                    writeSelectedReportingYear(year);
                    setReportingYear(year);
                  }}
                  onRetryEmissions={() => setEmissionsRetry((count) => count + 1)}
                />
                )}
              </motion.div>
          ) : activeSection === 'portfolio' ? (
            <motion.div
              key="portfolio"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
              className="max-w-7xl mx-auto"
            >
              {/* Portfolio Header */}
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mb-8"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-3xl font-bold text-gray-900 mb-2">Portfolio Carbon Accounting</h2>
                    <p className="text-gray-600">Manage counterparty exposures and associated carbon emissions assessments.</p>
                    <p className="text-sm text-gray-600 mt-2 max-w-3xl">{CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                      <Button
                        onClick={handleDownloadPortfolioReport}
                        disabled={portfolioLoading || isGeneratingPortfolioPdf}
                        className="bg-white text-[#0F6E56] border border-[#BFE3D3] hover:bg-[#EAF7F1] hover:border-[#9ECFB8] shadow-md disabled:opacity-60"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        {isGeneratingPortfolioPdf ? "Generating PDF..." : "Portfolio Emissions Report"}
                      </Button>
                    </motion.div>
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                      <Button
                        onClick={() =>
                          navigate('/scenario-building', {
                            state: {
                              bankPortfolioData: portfolioCompanies
                                .map((company) => toClimateRiskEntry({
                                  id: company.exposureId || company.id,
                                  company: company.name,
                                  amount: company.amount,
                                  counterpartyType: company.counterpartyType,
                                  counterpartyId: company.id,
                                  sector: company.sector,
                                  geography: company.geography,
                                  probabilityOfDefault: company.probabilityOfDefault,
                                  lossGivenDefault: company.lossGivenDefault,
                                  tenor: company.tenor,
                                }))
                                .filter(Boolean),
                              referrer: '/dashboard',
                            },
                          })
                        }
                        className="bg-white text-[#0F6E56] border border-[#BFE3D3] hover:bg-[#EAF7F1] hover:border-[#9ECFB8] shadow-md"
                      >
                        <BarChart3 className="h-4 w-4 mr-2" />
                        Climate Risk Analysis
                      </Button>
                    </motion.div>
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                      <Button
                        onClick={() => navigate('/bank-portfolio')}
                        className="bg-gradient-to-r from-[#1C7A53] to-[#1D9E75] hover:from-[#0F6E56] hover:to-[#1C7A53] text-white shadow-lg shadow-[0_10px_24px_-8px_rgba(29,158,117,0.35)]"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Counterparty
                      </Button>
                    </motion.div>
                  </div>
                </div>
              </motion.div>

              {/* Portfolio Companies Grid */}
              {portfolioLoading ? (
                <div className="text-center py-12">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#1D9E75]"></div>
                  <p className="mt-4 text-gray-600">Loading counterparties...</p>
                </div>
              ) : portfolioCompanies.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-16"
                >
                  <div className="w-20 h-20 bg-[#EAF7F1] rounded-3xl flex items-center justify-center mx-auto mb-6 border border-[#BFE3D3]/60">
                    <FileText className="h-10 w-10 text-[#1A5C4A]" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No counterparties yet</h3>
                  <p className="text-gray-600 mb-6">Start the counterparty portfolio by adding a financing counterparty.</p>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      onClick={() => navigate('/bank-portfolio')}
                      className="bg-gradient-to-r from-[#1C7A53] to-[#1D9E75] hover:from-[#0F6E56] hover:to-[#1C7A53] text-white shadow-lg shadow-[0_10px_24px_-8px_rgba(29,158,117,0.35)]"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Counterparty
                    </Button>
                  </motion.div>
                </motion.div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {portfolioCompanies.map((company, index) => (
                    <motion.div
                      key={company.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      whileHover={{ y: -5, scale: 1.02 }}
                    >
                      <Card 
                        className="bg-white border border-gray-200/80 shadow-md hover:border-[#BFE3D3] hover:shadow-xl hover:shadow-[0_14px_34px_rgba(11,77,61,0.12)] transition-all duration-300 overflow-hidden relative h-full flex flex-col"
                      >
                        <div className="absolute inset-0 bg-gradient-to-br from-[#1D9E75]/8 to-[#33C08A]/8 opacity-0 hover:opacity-100 transition-opacity" />
                        <CardContent className="p-6 relative z-10 flex-1 flex flex-col">
                          <div 
                            className="flex-1 cursor-pointer"
                            onClick={() => navigate(`/bank-portfolio/${company.exposureId || company.id}`)}
                          >
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex-1">
                                <h3 className="text-lg font-bold text-gray-900 mb-1">{company.name}</h3>
                                <p className="text-sm text-gray-500">{company.counterpartyType}</p>
                              </div>
                              <div className="w-12 h-12 bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] rounded-xl flex items-center justify-center shadow-md">
                                <Building2 className="h-6 w-6 text-white" />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-500">Industry Sector</span>
                                <span className="font-semibold text-gray-900">{company.sector}</span>
                              </div>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-500">Geographic Location</span>
                                <span className="font-semibold text-gray-900">{company.geography}</span>
                              </div>
                              {Number(company.reportingAmount ?? company.amount) > 0 && (
                                <div className="flex items-center justify-between text-sm pt-2 border-t border-gray-100">
                                  <span className="text-gray-500">
                                    {portfolioReconciliation?.consolidated_available ? "Reconciled Financing Amount" : "Recorded Financing Amount"}
                                  </span>
                                  <span className="font-bold text-[#0F6E56]">
                                    {Number(company.reportingAmount ?? company.amount).toLocaleString(undefined, { maximumFractionDigits: 0 })} PKR
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {/* Action Buttons */}
                          <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100" onClick={(e) => e.stopPropagation()}>
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => handleEditCompany(company)}
                              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-[#0F6E56] bg-[#EAF7F1] hover:bg-[#DDF3EA] rounded-lg transition-colors"
                            >
                              <Edit className="h-4 w-4" />
                              Edit
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => setShowDeleteConfirm(company.id)}
                              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </motion.button>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Delete Confirmation Dialog */}
              {showDeleteConfirm && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                  onClick={() => setShowDeleteConfirm(null)}
                >
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Card className="w-full max-w-md bg-white">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-red-600">
                          <Trash2 className="h-5 w-5" />
                          Delete Counterparty
                        </CardTitle>
                        <CardDescription>
                          Are you sure you want to delete this counterparty? This action cannot be undone.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="flex gap-3">
                          <Button
                            variant="destructive"
                            onClick={() => handleDeleteCompany(showDeleteConfirm)}
                            disabled={deletingCompanyId === showDeleteConfirm}
                            className="flex-1"
                          >
                            {deletingCompanyId === showDeleteConfirm ? "Deleting..." : "Delete"}
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => setShowDeleteConfirm(null)}
                            disabled={deletingCompanyId === showDeleteConfirm}
                            className="flex-1"
                          >
                            Cancel
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </motion.div>
              )}
            </motion.div>
          ) : activeSection === 'projects' ? (
            <motion.div
              key="projects"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
              className="max-w-7xl mx-auto"
            >
              {/* Projects Header */}
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mb-8"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Project & Asset Register</h2>
                    <p className="text-sm sm:text-base text-gray-600">
                      View and manage all your carbon credit projects
                    </p>
                  </div>
                  <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="md:flex-shrink-0"
                  >
                    <Button
                      onClick={() => navigate('/project-wizard')}
                      className="w-full sm:w-auto bg-gradient-to-r from-[#1C7A53] to-[#1D9E75] hover:from-[#0F6E56] hover:to-[#1C7A53] text-white shadow-lg shadow-[0_10px_24px_-8px_rgba(29,158,117,0.35)]"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Start New Project
                    </Button>
                  </motion.div>
                </div>
              </motion.div>

              {/* Projects Grid */}
              {loading ? (
                <div className="text-center py-12">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#1D9E75]"></div>
                  <p className="mt-4 text-gray-600">Loading projects...</p>
                </div>
              ) : projects.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-16"
                >
                  <div className="w-20 h-20 bg-gray-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
                    <FileText className="h-10 w-10 text-gray-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No projects yet</h3>
                  <p className="text-gray-600 mb-6">Start building your carbon credit portfolio by creating your first project</p>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      onClick={() => navigate('/project-wizard')}
                      className="bg-gradient-to-r from-[#1C7A53] to-[#1D9E75] hover:from-[#0F6E56] hover:to-[#1C7A53] text-white shadow-lg shadow-[0_10px_24px_-8px_rgba(29,158,117,0.35)]"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Start Your First Project
                    </Button>
                  </motion.div>
                </motion.div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {projects.map((project, index) => (
                    <motion.div
                      key={project.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      whileHover={{ y: -5, scale: 1.02 }}
                    >
                      <Card 
                        className="bg-white border border-gray-200/80 shadow-md hover:border-[#BFE3D3] hover:shadow-xl hover:shadow-[0_14px_34px_rgba(29,158,117,0.12)] transition-all duration-300 overflow-hidden relative h-full flex flex-col"
                      >
                        <div className="absolute inset-0 bg-gradient-to-br from-[#1D9E75]/5 to-[#33C08A]/5 opacity-0 hover:opacity-100 transition-opacity" />
                        <CardContent className="p-6 relative z-10 flex-1 flex flex-col">
                          <div 
                            className="flex-1 cursor-pointer"
                            onClick={() => navigate(`/project/${project.id}`)}
                          >
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex-1">
                                <h3 className="text-lg font-bold text-gray-900 mb-1">{project.project_name || 'Untitled Project'}</h3>
                                {project.type && (
                                  <Badge className="mt-1 bg-[#EAF7F1] text-[#0F6E56]">
                                    {project.type}
                                  </Badge>
                                )}
                              </div>
                              <div className="w-12 h-12 bg-gradient-to-br from-[#1C7A53] to-[#1D9E75] rounded-xl flex items-center justify-center shadow-md">
                                <Leaf className="h-6 w-6 text-white" />
                              </div>
                            </div>
                            <div className="space-y-2">
                              {project.country && (
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-500">Country</span>
                                  <span className="font-semibold text-gray-900">{project.country}</span>
                                </div>
                              )}
                              {project.area_of_interest && (
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-500">Area of Interest</span>
                                  <span className="font-semibold text-gray-900 truncate ml-2">{project.area_of_interest}</span>
                                </div>
                              )}
                              {project.goal && (
                                <div className="flex items-center justify-between text-sm pt-2 border-t border-gray-100">
                                  <span className="text-gray-500">Goal</span>
                                  <span className="font-semibold text-[#1D9E75] truncate ml-2">{project.goal}</span>
                                </div>
                              )}
                              {project.created_at && (
                                <div className="flex items-center text-xs text-gray-400 pt-2 border-t border-gray-100">
                                  <Calendar className="h-3 w-3 mr-1" />
                                  Created {new Date(project.created_at).toLocaleDateString()}
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {/* Action Buttons */}
                          <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100" onClick={(e) => e.stopPropagation()}>
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => {
                                const typeToPass = project.subcategory?.trim() || project.type?.trim();
                                navigate('/filtered-projects-landing', {
                                  state: {
                                    country: project.country,
                                    areaOfInterest: project.area_of_interest,
                                    type: typeToPass,
                                    subcategory: project.subcategory,
                                    goal: project.goal,
                                  }
                                });
                              }}
                              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-[#0F6E56] bg-[#EAF7F1] hover:bg-[#DDF3EA] rounded-lg transition-colors"
                            >
                              <Edit className="h-4 w-4" />
                              Continue
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => navigate(`/project/${project.id}`)}
                              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                              <FileText className="h-4 w-4" />
                              View
                            </motion.button>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3 }}
              className="max-w-4xl mx-auto"
            >
              {activeSection === 'supply-chain-intel' ? (
                <div className="min-h-[60vh] flex items-center justify-center px-4">
                  <Card className="w-full max-w-xl bg-white/90 backdrop-blur-sm border border-red-200/60 shadow-xl rounded-2xl">
                    <CardContent className="p-8">
                      <div className="flex flex-col items-center text-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center border border-red-100 mb-2">
                          <Factory className="h-8 w-8 text-red-500" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900">
                          Supply Chain intelligence access restricted
                        </h2>
                        <p className="text-sm text-red-700 max-w-md">
                          You do not currently have access to the Supply Chain intelligence module in this account.
                        </p>
                        <p className="text-sm text-gray-600 max-w-md">
                          Please contact your administrator if you believe you should have access to this part of the platform.
                        </p>
                        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                          <Button
                            onClick={() => setActiveSection("overview")}
                            className="mt-2 bg-[#1D9E75] hover:bg-[#22B87E] text-white shadow-lg"
                          >
                            Back to Dashboard
                          </Button>
                        </motion.div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="text-center py-16">
                  <motion.div
                    animate={{ rotate: [0, 360] }}
                    transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                    className="w-20 h-20 bg-gradient-to-br from-teal-100 to-cyan-100 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg"
                  >
                    <Grid3X3 className="h-10 w-10 text-[#1D9E75]" />
                  </motion.div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-3">
                    {sectionTitles[activeSection] || 'Dashboard'}
                  </h3>
                  <p className="text-gray-600 mb-8 max-w-md mx-auto">
                    This section will show detailed information and tools for {(sectionTitles[activeSection] || 'dashboard').toLowerCase()}.
                  </p>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button 
                      onClick={() => setActiveSection('overview')}
                      className="bg-gradient-to-r from-[#1C7A53] to-[#1D9E75] hover:from-[#0F6E56] hover:to-[#1C7A53] text-white shadow-lg"
                    >
                      Back to Overview
                    </Button>
                  </motion.div>
                </div>
              )}
            </motion.div>
          )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard2;
