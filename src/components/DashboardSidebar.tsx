import { useState } from "react";
import { EnterpriseSidebar } from "@/components/enterprise/EnterpriseSidebar";

interface DashboardSidebarProps {
  activeSection?: string;
  onSectionChange?: (section: string) => void;
}

/** Compatibility wrapper. The application shell renders EnterpriseSidebar directly. */
const DashboardSidebar = ({ activeSection, onSectionChange }: DashboardSidebarProps) => {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <EnterpriseSidebar
      collapsed={collapsed}
      onToggleCollapsed={() => setCollapsed((value) => !value)}
      activeSection={activeSection}
      onSectionChange={(section) => onSectionChange?.(section)}
    />
  );
};

export default DashboardSidebar;
