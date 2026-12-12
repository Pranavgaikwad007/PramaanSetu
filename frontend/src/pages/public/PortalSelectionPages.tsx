import { ArrowRight, Building2, ShieldCheck, Stethoscope, Users } from "lucide-react";
import { Link } from "react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

const PUBLIC_PORTALS = [
  {
    key: "patient",
    title: "Patient Portal",
    description:
      "Access your verified medical reports, review access requests, and manage time-limited sharing permissions.",
    registerTo: "/patient/register",
    loginTo: "/patient/login",
    registerCta: "Register as Patient",
    loginCta: "Patient Sign In",
    icon: Users,
    accentClass: "bg-periwinkle/45 text-royal",
  },
  {
    key: "doctor",
    title: "Doctor Portal",
    description:
      "Submit professional credentials for verification, request patient consent, and review authorized reports.",
    registerTo: "/doctor/register",
    loginTo: "/doctor/login",
    registerCta: "Register as Doctor",
    loginCta: "Doctor Sign In",
    icon: Stethoscope,
    accentClass: "bg-[var(--color-success-bg)] text-teal",
  },
  {
    key: "institution",
    title: "Hospital & Diagnostic Laboratory Portal",
    description:
      "Complete institutional onboarding, submit accreditation documents, and issue tamper-evident reports once approved.",
    registerTo: "/institution/register",
    loginTo: "/institution/login",
    registerCta: "Onboard Institution",
    loginCta: "Institution Sign In",
    icon: Building2,
    accentClass: "bg-navy/10 text-navy",
  },
] as const;

function PortalSelectionView({ mode }: { mode: "register" | "login" }) {
  const isLogin = mode === "login";

  return (
    <PublicLayout atmosphericBg>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/80 px-4 py-1.5 text-xs font-bold tracking-[0.16em] text-teal shadow-xs">
            {isLogin ? "PORTAL SIGN IN" : "GET STARTED"}
          </p>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-navy sm:text-5xl">
            {isLogin ? "Select your portal to sign in" : "Choose your PramaanSetu portal"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-charcoal/80 sm:text-base">
            {isLogin
              ? "Continue to the sign-in screen for your healthcare role. Server-side authorization verifies your identity and permissions upon login."
              : "Patients, clinicians, and healthcare institutions use dedicated onboarding flows tailored to their verification requirements."}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {PUBLIC_PORTALS.map((portal) => {
            const Icon = portal.icon;
            const primaryTo = isLogin ? portal.loginTo : portal.registerTo;
            const primaryCta = isLogin ? portal.loginCta : portal.registerCta;
            const secondaryTo = isLogin ? portal.registerTo : portal.loginTo;
            const secondaryLabel = isLogin
              ? "Need an account? Register"
              : "Already have an account? Sign in";

            return (
              <Card
                key={portal.key}
                className="ps-glass-panel flex flex-col justify-between border-white/90 bg-white/90 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <CardContent className="flex flex-1 flex-col p-6 sm:p-7">
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-full ${portal.accentClass}`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h2 className="mt-5 font-display text-xl font-bold text-navy">
                    {portal.title}
                  </h2>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-charcoal/75">
                    {portal.description}
                  </p>
                  <div className="mt-6 space-y-3">
                    <Link to={primaryTo} className="block">
                      <Button variant="primary" className="w-full justify-between px-5">
                        <span>{primaryCta}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </Link>
                    <Link
                      to={secondaryTo}
                      className="block text-center text-xs font-semibold text-royal hover:underline"
                    >
                      {secondaryLabel}
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Separate Public Report Verification Link */}
        <div className="mx-auto mt-10 max-w-2xl rounded-3xl border border-white/80 bg-white/80 p-5 text-center shadow-xs backdrop-blur-md sm:flex sm:items-center sm:justify-between sm:text-left">
          <div className="flex items-center justify-center gap-3 sm:justify-start">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-teal">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-navy">
                Need to verify a medical report without an account?
              </p>
              <p className="text-xs text-charcoal/70">
                Use the Public Verification Portal via Verification ID, PDF upload, or QR
                scan.
              </p>
            </div>
          </div>
          <Link to="/verify" className="mt-3 inline-block shrink-0 sm:mt-0">
            <Button variant="outline" size="sm">
              Verify a Report
            </Button>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}

export function GetStartedPage() {
  return <PortalSelectionView mode="register" />;
}

export function SignInSelectorPage() {
  return <PortalSelectionView mode="login" />;
}
