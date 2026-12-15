import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useOptionalAuth } from "@/app/useAuth";
import { useDevPreview } from "@/app/useDevPreview";
import { PORTAL_NAV, type PortalKey } from "@/components/layout/portalNav";
import { AuthenticationRequiredView } from "@/components/layout/ProtectedPortalRoute";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { DEV_USERS } from "@/fixtures/devFixtures";
import { cn } from "@/lib/utils";
import { portalApi } from "@/services/portalApi";
import { getNotifications } from "@/services/pramaanService";
import type { NotificationApiItem } from "@/types/api";

const PORTAL_TO_USER_KEY: Record<PortalKey, keyof typeof DEV_USERS> = {
  patient: "PATIENT",
  institution: "INSTITUTION",
  doctor: "DOCTOR",
  admin: "ADMIN",
};

export function DashboardLayout({
  portal,
  children,
}: {
  portal: PortalKey;
  children: ReactNode;
}) {
  const auth = useOptionalAuth();
  const { isDevPreviewAllowed } = useDevPreview();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const [liveNotifications, setLiveNotifications] = useState<NotificationApiItem[]>([]);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileDrawerOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!auth?.user) return;
    let active = true;
    const loadNotifications = async () => {
      try {
        const items = await portalApi.getMyNotifications();
        if (active) setLiveNotifications(items);
      } catch {
        // Non-blocking header poll
      }
    };
    void loadNotifications();
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [auth?.user]);

  // Production / real-auth guard: never show fixtures if unauthenticated unless explicit Vitest dev preview
  if (!auth?.user && !isDevPreviewAllowed) {
    return <AuthenticationRequiredView portal={portal} />;
  }

  const realUser = auth?.user ?? null;
  const activeUser = realUser
    ? {
        fullName: realUser.full_name,
        email: realUser.email,
        primaryRole: realUser.primary_role,
      }
    : DEV_USERS[PORTAL_TO_USER_KEY[portal]];

  const navItems = PORTAL_NAV[portal];
  const notifications = realUser
    ? liveNotifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        isRead: n.is_read,
      }))
    : getNotifications()
        .filter((n) => {
          if (portal === "patient") return n.recipientRole === "PATIENT";
          if (portal === "institution") return n.recipientRole === "INSTITUTION_ADMIN";
          if (portal === "doctor") return n.recipientRole === "DOCTOR";
          return n.recipientRole === "SUPER_ADMIN";
        })
        .map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          isRead: n.isRead,
        }));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleLogout = async () => {
    if (auth?.logout) {
      await auth.logout();
    }
    navigate(`/${portal}/login`, { replace: true });
  };

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) return;
    if (q.toUpperCase().startsWith("PS-")) {
      navigate(`/verify/${encodeURIComponent(q)}`);
      return;
    }
    const target =
      portal === "patient"
        ? "/patient/reports"
        : portal === "institution"
          ? "/institution/reports"
          : portal === "doctor"
            ? "/doctor/authorized-reports"
            : "/admin/reports";
    navigate(`${target}?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="min-h-screen bg-cloud flex flex-col">
      {/* Static Development Fixture Notice (only shown in unauthenticated unit/dev preview, never to authenticated users) */}
      {!realUser ? (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <p className="font-medium">
              <span className="mr-1.5 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                Dev Preview
              </span>
              Synthetic {portal} fixture data active. Real server-side authentication and
              database integration are pending Phases 2–3.
            </p>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
              Independent Workspace: {portal}
            </span>
          </div>
        </div>
      ) : null}

      <div className="flex flex-1">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={cn(
            "hidden shrink-0 flex-col border-r border-navy/10 bg-white transition-all duration-200 lg:flex",
            collapsed
              ? "w-[var(--ps-sidebar-collapsed-width)]"
              : "w-[var(--ps-sidebar-width)]",
          )}
        >
          <div className="flex h-16 items-center justify-between border-b border-navy/10 px-4">
            <BrandLogo variant="compact" to="/" collapsed={collapsed} />
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              className="rounded-lg p-1.5 text-charcoal/60 hover:bg-periwinkle/25 hover:text-navy"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav
            aria-label={`${portal} portal navigation`}
            className="flex-1 space-y-1 p-3"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-periwinkle/40 font-semibold text-navy"
                      : "text-charcoal/75 hover:bg-periwinkle/20 hover:text-navy",
                    collapsed && "justify-center px-2",
                  )
                }
              >
                <span className="shrink-0 text-royal">{item.icon}</span>
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-navy/10 p-3">
            <Link
              to="/verify"
              className={cn(
                "flex items-center gap-2.5 rounded-xl bg-cloud px-3 py-2.5 text-xs font-semibold text-teal hover:bg-periwinkle/25",
                collapsed && "justify-center px-2",
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed ? <span>Public Verifier</span> : null}
            </Link>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileDrawerOpen ? (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Portal navigation menu"
          >
            <div
              className="fixed inset-0 bg-navy/40 backdrop-blur-xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
              <div className="flex h-16 items-center justify-between border-b border-navy/10 px-4">
                <BrandLogo variant="compact" to="/" />
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-full p-1.5 text-charcoal/60 hover:bg-periwinkle/25"
                  aria-label="Close navigation drawer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav aria-label="Mobile portal navigation" className="flex-1 space-y-1 p-3">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium",
                        isActive
                          ? "bg-periwinkle/40 font-semibold text-navy"
                          : "text-charcoal/80 hover:bg-periwinkle/20",
                      )
                    }
                  >
                    <span className="text-royal">{item.icon}</span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
          </div>
        ) : null}

        {/* Main Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-navy/10 bg-white/90 px-4 backdrop-blur-md sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-navy/15 bg-white text-navy lg:hidden"
                aria-label="Open portal navigation"
              >
                <Menu className="h-5 w-5" />
              </button>

              <form
                onSubmit={handleQuickSearchSubmit}
                className="relative hidden max-w-md flex-1 sm:block"
              >
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/45"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Search reports or enter PS-DEMO-... ID"
                  aria-label="Workspace quick search"
                  className="h-10 w-full rounded-full border border-navy/12 bg-cloud pl-10 pr-4 text-sm text-charcoal placeholder:text-charcoal/45 focus:border-royal focus:bg-white focus:outline-none"
                />
              </form>
            </div>

            <div className="flex items-center gap-2">
              {/* Notifications Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setProfileOpen(false);
                  }}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-navy/12 bg-white text-navy hover:bg-periwinkle/20"
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 ? (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-royal" />
                  ) : null}
                </button>

                {notifOpen ? (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-navy/12 bg-white p-3 shadow-xl">
                    <div className="flex items-center justify-between px-2 pb-2">
                      <span className="font-display text-sm font-bold text-navy">
                        Notifications
                      </span>
                      <span className="text-xs text-royal">{unreadCount} unread</span>
                    </div>
                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="rounded-xl bg-cloud p-3 text-center text-xs text-charcoal/65">
                          No notifications recorded yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl bg-cloud p-2.5 text-xs text-charcoal/85"
                          >
                            <p className="font-semibold text-navy">{n.title}</p>
                            <p className="mt-0.5 text-charcoal/70">{n.body}</p>
                          </div>
                        ))
                      )}
                    </div>
                    <Link
                      to={`/${portal === "admin" ? "admin/security" : `${portal}/notifications`}`}
                      className="mt-2 block rounded-xl py-2 text-center text-xs font-semibold text-royal hover:bg-periwinkle/20"
                    >
                      View all notifications
                    </Link>
                  </div>
                ) : null}
              </div>

              {/* User Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-navy/12 bg-white pl-2 pr-3 text-left hover:bg-periwinkle/20"
                  aria-expanded={profileOpen}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                    {activeUser.fullName.charAt(0)}
                  </span>
                  <span className="hidden max-w-[140px] truncate text-xs font-semibold text-navy md:inline">
                    {activeUser.fullName.replace(/\s*\(.*?\)/g, "")}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-charcoal/60" />
                </button>

                {profileOpen ? (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-navy/12 bg-white p-3 shadow-xl">
                    <div className="border-b border-navy/10 px-2 pb-2.5">
                      <p className="text-sm font-semibold text-navy">
                        {activeUser.fullName}
                      </p>
                      <p className="truncate text-xs text-charcoal/65">
                        {activeUser.email}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-teal">
                        {activeUser.primaryRole.replace(/_/g, " ")}
                      </p>
                    </div>
                    <div className="mt-2 space-y-1 text-sm">
                      <Link
                        to={`/${portal}/settings`}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-charcoal/85 hover:bg-periwinkle/20"
                      >
                        <Settings className="h-4 w-4 text-royal" />
                        Portal Settings
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-charcoal/85 hover:bg-periwinkle/20 cursor-pointer"
                      >
                        <LogOut className="h-4 w-4 text-charcoal/65" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
