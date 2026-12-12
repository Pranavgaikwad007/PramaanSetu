import { useState } from "react";
import { Bell, Check, Shield } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import type { PortalKey } from "@/components/layout/portalNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/FormControls";
import { EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { DEV_USERS } from "@/fixtures/devFixtures";
import { formatDateTime } from "@/lib/fileValidation";
import { getNotifications } from "@/services/pramaanService";
import type { Notification } from "@/types/domain";

export function PortalNotificationsPage({ portal }: { portal: PortalKey }) {
  const { showToast } = useToast();
  const initial = getNotifications().filter((n) => {
    if (portal === "patient") return n.recipientRole === "PATIENT";
    if (portal === "institution") return n.recipientRole === "INSTITUTION_ADMIN";
    if (portal === "doctor") return n.recipientRole === "DOCTOR";
    return n.recipientRole === "SUPER_ADMIN";
  });

  const [items, setItems] = useState<Notification[]>(initial);

  const markRead = (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    showToast({
      variant: "info",
      title: "Marked read in preview state",
      description: "Persistent notification read state will sync with Phase 8 API.",
    });
  };

  return (
    <DashboardLayout portal={portal}>
      <PageHeader
        title="Notifications"
        description="System alerts for report issuance, consent decisions, and blockchain confirmations."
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

export function PortalSettingsPage({ portal }: { portal: PortalKey }) {
  const activeUser = DEV_USERS[PORTAL_TO_USER_KEY[portal]];
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(activeUser.fullName);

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
                  title: "Profile update requires Phase 2–3 backend",
                  description:
                    "Changes are not persisted until PostgreSQL & Auth are connected.",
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
            <p className="text-xs text-charcoal/65">
              Role privileges are enforced server-side via Supabase JWT verification and
              PostgreSQL RBAC in Phase 3.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
