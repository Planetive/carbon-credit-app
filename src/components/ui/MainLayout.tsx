import { Link, Outlet } from "react-router-dom";
import { useScrollToTop } from "@/hooks/use-scroll-to-top";
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { EnterpriseShell } from "@/components/enterprise/EnterpriseShell";

const FIRST_LOGIN_LEGAL_KEY_PREFIX = "first-login-legal-dismissed";

const MainLayout = () => {
  useScrollToTop();
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState<string>("overview");
  const [showFirstLoginLegal, setShowFirstLoginLegal] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setShowFirstLoginLegal(false);
      return;
    }

    const dismissedKey = `${FIRST_LOGIN_LEGAL_KEY_PREFIX}:${user.id}`;
    const isDismissed = localStorage.getItem(dismissedKey) === "true";
    setShowFirstLoginLegal(!isDismissed);
  }, [user]);

  const dismissFirstLoginLegal = () => {
    if (user?.id) {
      localStorage.setItem(`${FIRST_LOGIN_LEGAL_KEY_PREFIX}:${user.id}`, "true");
    }
    setShowFirstLoginLegal(false);
  };

  const legalNoticeCard = showFirstLoginLegal ? (
    <div className="fixed bottom-4 left-4 z-[60] w-[calc(100vw-2rem)] max-w-sm rounded-[10px] border border-rc-line bg-white p-4 shadow-xl">
      <p className="text-sm font-semibold text-rc-ink">Before you continue</p>
      <p className="mt-1 text-xs leading-relaxed text-rc-muted">
        To help protect your organization’s data, please review our Terms, Privacy Policy, and Data Consent before continuing.
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <Link to="/terms-and-conditions" className="text-rc-primary hover:underline">
          Terms
        </Link>
        <span className="text-[#C5D0D4]">|</span>
        <Link to="/privacy-policy" className="text-rc-primary hover:underline">
          Privacy
        </Link>
        <span className="text-[#C5D0D4]">|</span>
        <Link to="/data-consent" className="text-rc-primary hover:underline">
          Data Consent
        </Link>
      </div>
      <button
        type="button"
        onClick={dismissFirstLoginLegal}
        className="mt-3 w-full rounded-lg bg-rc-primary px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1B5342] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rc-emerald"
      >
        Got it
      </button>
    </div>
  ) : null;

  return (
    <>
      <EnterpriseShell activeSection={activeSection} onSectionChange={setActiveSection}>
        <Outlet context={{ activeSection, setActiveSection }} />
      </EnterpriseShell>
      {legalNoticeCard}
    </>
  );
};

export default MainLayout;
