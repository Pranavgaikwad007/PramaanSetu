import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, LogOut, Shield } from "lucide-react";
import { useNavigate } from "react-router";
import { useOptionalAuth } from "@/app/useAuth";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import type { PortalKey } from "@/components/layout/portalNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/FormControls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { DEV_USERS } from "@/fixtures/devFixtures";
import { formatDateTime } from "@/lib/fileValidation";
import { authService } from "@/services/authService";
import { portalApi } from "@/services/portalApi";
import { getNotifications } from "@/services/pramaanService";
import type { AuthenticatedUserSummary } from "@/types/api";
import type { Notification } from "@/types/domain";

function LiveNotificationsView({ portal }: { portal: PortalKey }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const notifQuery = useQuery({
    queryKey: ["my-notifications"],
    queryFn: portalApi.getMyNotifications,
    refetchInterval: 10000,
  });

  const markMutation = useMutation({
    mutationFn: portalApi.markNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my-notifications"] });
      showToast({
        variant: "success",
        title: "Notification marked read",
      });
    },
  });

  const items = notifQuery.data ?? [];

  return (
    <DashboardLayout portal={portal}>
      <PageHeader
        title="Notifications"
        description="Live workflow alerts for report requests, approvals, and governance events."
        breadcrumbs={[
          {
            label: portal.charAt(0).toUpperCase() + portal.slice(1),
            to: `/${portal}/dashboard`,
          },
          { label: "Notifications" },
        ]}
      />

      {notifQuery.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : notifQuery.isError ? (
        <ErrorState
          title="Unable to load notifications"
          description={
            notifQuery.error instanceof Error
              ? notifQuery.error.message
              : "Backend request failed."
          }
          onRetry={() => void notifQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="You are caught up on all workflow alerts."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item.id}
              className={item.is_read ? "opacity-80" : "border-royal/25"}
            >
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={item.category} />
                    {!item.is_read ? (
                      <span className="rounded-full bg-royal px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        Unread
                      </span>
                    ) : null}
                    <span className="text-xs text-charcoal/55">
                      {formatDateTime(item.created_at)}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-bold text-navy">
                    {item.title}
                  </h2>
                  <p className="text-sm text-charcoal/75">{item.body}</p>
                </div>
                {!item.is_read ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={markMutation.isPending}
                    onClick={() => markMutation.mutate(item.id)}
                  >
                    <Check className="h-4 w-4" />
                    Mark Read
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function PortalNotificationsPage({ portal }: { portal: PortalKey }) {
  const auth = useOptionalAuth();
  const { showToast } = useToast();
  const initial = getNotifications().filter((n) => {
    if (portal === "patient") return n.recipientRole === "PATIENT";
    if (portal === "institution") return n.recipientRole === "INSTITUTION_ADMIN";
    if (portal === "doctor") return n.recipientRole === "DOCTOR";
    return n.recipientRole === "SUPER_ADMIN";
  });

  const [items, setItems] = useState<Notification[]>(initial);

  if (auth?.user) {
    return <LiveNotificationsView portal={portal} />;
  }

  const markRead = (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    showToast({
      variant: "info",
      title: "Marked read in preview state",
      description: "Persistent notification read state syncs with backend API.",
    });
  };

  return (
    <DashboardLayout portal={portal}>
      <PageHeader
        title="Notifications"
        description="System alerts for report issuance, consent decisions, and confirmations."
        breadcrumbs={[
          {
            label: portal.charAt(0).toUpperCase() + portal.slice(1),
            to: `/${portal}/dashboard`,
          },
          { label: "Notifications" },
        ]}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications"
          description="You are caught up on all workflow alerts."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item.id}
              className={item.isRead ? "opacity-80" : "border-royal/25"}
            >
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={item.category} />
                    {!item.isRead ? (
                      <span className="rounded-full bg-royal px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        Unread
                      </span>
                    ) : null}
                    <span className="text-xs text-charcoal/55">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-bold text-navy">
                    {item.title}
                  </h2>
                  <p className="text-sm text-charcoal/75">{item.body}</p>
                </div>
                {!item.isRead ? (
                  <Button variant="outline" size="sm" onClick={() => markRead(item.id)}>
                    <Check className="h-4 w-4" />
                    Mark Read
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

const PORTAL_TO_USER_KEY: Record<PortalKey, keyof typeof DEV_USERS> = {
  patient: "PATIENT",
  institution: "INSTITUTION",
  doctor: "DOCTOR",
  admin: "ADMIN",
};

function LiveSettingsView({
  portal,
  user,
  onRefresh,
  onLogout,
}: {
  portal: PortalKey;
  user: AuthenticatedUserSummary;
  onRefresh: () => Promise<AuthenticatedUserSummary | null>;
  onLogout: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await authService.updateProfile({ fullName, phone });
      await onRefresh();
      showToast({
        variant: "success",
        title: "Profile updated",
        description: "Your profile details were saved to PostgreSQL.",
      });
    } catch (err) {
      showToast({
        variant: "error",
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not save changes.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout portal={portal}>
      <PageHeader
        title="Profile & Portal Settings"
        description="Authenticated account profile, verified role boundary, and session controls."
        breadcrumbs={[
          {
            label: portal.charAt(0).toUpperCase() + portal.slice(1),
            to: `/${portal}/dashboard`,
          },
          { label: "Profile & Settings" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="settings-name">Full Name</Label>
              <Input
                id="settings-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="settings-phone">Contact Phone</Label>
              <Input
                id="settings-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="settings-email">Account Email</Label>
              <Input id="settings-email" value={user.email} disabled className="mt-1.5" />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving ? "Saving..." : "Save Profile Changes"}
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await onLogout();
                  navigate(`/${portal}/login`, { replace: true });
                }}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-teal" />
              Security & Authorization Boundary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-charcoal/80">
            <p>
              <strong>Server Role:</strong>{" "}
              <span className="font-mono text-navy">{user.primary_role}</span>
            </p>
            <p>
              <strong>Account Status:</strong>{" "}
              <StatusBadge status={user.account_status} />
            </p>
            {user.patient_profile ? (
              <p>
                <strong>Patient Reference Code:</strong>{" "}
                <span className="font-mono text-navy">
                  {user.patient_profile.patient_reference_code}
                </span>
              </p>
            ) : null}
            {user.doctor_profile ? (
              <p>
                <strong>Doctor Verification:</strong>{" "}
                <StatusBadge status={user.doctor_profile.verification_status} />
              </p>
            ) : null}
            {user.institution ? (
              <p>
                <strong>Institution Approval:</strong>{" "}
                <StatusBadge status={user.institution.approval_status} />
              </p>
            ) : null}
            <p className="text-xs text-charcoal/65">
              Role permissions are enforced server-side via Supabase JWT signature
              verification and PostgreSQL RBAC.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function PortalSettingsPage({ portal }: { portal: PortalKey }) {
  const auth = useOptionalAuth();
  const activeUser = DEV_USERS[PORTAL_TO_USER_KEY[portal]];
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(activeUser.fullName);

  if (auth?.user) {
    return (
      <LiveSettingsView
        portal={portal}
        user={auth.user}
        onRefresh={auth.refreshSession}
        onLogout={auth.logout}
      />
    );
  }

  return (
    <DashboardLayout portal={portal}>
      <PageHeader
        title="Account & Portal Settings"
        description="Profile metadata, security controls, and notification preferences."
        breadcrumbs={[
          {
            label: portal.charAt(0).toUpperCase() + portal.slice(1),
            to: `/${portal}/dashboard`,
          },
          { label: "Settings" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile Details (Development Fixture)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="settings-name">Display Name</Label>
              <Input
                id="settings-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="settings-email">Account Email</Label>
              <Input
                id="settings-email"
                value={activeUser?.email ?? ""}
                disabled
                className="mt-1.5"
              />
            </div>
            <Button
              variant="primary"
              onClick={() =>
                showToast({
                  variant: "info",
                  title: "Profile preview state",
                  description: "Sign in to update persisted profile data.",
                })
              }
            >
              Save Profile Changes
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-teal" />
              Security & Authorization Boundary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-charcoal/80">
            <p>
              <strong>Role:</strong>{" "}
              <span className="font-mono text-navy">{activeUser?.primaryRole}</span>
            </p>
            <p>
              <strong>Email Verification:</strong>{" "}
              {activeUser?.emailVerifiedAt ? "Verified (Fixture)" : "Pending"}
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
