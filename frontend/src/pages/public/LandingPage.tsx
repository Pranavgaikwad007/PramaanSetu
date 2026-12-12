import { useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSearch,
  FolderLock,
  History,
  Link2,
  Lock,
  QrCode,
  Search,
  Share2,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { Link, useNavigate } from "react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

const SERVICES = [
  {
    title: "Medical Report Verification",
    description:
      "Confirm whether a diagnostic report matches its original cryptographic fingerprint and registered issuing institution.",
    icon: FileSearch,
  },
  {
    title: "Secure Report Sharing",
    description:
      "Share encrypted medical records with specialists or clinics through scoped, revocable consent links.",
    icon: Share2,
  },
  {
    title: "Personal Medical Vault",
    description:
      "Organize verified lab reports, imaging summaries, and version corrections in one patient-controlled portal.",
    icon: FolderLock,
  },
  {
    title: "Blockchain Registration",
    description:
      "Anchor salted SHA-256 commitments on-chain without exposing patient names, diagnoses, or raw files.",
    icon: Link2,
  },
  {
    title: "Trusted Healthcare Issuers",
    description:
      "Hospitals and diagnostic laboratories undergo institutional verification before gaining report issuance rights.",
    icon: Building2,
  },
  {
    title: "QR-Based Verification",
    description:
      "Every issued report carries a non-identifying QR code for immediate integrity and status lookup.",
    icon: QrCode,
  },
  {
    title: "Patient Consent Management",
    description:
      "Approve or reject doctor access requests, set expiration timers, and revoke active permissions anytime.",
    icon: UserCheck,
  },
  {
    title: "Document Integrity Protection",
    description:
      "Detect single-byte alterations, unauthorized edits, superseded versions, and revoked reports reliably.",
    icon: ShieldCheck,
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Healthcare institution issues a report",
    description:
      "An approved hospital or diagnostic laboratory uploads the medical report and generates a privacy-preserving SHA-256 fingerprint.",
  },
  {
    step: "02",
    title: "Document fingerprint is registered on blockchain",
    description:
      "Only the cryptographic commitment, verification ID, and authorized issuer state are anchored on-chain—never patient clinical data.",
  },
  {
    step: "03",
    title: "Patient receives and securely manages the report",
    description:
      "The patient accesses their encrypted record, inspects version history, and controls who can view or download it.",
  },
  {
    step: "04",
    title: "Authorized users verify or access the report",
    description:
      "Doctors view records under time-limited consent, while independent verifiers confirm document integrity and issuer status.",
  },
] as const;

const ECOSYSTEM_ROLES = [
  {
    title: "Patients",
    description:
      "Own your diagnostic history, approve doctor requests, and revoke shared links whenever needed.",
    cta: "Explore Patient Flow",
    to: "/for-patients",
    icon: Users,
  },
  {
    title: "Hospitals & Laboratories",
    description:
      "Complete institutional verification to issue tamper-evident, version-tracked medical reports.",
    cta: "Provider Onboarding",
    to: "/for-providers",
    icon: Building2,
  },
  {
    title: "Doctors",
    description:
      "Request scoped patient consent and inspect verified records within clear authorization windows.",
    cta: "Sign In as Clinician",
    to: "/doctor/login",
    icon: Stethoscope,
  },
  {
    title: "Independent Verifiers",
    description:
      "Verify report authenticity via Verification ID, PDF upload, or QR scan without viewing patient PII.",
    cta: "Open Verification Portal",
    to: "/verify",
    icon: ShieldCheck,
  },
] as const;

const SECURITY_POINTS = [
  {
    title: "Private off-chain medical document storage",
    description:
      "Raw PDFs and clinical metadata remain encrypted off-chain in private storage, never on a public ledger.",
    icon: Lock,
  },
  {
    title: "Blockchain-backed document integrity",
    description:
      "Tampering with even a single character changes the SHA-256 digest and fails commitment verification.",
    icon: FileCheck2,
  },
  {
    title: "Patient-controlled access",
    description:
      "Clinicians and external recipients require explicit patient consent before viewing private report contents.",
    icon: UserCheck,
  },
  {
    title: "Time-limited sharing",
    description:
      "Grants enforce automatic expiry windows and optional view caps, with instant patient revocation.",
    icon: Clock,
  },
  {
    title: "Traceable report issuance",
    description:
      "Version corrections, supersessions, and revocations are recorded transparently with audit trails.",
    icon: History,
  },
] as const;

export function LandingPage() {
  const [quickVerifyId, setQuickVerifyId] = useState("");
  const navigate = useNavigate();

  const handleQuickVerify = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = quickVerifyId.trim();
    if (!cleaned) {
      navigate("/verify");
      return;
    }
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  return (
    <PublicLayout atmosphericBg>
      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-24">
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-1.5 text-xs font-bold tracking-[0.18em] text-teal shadow-xs backdrop-blur-sm">
            VERIFY • SHARE • TRUST
          </p>
          <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-navy sm:text-6xl lg:text-[4.25rem] lg:leading-[1.05]">
            Healthcare built on trust.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-charcoal/80 sm:text-lg">
            Verify medical reports with blockchain-backed authenticity, securely share
            health records, and take control of your healthcare information.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link to="/verify">
              <Button variant="primary" size="lg" className="gap-2">
                Verify a Report
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/get-started">
              <Button variant="outline" size="lg" className="bg-white/90">
                Get Started
              </Button>
            </Link>
          </div>
        </div>

        {/* Signature Healthcare Glass Panel */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="relative mx-auto mt-12 max-w-6xl lg:mt-16"
        >
          {/* Floating ambient circular icon badges around the glass frame */}
          <div
            className="pointer-events-none absolute -left-3 top-14 z-20 hidden h-12 w-12 items-center justify-center rounded-full ps-glass-chip text-navy lg:flex"
            aria-hidden="true"
          >
            <QrCode className="h-5 w-5 text-royal" />
          </div>
          <div
            className="pointer-events-none absolute -right-3 top-24 z-20 hidden h-12 w-12 items-center justify-center rounded-full ps-glass-chip text-teal lg:flex"
            aria-hidden="true"
          >
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div
            className="pointer-events-none absolute -left-2 bottom-10 z-20 hidden h-11 w-11 items-center justify-center rounded-full ps-glass-chip text-teal lg:flex"
            aria-hidden="true"
          >
            <Lock className="h-4 w-4" />
          </div>

          <div className="ps-glass-panel relative overflow-hidden rounded-[2rem] p-5 sm:p-8 lg:p-10">
            {/* Soft blue & navy gradient blur orbs */}
            <div
              className="pointer-events-none absolute -left-16 top-10 h-64 w-64 rounded-full bg-navy/35 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -right-12 -top-12 h-60 w-60 rounded-full bg-royal/25 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute bottom-0 right-1/4 h-48 w-48 rounded-full bg-teal/15 blur-3xl"
              aria-hidden="true"
            />

            {/* Top bar inside the showcase panel */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-navy/8 pb-5">
              <BrandLogo variant="compact" to="" />
              <div className="hidden items-center gap-6 text-xs font-medium text-charcoal/70 md:flex">
                <span>Report Integrity</span>
                <span>Issuer Registry</span>
                <span>Consent Controls</span>
                <span>Audit Trail</span>
              </div>
              <Link to="/verify">
                <Button variant="royal" size="sm">
                  Open Verifier
                </Button>
              </Link>
            </div>

            {/* Central editorial stage + floating interface cards */}
            <div className="relative z-10 py-8 sm:py-12">
              <div className="text-center">
                <p className="font-display text-4xl font-bold tracking-tight text-navy sm:text-6xl lg:text-7xl">
                  Trusted Healthcare
                </p>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3 lg:gap-6">
                {/* Floating Document Integrity Card */}
                <div className="ps-glass-chip rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-periwinkle/45 text-royal">
                      <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[var(--color-success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-teal">
                      SHA-256 Fingerprinted
                    </span>
                  </div>
                  <h2 className="mt-3.5 font-display text-base font-bold text-navy">
                    Document Integrity
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-charcoal/75">
                    Browser and server SHA-256 verification detects unauthorized changes
                    between issued and presented files.
                  </p>
                </div>

                {/* Blockchain Security Information Card */}
                <div className="rounded-2xl bg-navy p-5 text-white shadow-lg">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-periwinkle">
                      <Link2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-teal/35 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Off-Chain PHI
                    </span>
                  </div>
                  <h2 className="mt-3.5 font-display text-base font-bold text-white">
                    Blockchain Security
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-periwinkle/90">
                    Only salted commitments and authorized issuer addresses live
                    on-chain—never patient names or diagnoses.
                  </p>
                </div>

                {/* Privacy & Patient Consent Card */}
                <div className="ps-glass-chip rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-teal">
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-periwinkle/45 px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                      Time-Bound Grants
                    </span>
                  </div>
                  <h2 className="mt-3.5 font-display text-base font-bold text-navy">
                    Privacy & Patient Consent
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-charcoal/75">
                    Patients approve doctor requests, set sharing expiration dates, and
                    revoke access instantaneously.
                  </p>
                </div>
              </div>

              {/* Quick Verification ID Input Pill Bar */}
              <form
                onSubmit={handleQuickVerify}
                className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-full border border-navy/10 bg-white p-2 shadow-md"
              >
                <Search
                  className="ml-3 h-4 w-4 shrink-0 text-charcoal/45"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={quickVerifyId}
                  onChange={(e) => setQuickVerifyId(e.target.value)}
                  placeholder="Enter Verification ID (e.g. PS-DEMO-2026-001)"
                  aria-label="Quick Verification ID lookup"
                  className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm text-navy placeholder:text-charcoal/45 focus:outline-none"
                />
                <Button
                  type="submit"
                  variant="royal"
                  size="sm"
                  className="h-10 shrink-0 px-5"
                  aria-label="Verify report ID"
                >
                  Verify
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </form>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Our Services Section */}
      <section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              Our Services
            </h2>
            <p className="mt-3 text-base text-charcoal/75">
              Purpose-built verification, consent, and institutional trust tools for
              modern healthcare documentation.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <Card
                  key={service.title}
                  className="transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-periwinkle/40 text-royal">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <CheckCircle2 className="h-4 w-4 text-teal/65" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-display text-base font-bold text-navy">
                      {service.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-charcoal/75">
                      {service.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="bg-white/80 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-teal">
                Workflow Architecture
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">
                How PramaanSetu works
              </h2>
            </div>
            <Link to="/how-it-works">
              <Button variant="outline">Read Detailed Workflow</Button>
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-3xl border border-navy/10 bg-cloud/80 p-6"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-navy font-display text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-navy">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal/75">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* User Ecosystem Section */}
      <section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-royal">
              Connected Roles
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              Designed for every healthcare participant
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {ECOSYSTEM_ROLES.map((role) => {
              const Icon = role.icon;
              return (
                <Card key={role.title} className="flex flex-col">
                  <CardContent className="flex flex-1 flex-col p-6">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-periwinkle/35 text-navy">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-display text-lg font-bold text-navy">
                      {role.title}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-charcoal/75">
                      {role.description}
                    </p>
                    <Link
                      to={role.to}
                      className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:underline"
                    >
                      {role.cta}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Security and Privacy Section */}
      <section className="px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-[2rem] bg-navy p-8 text-white sm:p-12">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-periwinkle">
                Security & Privacy Architecture
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Cryptographic trust without public data exposure
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-periwinkle/85">
                PramaanSetu separates private encrypted medical file storage from public
                blockchain verification proofs. Cryptographic verification validates
                document integrity and issuer authorization—not clinical diagnostic
                accuracy.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to="/verify">
                  <Button variant="royal">Try Public Verifier</Button>
                </Link>
                <Link to="/privacy">
                  <Button
                    variant="outline"
                    className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                  >
                    Privacy Overview
                  </Button>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {SECURITY_POINTS.map((point) => {
                const Icon = point.icon;
                return (
                  <div
                    key={point.title}
                    className="rounded-2xl border border-white/12 bg-white/8 p-5"
                  >
                    <Icon className="h-5 w-5 text-periwinkle" aria-hidden="true" />
                    <h3 className="mt-3 font-display text-base font-semibold text-white">
                      {point.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-periwinkle/80">
                      {point.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
