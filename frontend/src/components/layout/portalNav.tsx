import type { ReactNode } from "react";
import {
  Activity,
  Bell,
  Building2,
  Cpu,
  FileCheck2,
  FilePlus2,
  FileText,
  FolderLock,
  History,
  LayoutDashboard,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

export type PortalKey = "patient" | "institution" | "doctor" | "admin";

export interface PortalNavItem {
  label: string;
  to: string;
  icon: ReactNode;
}

export const PORTAL_NAV: Record<PortalKey, PortalNavItem[]> = {
  patient: [
    {
      label: "Dashboard",
      to: "/patient/dashboard",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      label: "My Reports",
      to: "/patient/reports",
      icon: <FileText className="h-4 w-4" />,
    },
    {
      label: "Request Report",
      to: "/patient/request-report",
      icon: <FilePlus2 className="h-4 w-4" />,
    },
    {
      label: "Shared Access",
      to: "/patient/shared",
      icon: <Share2 className="h-4 w-4" />,
    },
    {
      label: "Access Requests",
      to: "/patient/access-requests",
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      label: "Activity",
      to: "/patient/activity",
      icon: <Activity className="h-4 w-4" />,
    },
    {
      label: "Notifications",
      to: "/patient/notifications",
      icon: <Bell className="h-4 w-4" />,
    },
    {
      label: "Settings",
      to: "/patient/settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ],
  institution: [
    {
      label: "Dashboard",
      to: "/institution/dashboard",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      label: "Patients",
      to: "/institution/patients",
      icon: <Users className="h-4 w-4" />,
    },
    {
      label: "Report Requests",
      to: "/institution/requests",
      icon: <FileCheck2 className="h-4 w-4" />,
    },
    {
      label: "Issued Reports",
      to: "/institution/reports",
      icon: <FileText className="h-4 w-4" />,
    },
    {
      label: "Issue Report",
      to: "/institution/reports/new",
      icon: <FilePlus2 className="h-4 w-4" />,
    },
    {
      label: "Transactions",
      to: "/institution/transactions",
      icon: <Cpu className="h-4 w-4" />,
    },
    {
      label: "Team",
      to: "/institution/team",
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      label: "Notifications",
      to: "/institution/notifications",
      icon: <Bell className="h-4 w-4" />,
    },
    {
      label: "Settings",
      to: "/institution/settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ],
  doctor: [
    {
      label: "Dashboard",
      to: "/doctor/dashboard",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      label: "Request Access",
      to: "/doctor/request-access",
      icon: <FolderLock className="h-4 w-4" />,
    },
    {
      label: "Access Requests",
      to: "/doctor/access-requests",
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      label: "Authorized Reports",
      to: "/doctor/authorized-reports",
      icon: <FileCheck2 className="h-4 w-4" />,
    },
    {
      label: "Verification History",
      to: "/doctor/verification-history",
      icon: <History className="h-4 w-4" />,
    },
    {
      label: "Notifications",
      to: "/doctor/notifications",
      icon: <Bell className="h-4 w-4" />,
    },
    {
      label: "Settings",
      to: "/doctor/settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ],
  admin: [
    {
      label: "Overview",
      to: "/admin/dashboard",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      label: "Approvals Queue",
      to: "/admin/approvals",
      icon: <ShieldCheck className="h-4 w-4" />,
    },
    {
      label: "Institutions",
      to: "/admin/institutions",
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      label: "Users",
      to: "/admin/users",
      icon: <Users className="h-4 w-4" />,
    },
    {
      label: "Reports Monitor",
      to: "/admin/reports",
      icon: <FileText className="h-4 w-4" />,
    },
    {
      label: "Transactions",
      to: "/admin/transactions",
      icon: <Cpu className="h-4 w-4" />,
    },
    {
      label: "Audit Logs",
      to: "/admin/audit-logs",
      icon: <Activity className="h-4 w-4" />,
    },
    {
      label: "Security",
      to: "/admin/security",
      icon: <ShieldAlert className="h-4 w-4" />,
    },
    {
      label: "Settings",
      to: "/admin/settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ],
};

export function getPortalNavItems(portal: PortalKey): PortalNavItem[] {
  return PORTAL_NAV[portal];
}
