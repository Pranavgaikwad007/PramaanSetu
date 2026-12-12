import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label, Textarea } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/useToast";
import { DEV_SHARING_GRANTS } from "@/fixtures/devFixtures";
import { formatDateTime } from "@/lib/fileValidation";
import { IS_DEV_FIXTURE_MODE } from "@/services/pramaanService";

export function AboutPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-teal">
          About PramaanSetu
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy sm:text-4xl">
          Bridging healthcare institutions, patients, and verifiable trust.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-charcoal/80">
          PramaanSetu combines private off-chain encrypted storage with privacy-preserving
          blockchain commitments. Hospitals and laboratories can anchor proof of
          authenticity for issued reports without ever placing confidential patient
          information on public networks.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Card>
            <CardContent className="p-6">
              <ShieldCheck className="h-6 w-6 text-teal" />
              <h2 className="mt-3 font-display text-lg font-bold text-navy">
                What Verification Proves
              </h2>
              <p className="mt-2 text-sm text-charcoal/75">
                Cryptographic checks verify document integrity (unchanged file bytes) and
                issuer authenticity (authorized healthcare institution at issuance).
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <Lock className="h-6 w-6 text-royal" />
              <h2 className="mt-3 font-display text-lg font-bold text-navy">
                What Remains Private
              </h2>
              <p className="mt-2 text-sm text-charcoal/75">
                Patient identities, contact information, diagnoses, and raw report
                documents remain encrypted off-chain and governed by explicit consent.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  const steps = [
    {
      num: "01",
      title: "Institution Verification & Onboarding",
      desc: "Hospitals and diagnostic labs submit credentials and undergo Super Admin approval before receiving issuance permissions.",
    },
    {
      num: "02",
      title: "Report Encryption & Salted Commitment",
      desc: "Issued reports are encrypted off-chain (AES-256-GCM) while a salted SHA-256 commitment is anchored on-chain.",
    },
    {
      num: "03",
      title: "Patient Vault & Consent Governance",
      desc: "Patients view reports, approve or decline doctor requests, and issue time-limited sharing links with instant revocation.",
    },
    {
      num: "04",
      title: "Zero-PII Public Integrity Verification",
      desc: "Verifiers check Verification IDs, QR codes, or uploaded files to detect tampering, supersession, or revocation.",
    },
  ];
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-bold text-navy sm:text-4xl">
          How PramaanSetu Works
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-charcoal/75 sm:text-base">
          End-to-end lifecycle from institutional issuance to patient-controlled sharing
          and independent verification.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {steps.map((s) => (
            <Card key={s.num}>
              <CardContent className="p-6">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                  {s.num}
                </span>
                <h2 className="mt-4 font-display text-lg font-bold text-navy">
                  {s.title}
                </h2>
                <p className="mt-2 text-sm text-charcoal/75">{s.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/verify">
            <Button variant="royal">Try Public Verification</Button>
          </Link>
          <Link to="/get-started">
            <Button variant="outline">Get Started</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ForPatientsPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal">
          <Users className="h-4 w-4" />
          For Patients
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy sm:text-4xl">
          Your medical reports, verified and under your control.
        </h1>
        <p className="mt-3 max-w-2xl text-base text-charcoal/75">
          Store lab and diagnostic records privately, inspect verification proofs, and
          decide exactly who can view your reports and for how long.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              title: "Unified Record History",
              desc: "Track report versions, issuer details, and correction notes clearly.",
            },
            {
              title: "Explicit Doctor Approvals",
              desc: "Approve or reject clinician access requests with clear purpose & duration.",
            },
            {
              title: "One-Click Revocation",
              desc: "Revoke active sharing grants or temporary links whenever circumstances change.",
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardContent className="p-6">
                <CheckCircle2 className="h-5 w-5 text-teal" />
                <h2 className="mt-3 font-display text-base font-bold text-navy">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm text-charcoal/75">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/patient/register">
            <Button variant="primary">Register as Patient</Button>
          </Link>
          <Link to="/patient/login">
            <Button variant="outline">Patient Sign In</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ForProvidersPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-royal">
          <Building2 className="h-4 w-4" />
          For Healthcare Providers
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy sm:text-4xl">
          Trusted issuance for hospitals, labs, and clinicians.
        </h1>
        <p className="mt-3 max-w-2xl text-base text-charcoal/75">
          Hospitals and diagnostic laboratories undergo administrative review before
          anchoring reports. Doctors access records only when patients grant consent.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          <Card>
            <CardContent className="p-6">
              <Building2 className="h-6 w-6 text-royal" />
              <h2 className="mt-3 font-display text-lg font-bold text-navy">
                Hospitals & Diagnostic Labs
              </h2>
              <p className="mt-2 text-sm text-charcoal/75">
                Issue PDF/image reports, track blockchain confirmation status, manage
                correction versions, and revoke compromised reports.
              </p>
              <Link to="/institution/register" className="mt-4 inline-block">
                <Button variant="royal" size="sm">
                  Start Institution Onboarding
                </Button>
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <Stethoscope className="h-6 w-6 text-teal" />
              <h2 className="mt-3 font-display text-lg font-bold text-navy">
                Doctors & Specialists
              </h2>
              <p className="mt-2 text-sm text-charcoal/75">
                Submit purpose-scoped access requests, inspect authorized reports with
                clear expiration indicators, and verify report provenance.
              </p>
              <Link to="/doctor/register" className="mt-4 inline-block">
                <Button variant="outline" size="sm">
                  Register Clinician Account
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    showToast({
      variant: "info",
      title: "Contact submission requires backend integration",
      description:
        "No external email relay is configured in Phase 1. Support channels will be connected in Phase 8/10.",
    });
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-bold text-navy">Contact PramaanSetu</h1>
        <p className="mt-2 text-sm text-charcoal/75">
          Questions regarding healthcare institution onboarding or technical integration.
          Do not submit real patient medical information through this inquiry form.
        </p>
        <Card className="mt-6">
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="contact-name">Your Name</Label>
                <Input
                  id="contact-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="contact-email">Email Address</Label>
                <Input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="contact-msg">Message</Label>
                <Textarea
                  id="contact-msg"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  className="mt-1.5"
                />
              </div>
              <Button type="submit" variant="primary">
                <Mail className="h-4 w-4" />
                Send Inquiry
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </PublicLayout>
  );
}

export function PrivacyPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>Preliminary Legal Notice:</strong> This privacy summary reflects the
          intended Phase 1–10 system architecture and requires formal legal and healthcare
          regulatory review prior to production launch.
        </div>
        <h1 className="font-display text-3xl font-bold text-navy">Privacy Information</h1>
        <div className="mt-6 space-y-5 text-sm leading-relaxed text-charcoal/80">
          <p>
            PramaanSetu is architected to minimize data exposure. Confidential medical
            files are planned to be stored encrypted off-chain in private storage, never
            on public blockchain ledgers.
          </p>
          <p>
            Public verification endpoints return only non-identifying verification
            metadata (report lifecycle status, issuing institution name, and cryptographic
            commitment references).
          </p>
          <p>
            PramaanSetu does not claim formal HIPAA, GDPR, or regional healthcare
            certification prior to independent compliance audit.
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function TermsPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>Preliminary Terms Notice:</strong> These terms are preliminary
          architecture placeholders and require legal review before production deployment.
        </div>
        <h1 className="font-display text-3xl font-bold text-navy">Terms of Use</h1>
        <div className="mt-6 space-y-5 text-sm leading-relaxed text-charcoal/80">
          <p>
            PramaanSetu provides cryptographic verification of medical document integrity
            and authorized issuer provenance. It does not provide medical advice,
            diagnosis, or certification of clinical accuracy.
          </p>
          <p>
            Issuing institutions remain solely responsible for the clinical accuracy and
            lawful issuance of medical records. Patients retain responsibility for
            managing sharing permissions and verifying authorized recipients.
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ShareTokenPage() {
  const { token } = useParams();
  const { showToast } = useToast();
  const matchedGrant = IS_DEV_FIXTURE_MODE
    ? DEV_SHARING_GRANTS.find((g) => g.shareToken === token)
    : undefined;

  return (
    <PublicLayout atmosphericBg>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Shared Medical Report Link</CardTitle>
              {matchedGrant ? <StatusBadge status={matchedGrant.status} /> : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {matchedGrant ? (
              <>
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
                  Development Fixture Share Link: Server-side token authorization and
                  decrypted streaming will be implemented in Phases 4 & 7.
                </div>
                <div className="space-y-2 text-sm">
                  <p>
                    <strong className="text-navy">Report:</strong>{" "}
                    {matchedGrant.reportTitle}
                  </p>
                  <p>
                    <strong className="text-navy">Verification ID:</strong>{" "}
                    <span className="font-mono">{matchedGrant.verificationId}</span>
                  </p>
                  <p>
                    <strong className="text-navy">Purpose:</strong> {matchedGrant.purpose}
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-charcoal/70">
                    <Clock className="h-3.5 w-3.5" />
                    Expires {formatDateTime(matchedGrant.expiresAt)} • Views{" "}
                    {matchedGrant.viewCount}
                    {matchedGrant.maxViews ? `/${matchedGrant.maxViews}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Button
                    variant="royal"
                    onClick={() =>
                      showToast({
                        variant: "info",
                        title: "Encrypted download requires Phases 4 & 7 backend",
                        description:
                          "Server-side consent check and AES-256-GCM decryption are pending backend integration.",
                      })
                    }
                  >
                    <FileCheck2 className="h-4 w-4" />
                    Request Decrypted View (Pending Backend)
                  </Button>
                  <Link to={`/verify/${matchedGrant.verificationId}`}>
                    <Button variant="outline">Verify Authenticity</Button>
                  </Link>
                </div>
              </>
            ) : (
              <div className="space-y-3 py-4 text-center">
                <AlertTriangle className="mx-auto h-8 w-8 text-amber-700" />
                <p className="font-display text-lg font-bold text-navy">
                  {IS_DEV_FIXTURE_MODE
                    ? "Share Token Not Found in Development Fixtures"
                    : "Share Link Resolution Pending Backend Integration"}
                </p>
                <p className="text-sm text-charcoal/75">
                  Token <span className="font-mono">{token}</span> cannot be decrypted
                  without Phase 7 server-side sharing authorization.
                </p>
                <Link to="/verify" className="inline-block pt-2">
                  <Button variant="outline">Go to Public Verifier</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PublicLayout>
  );
}

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
        <span className="rounded-full bg-periwinkle/40 px-4 py-1.5 font-display text-sm font-bold text-navy">
          404
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold text-navy">Page not found</h1>
        <p className="mt-2 text-sm text-charcoal/75">
          The requested PramaanSetu route does not exist or has moved.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/">
            <Button variant="primary">Back to Home</Button>
          </Link>
          <Link to="/verify">
            <Button variant="outline">Open Public Verifier</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
