import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
  Stethoscope,
  Users,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { z } from "zod";
import { useOptionalAuth } from "@/app/useAuth";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { Button } from "@/components/ui/Button";
import { Input, Label, Select, Textarea } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/useToast";
import {
  PasswordInputField,
  RoleAuthLayout,
  RoleForgotPasswordForm,
  RoleLoginForm,
} from "@/pages/auth/RoleAuthComponents";
import { BackendIntegrationPendingError } from "@/services/apiClient";
import { authService } from "@/services/authService";

/* ============================================================================
 * 1. PATIENT AUTHENTICATION & REGISTRATION
 * ========================================================================== */

const patientRegisterSchema = z
  .object({
    fullName: z.string().min(2, "Full name is required."),
    email: z.string().email("Enter a valid email address."),
    mobileNumber: z.string().regex(/^[+\d\s()-]{8,18}$/, "Enter a valid mobile number."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: "Acknowledge the preliminary Terms and Privacy Information.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export function PatientLoginPage() {
  return (
    <RoleAuthLayout
      roleBadge="Patient Portal"
      brandHeadline="Your medical records, verified and under your control."
      brandDescription="Sign in to view diagnostic reports issued by approved institutions, inspect verification proofs, and manage sharing permissions."
      highlights={[
        "Private off-chain storage of encrypted medical reports",
        "Explicit consent approval before clinicians view records",
        "Instant revocation for temporary sharing links",
      ]}
      icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/sign-in"
      backLabel="Back to Portal Sign In"
    >
      <RoleLoginForm
        heading="Patient Sign In"
        subheading="Access your personal medical report vault and consent settings."
        forgotPasswordTo="/patient/forgot-password"
        registerTo="/patient/register"
        registerLabel="Register as Patient"
        targetDashboardHint="/patient/dashboard"
      />
    </RoleAuthLayout>
  );
}

export function PatientRegisterPage() {
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof patientRegisterSchema>>({
    resolver: zodResolver(patientRegisterSchema),
    defaultValues: { acceptTerms: false },
  });

  const onSubmit = async (values: z.infer<typeof patientRegisterSchema>) => {
    setSubmitError(null);
    try {
      const session = await authService.registerPatient({
        fullName: values.fullName,
        email: values.email,
        phone: values.mobileNumber,
        password: values.password,
      });
      auth?.setAuthSession(session);
      if (session.requires_email_verification) {
        showToast({
          variant: "info",
          title: "Confirm your email address",
          description: session.message,
        });
        navigate("/auth/verify-email");
        return;
      }
      showToast({
        variant: "success",
        title: "Patient account created",
        description: session.message,
      });
      navigate(session.user.redirect_path || "/patient/dashboard", { replace: true });
    } catch (err) {
      if (err instanceof BackendIntegrationPendingError) {
        showToast({
          variant: "info",
          title: "Backend API URL not configured",
          description: err.message,
        });
        return;
      }
      const msg =
        err instanceof Error ? err.message : "Unable to register patient account.";
      setSubmitError(msg);
      showToast({
        variant: "error",
        title: "Registration failed",
        description: msg,
      });
    }
  };

  return (
    <RoleAuthLayout
      roleBadge="Patient Registration"
      brandHeadline="Create your personal PramaanSetu vault."
      brandDescription="No medical history or diagnostic records are requested during sign-up. Only basic account details are needed to verify your email."
      highlights={[
        "Mandatory email verification prior to portal activation",
        "No medical history collected during registration",
        "Full sovereignty over doctor access grants",
      ]}
      icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/get-started"
      backLabel="Back to Get Started"
    >
      <h2 className="font-display text-2xl font-bold text-navy">Register as a Patient</h2>
      <p className="mt-1.5 text-sm text-charcoal/75">
        Set up your patient account to receive and securely share verified reports.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div>
          <Label htmlFor="pat-name">Full Name</Label>
          <Input
            id="pat-name"
            placeholder="Full legal name"
            className="mt-1.5"
            {...register("fullName")}
          />
          {errors.fullName ? (
            <p role="alert" className="mt-1 text-xs text-red-700">
              {errors.fullName.message}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="pat-email">Email Address</Label>
            <Input
              id="pat-email"
              type="email"
              placeholder="patient@example.com"
              className="mt-1.5"
              {...register("email")}
            />
            {errors.email ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="pat-mobile">Mobile Number</Label>
            <Input
              id="pat-mobile"
              type="tel"
              placeholder="+91 98XXXXXXXX"
              className="mt-1.5"
              {...register("mobileNumber")}
            />
            {errors.mobileNumber ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.mobileNumber.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PasswordInputField
            id="pat-pw"
            label="Password"
            error={errors.password?.message}
            inputProps={register("password")}
          />
          <PasswordInputField
            id="pat-pw-confirm"
            label="Confirm Password"
            error={errors.confirmPassword?.message}
            inputProps={register("confirmPassword")}
          />
        </div>

        <label className="flex items-start gap-2.5 rounded-xl bg-cloud p-3 text-xs text-charcoal/80">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-navy/30 text-royal"
            {...register("acceptTerms")}
          />
          <span>
            I acknowledge the preliminary{" "}
            <Link to="/terms" className="font-semibold text-royal underline">
              Terms of Use
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="font-semibold text-royal underline">
              Privacy Information
            </Link>
            .
          </span>
        </label>
        {errors.acceptTerms ? (
          <p role="alert" className="text-xs text-red-700">
            {errors.acceptTerms.message}
          </p>
        ) : null}

        {submitError ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
          >
            {submitError}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Creating Account..." : "Create Patient Account"}
        </Button>

        <p className="text-center text-xs text-charcoal/75">
          Already registered?{" "}
          <Link to="/patient/login" className="font-semibold text-royal hover:underline">
            Patient Sign In
          </Link>
        </p>
      </form>
    </RoleAuthLayout>
  );
}

export function PatientForgotPasswordPage() {
  return (
    <RoleAuthLayout
      roleBadge="Patient Account Recovery"
      brandHeadline="Recover access to your Patient Portal."
      brandDescription="Password reset links are verified through Supabase Auth before credentials can be updated."
      highlights={[
        "Time-limited recovery token validation",
        "No medical report data exposed during recovery",
      ]}
      icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/patient/login"
      backLabel="Back to Patient Sign In"
    >
      <RoleForgotPasswordForm
        heading="Patient Password Recovery"
        subheading="Enter the email registered with your patient account."
        loginTo="/patient/login"
        loginLabel="Return to Patient Sign In"
      />
    </RoleAuthLayout>
  );
}

/* ============================================================================
 * 2. DOCTOR AUTHENTICATION, REGISTRATION & PENDING VERIFICATION
 * ========================================================================== */

const doctorRegisterSchema = z
  .object({
    fullName: z.string().min(2, "Full name is required."),
    professionalEmail: z.string().email("Enter a valid professional email address."),
    mobileNumber: z.string().regex(/^[+\d\s()-]{8,18}$/, "Enter a valid mobile number."),
    medicalRegistrationNumber: z
      .string()
      .min(4, "Medical registration number is required."),
    registeringCouncil: z
      .string()
      .min(3, "Registering medical council or authority is required."),
    specialization: z.string().min(2, "Medical specialization is required."),
    affiliatedInstitution: z.string().optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: "Acknowledge the preliminary Terms and Privacy Information.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export function DoctorLoginPage() {
  return (
    <RoleAuthLayout
      roleBadge="Doctor Portal"
      brandHeadline="Clinician access backed by explicit patient consent."
      brandDescription="Sign in to request access to patient diagnostic records, review authorized reports, and verify document authenticity."
      highlights={[
        "Verified medical registration required prior to clinical access",
        "Every report view requires active, unexpired patient consent",
        "Full audit trail on every authorized inspection",
      ]}
      icon={<Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/sign-in"
      backLabel="Back to Portal Sign In"
    >
      <RoleLoginForm
        heading="Doctor Sign In"
        subheading="Sign in with your verified clinician credentials."
        emailLabel="Professional Email Address"
        emailPlaceholder="doctor@clinic.org"
        forgotPasswordTo="/doctor/forgot-password"
        registerTo="/doctor/register"
        registerLabel="Register as Doctor"
        targetDashboardHint="/doctor/dashboard"
      />
    </RoleAuthLayout>
  );
}

export function DoctorRegisterPage() {
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof doctorRegisterSchema>>({
    resolver: zodResolver(doctorRegisterSchema),
    defaultValues: { acceptTerms: false },
  });

  const onSubmit = async (values: z.infer<typeof doctorRegisterSchema>) => {
    setSubmitError(null);
    try {
      const session = await authService.registerDoctor({
        fullName: values.fullName,
        email: values.professionalEmail,
        phone: values.mobileNumber,
        medicalRegistrationNumber: values.medicalRegistrationNumber,
        registeringCouncil: values.registeringCouncil,
        specialization: values.specialization,
        affiliatedInstitutionName: values.affiliatedInstitution,
        password: values.password,
      });
      auth?.setAuthSession(session);
      if (session.requires_email_verification) {
        showToast({
          variant: "info",
          title: "Doctor registration submitted",
          description: session.message,
        });
        navigate("/doctor/pending-verification");
        return;
      }
      showToast({
        variant: "success",
        title: "Doctor onboarding recorded",
        description: session.message,
      });
      navigate(session.user.redirect_path || "/doctor/dashboard", { replace: true });
    } catch (err) {
      if (err instanceof BackendIntegrationPendingError) {
        showToast({
          variant: "info",
          title: "Backend API URL not configured",
          description: err.message,
        });
        return;
      }
      const msg =
        err instanceof Error ? err.message : "Unable to register doctor account.";
      setSubmitError(msg);
      showToast({
        variant: "error",
        title: "Doctor registration failed",
        description: msg,
      });
    }
  };

  return (
    <RoleAuthLayout
      roleBadge="Doctor Registration"
      brandHeadline="Professional credential verification protects patient trust."
      brandDescription="Completing email verification confirms your contact address only. Clinician privileges remain restricted until medical registration details are verified."
      highlights={[
        "Medical registration number & council review required",
        "Email verification alone does not grant patient data access",
        "Scoped access requests require patient approval",
      ]}
      icon={<Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/get-started"
      backLabel="Back to Get Started"
    >
      <h2 className="font-display text-2xl font-bold text-navy">Doctor Registration</h2>
      <p className="mt-1.5 text-sm text-charcoal/75">
        Submit your professional registration details for clinician onboarding.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="doc-name">Full Name</Label>
            <Input
              id="doc-name"
              placeholder="Dr. Full Name"
              className="mt-1.5"
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="doc-email">Professional Email Address</Label>
            <Input
              id="doc-email"
              type="email"
              placeholder="doctor@hospital.org"
              className="mt-1.5"
              {...register("professionalEmail")}
            />
            {errors.professionalEmail ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.professionalEmail.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="doc-mobile">Mobile Number</Label>
            <Input
              id="doc-mobile"
              type="tel"
              placeholder="+91 98XXXXXXXX"
              className="mt-1.5"
              {...register("mobileNumber")}
            />
            {errors.mobileNumber ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.mobileNumber.message}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="doc-spec">Specialization</Label>
            <Input
              id="doc-spec"
              placeholder="e.g. Internal Medicine, Cardiology"
              className="mt-1.5"
              {...register("specialization")}
            />
            {errors.specialization ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.specialization.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="doc-reg-num">Medical Registration Number</Label>
            <Input
              id="doc-reg-num"
              placeholder="Council registration number"
              className="mt-1.5"
              {...register("medicalRegistrationNumber")}
            />
            {errors.medicalRegistrationNumber ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.medicalRegistrationNumber.message}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="doc-council">Registering Medical Council / Authority</Label>
            <Input
              id="doc-council"
              placeholder="e.g. National Medical Commission"
              className="mt-1.5"
              {...register("registeringCouncil")}
            />
            {errors.registeringCouncil ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {errors.registeringCouncil.message}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <Label htmlFor="doc-inst">Affiliated Healthcare Institution (Optional)</Label>
          <Input
            id="doc-inst"
            placeholder="Hospital or clinic name, if applicable"
            className="mt-1.5"
            {...register("affiliatedInstitution")}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PasswordInputField
            id="doc-pw"
            label="Password"
            error={errors.password?.message}
            inputProps={register("password")}
          />
          <PasswordInputField
            id="doc-pw-confirm"
            label="Confirm Password"
            error={errors.confirmPassword?.message}
            inputProps={register("confirmPassword")}
          />
        </div>

        <label className="flex items-start gap-2.5 rounded-xl bg-cloud p-3 text-xs text-charcoal/80">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-navy/30 text-royal"
            {...register("acceptTerms")}
          />
          <span>
            I acknowledge the preliminary{" "}
            <Link to="/terms" className="font-semibold text-royal underline">
              Terms of Use
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="font-semibold text-royal underline">
              Privacy Information
            </Link>
            , and understand credential verification is required before report access.
          </span>
        </label>
        {errors.acceptTerms ? (
          <p role="alert" className="text-xs text-red-700">
            {errors.acceptTerms.message}
          </p>
        ) : null}

        {submitError ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
          >
            {submitError}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Submitting..." : "Submit Doctor Registration"}
        </Button>

        <p className="text-center text-xs text-charcoal/75">
          Already registered?{" "}
          <Link to="/doctor/login" className="font-semibold text-royal hover:underline">
            Doctor Sign In
          </Link>
        </p>
      </form>
    </RoleAuthLayout>
  );
}

export function DoctorForgotPasswordPage() {
  return (
    <RoleAuthLayout
      roleBadge="Doctor Account Recovery"
      brandHeadline="Recover access to your Clinician Portal."
      brandDescription="Reset your password securely through email verification."
      highlights={[
        "Existing patient consent records remain protected",
        "Session revocation enforced on password reset",
      ]}
      icon={<Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/doctor/login"
      backLabel="Back to Doctor Sign In"
    >
      <RoleForgotPasswordForm
        heading="Doctor Password Recovery"
        subheading="Enter your professional email address to request a recovery link."
        loginTo="/doctor/login"
        loginLabel="Return to Doctor Sign In"
      />
    </RoleAuthLayout>
  );
}

export function DoctorPendingVerificationPage() {
  return (
    <RoleAuthLayout
      roleBadge="Verification Pending"
      brandHeadline="Clinician credential verification is required."
      brandDescription="To safeguard patient privacy, PramaanSetu separates email verification from professional medical verification."
      highlights={[
        "Email verification alone does not establish verified doctor status",
        "Unverified doctors cannot request or view private patient reports",
        "Status updates will appear once backend governance completes review",
      ]}
      icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/"
      backLabel="Return to Home"
    >
      <div className="space-y-5 text-center sm:text-left">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]">
            <Clock className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold text-navy">
              Doctor Verification Pending
            </h2>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Status: Unverified / Awaiting Credential Review
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-charcoal/80">
          Your professional registration details have been captured in the frontend
          onboarding flow. In the live system (Phases 3 & 8), your medical registration
          number and registering council must be verified before you can submit patient
          access requests or view private medical reports.
        </p>

        <div className="rounded-2xl border border-navy/10 bg-cloud p-4 text-xs text-charcoal/80">
          <p className="font-semibold text-navy">Access Restrictions While Pending:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Private patient report viewing is disabled.</li>
            <li>Patient consent requests require verified clinician status.</li>
            <li>Public report verification at /verify remains accessible.</li>
          </ul>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/doctor/login">
            <Button variant="primary">Go to Doctor Sign In</Button>
          </Link>
          <Link to="/verify">
            <Button variant="outline">Open Public Verifier</Button>
          </Link>
        </div>
      </div>
    </RoleAuthLayout>
  );
}

/* ============================================================================
 * 3. INSTITUTION AUTHENTICATION & 5-STEP ONBOARDING
 * ========================================================================== */

const instStep1Schema = z.object({
  institutionName: z.string().min(3, "Institution name is required."),
  institutionType: z.enum(["HOSPITAL", "DIAGNOSTIC_LAB"]),
  officialEmail: z.string().email("Enter a valid official email address."),
  contactNumber: z
    .string()
    .regex(/^[+\d\s()-]{8,18}$/, "Enter a valid institutional contact number."),
  registrationNumber: z.string().min(4, "Institution registration number is required."),
  address: z.string().min(8, "Registered facility address is required."),
});

const instStep2Schema = z.object({
  repFullName: z.string().min(2, "Representative full name is required."),
  repDesignation: z.string().min(2, "Representative designation is required."),
  repEmail: z.string().email("Enter a valid representative email address."),
  repContactNumber: z
    .string()
    .regex(/^[+\d\s()-]{8,18}$/, "Enter a valid contact number."),
});

const instStep4Schema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: "Confirm institutional terms and compliance acknowledgement.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const fullInstSchema = instStep1Schema.merge(instStep2Schema).and(instStep4Schema);
type FullInstFormValues = z.infer<typeof fullInstSchema>;

export function InstitutionLoginPage() {
  return (
    <RoleAuthLayout
      roleBadge="Hospital & Lab Portal"
      brandHeadline="Issue tamper-evident medical reports with verified institutional provenance."
      brandDescription="Authorized hospital and diagnostic laboratory staff sign in here to issue encrypted reports and monitor cryptographic registrations."
      highlights={[
        "Administrative approval required prior to report issuance",
        "AES-256-GCM encrypted off-chain storage (Phases 2–4)",
        "On-chain commitment anchoring & version tracking (Phase 5)",
      ]}
      icon={<Building2 className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/sign-in"
      backLabel="Back to Portal Sign In"
    >
      <RoleLoginForm
        heading="Hospital & Laboratory Sign In"
        subheading="Sign in to your approved institution workspace."
        emailLabel="Representative / Institutional Email"
        emailPlaceholder="records@hospital.org"
        forgotPasswordTo="/institution/forgot-password"
        registerTo="/institution/register"
        registerLabel="Onboard an Institution"
        targetDashboardHint="/institution/dashboard"
      />
    </RoleAuthLayout>
  );
}

export function InstitutionRegisterPage() {
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [isSubmittingInst, setIsSubmittingInst] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [regCertificateFile, setRegCertificateFile] = useState<File | null>(null);
  const [licenseDocFile, setLicenseDocFile] = useState<File | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const {
    register,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<FullInstFormValues>({
    resolver: zodResolver(fullInstSchema),
    defaultValues: {
      institutionType: "HOSPITAL",
      acceptTerms: false,
    },
  });

  const handleNext = async () => {
    if (step === 1) {
      const ok = await trigger([
        "institutionName",
        "institutionType",
        "officialEmail",
        "contactNumber",
        "registrationNumber",
        "address",
      ]);
      if (ok) setStep(2);
      return;
    }
    if (step === 2) {
      const ok = await trigger([
        "repFullName",
        "repDesignation",
        "repEmail",
        "repContactNumber",
      ]);
      if (ok) setStep(3);
      return;
    }
    if (step === 3) {
      if (!regCertificateFile || !licenseDocFile) {
        setDocError(
          "Attach both the institution registration certificate and licensing/authorization document.",
        );
        return;
      }
      setDocError(null);
      setStep(4);
      return;
    }
    if (step === 4) {
      const ok = await trigger(["password", "confirmPassword", "acceptTerms"]);
      if (!ok) return;
      const values = getValues();
      setSubmitError(null);
      setIsSubmittingInst(true);
      try {
        const session = await authService.registerInstitution({
          institutionName: values.institutionName,
          institutionType: values.institutionType,
          officialEmail: values.officialEmail,
          contactNumber: values.contactNumber,
          registrationNumber: values.registrationNumber,
          addressSummary: values.address,
          representativeName: values.repFullName,
          representativeDesignation: values.repDesignation,
          representativeEmail: values.repEmail,
          representativePhone: values.repContactNumber,
          password: values.password,
        });
        auth?.setAuthSession(session);
        showToast({
          variant: "success",
          title: "Institution onboarding submitted",
          description: session.message,
        });
        if (!session.requires_email_verification && session.access_token) {
          navigate(session.user.redirect_path || "/institution/dashboard", {
            replace: true,
          });
          return;
        }
        setStep(5);
      } catch (err) {
        if (err instanceof BackendIntegrationPendingError) {
          showToast({
            variant: "info",
            title: "Backend API URL not configured",
            description: err.message,
          });
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to complete institution registration.";
        setSubmitError(msg);
        showToast({
          variant: "error",
          title: "Institution registration failed",
          description: msg,
        });
      } finally {
        setIsSubmittingInst(false);
      }
    }
  };

  const values = getValues();
  const stepNames = [
    "1. Institution",
    "2. Representative",
    "3. Documents",
    "4. Credentials & Review",
    "5. Pending Approval",
  ];

  return (
    <RoleAuthLayout
      roleBadge="Institution Onboarding"
      brandHeadline="Verified issuer onboarding for hospitals & labs."
      brandDescription="Every healthcare institution undergoes administrative review before gaining report issuance and blockchain commitment permissions."
      highlights={[
        "Multi-step accreditation & representative verification",
        "Supporting registration and licensing document capture",
        "No automatic approval — Super Admin review required",
      ]}
      icon={<Building2 className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/get-started"
      backLabel="Back to Get Started"
    >
      <h2 className="font-display text-2xl font-bold text-navy">
        Hospital & Laboratory Onboarding
      </h2>
      <p className="mt-1 text-sm text-charcoal/75">
        Complete all onboarding steps to request issuer verification.
      </p>

      <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stepNames.map((label, idx) => {
          const num = idx + 1;
          const active = step === num;
          const done = step > num;
          return (
            <li
              key={label}
              className={`rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                active
                  ? "border-royal bg-royal text-white"
                  : done
                    ? "border-teal/30 bg-[var(--color-success-bg)] text-teal"
                    : "border-navy/10 bg-cloud text-charcoal/65"
              }`}
            >
              {label}
            </li>
          );
        })}
      </ol>

      <div className="mt-6 space-y-4">
        {step === 1 ? (
          <>
            <h3 className="font-display text-lg font-bold text-navy">
              Step 1: Institution Information
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ob-inst-name">Institution Name</Label>
                <Input
                  id="ob-inst-name"
                  placeholder="Legal hospital or lab name"
                  className="mt-1.5"
                  {...register("institutionName")}
                />
                {errors.institutionName ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.institutionName.message}
                  </p>
                ) : null}
              </div>
              <div>
                <Label htmlFor="ob-inst-type">Institution Type</Label>
                <Select
                  id="ob-inst-type"
                  className="mt-1.5"
                  {...register("institutionType")}
                >
                  <option value="HOSPITAL">Hospital</option>
                  <option value="DIAGNOSTIC_LAB">Diagnostic Laboratory</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ob-inst-email">Official Email Address</Label>
                <Input
                  id="ob-inst-email"
                  type="email"
                  placeholder="compliance@hospital.org"
                  className="mt-1.5"
                  {...register("officialEmail")}
                />
                {errors.officialEmail ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.officialEmail.message}
                  </p>
                ) : null}
              </div>
              <div>
                <Label htmlFor="ob-inst-phone">Contact Number</Label>
                <Input
                  id="ob-inst-phone"
                  type="tel"
                  placeholder="+91 20 XXXXXXXX"
                  className="mt-1.5"
                  {...register("contactNumber")}
                />
                {errors.contactNumber ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.contactNumber.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <Label htmlFor="ob-inst-reg">Institution Registration Number</Label>
              <Input
                id="ob-inst-reg"
                placeholder="Accreditation or clinical establishment number"
                className="mt-1.5"
                {...register("registrationNumber")}
              />
              {errors.registrationNumber ? (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.registrationNumber.message}
                </p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="ob-inst-addr">Address</Label>
              <Textarea
                id="ob-inst-addr"
                placeholder="Full registered facility address"
                className="mt-1.5"
                {...register("address")}
              />
              {errors.address ? (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.address.message}
                </p>
              ) : null}
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h3 className="font-display text-lg font-bold text-navy">
              Step 2: Authorized Representative
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ob-rep-name">Full Name</Label>
                <Input
                  id="ob-rep-name"
                  placeholder="Representative full name"
                  className="mt-1.5"
                  {...register("repFullName")}
                />
                {errors.repFullName ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.repFullName.message}
                  </p>
                ) : null}
              </div>
              <div>
                <Label htmlFor="ob-rep-desig">Designation</Label>
                <Input
                  id="ob-rep-desig"
                  placeholder="e.g. Medical Director, Lab Head"
                  className="mt-1.5"
                  {...register("repDesignation")}
                />
                {errors.repDesignation ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.repDesignation.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ob-rep-email">Representative Email Address</Label>
                <Input
                  id="ob-rep-email"
                  type="email"
                  placeholder="director@hospital.org"
                  className="mt-1.5"
                  {...register("repEmail")}
                />
                {errors.repEmail ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.repEmail.message}
                  </p>
                ) : null}
              </div>
              <div>
                <Label htmlFor="ob-rep-phone">Representative Contact Number</Label>
                <Input
                  id="ob-rep-phone"
                  type="tel"
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1.5"
                  {...register("repContactNumber")}
                />
                {errors.repContactNumber ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.repContactNumber.message}
                  </p>
                ) : null}
              </div>
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <h3 className="font-display text-lg font-bold text-navy">
              Step 3: Supporting Verification Documents
            </h3>
            <div className="space-y-4">
              <div>
                <Label className="mb-1.5">Registration Certificate</Label>
                <FileDropzone
                  file={regCertificateFile}
                  onFileSelected={setRegCertificateFile}
                  label="Upload institutional registration certificate (PDF, PNG, JPEG up to 10 MB)"
                />
              </div>
              <div>
                <Label className="mb-1.5">Licensing or Authorization Documents</Label>
                <FileDropzone
                  file={licenseDocFile}
                  onFileSelected={setLicenseDocFile}
                  label="Upload clinical/laboratory authorization license (PDF, PNG, JPEG up to 10 MB)"
                />
              </div>
              {docError ? (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {docError}
                </p>
              ) : null}
            </div>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <h3 className="font-display text-lg font-bold text-navy">
              Step 4: Account Credentials & Review
            </h3>

            <div className="rounded-2xl bg-cloud p-4 text-xs">
              <p className="font-bold text-navy">Submitted Application Summary</p>
              <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-charcoal/60">Institution</dt>
                  <dd className="font-semibold text-navy">
                    {values.institutionName} ({values.institutionType})
                  </dd>
                </div>
                <div>
                  <dt className="text-charcoal/60">Registration Number</dt>
                  <dd className="font-mono text-navy">{values.registrationNumber}</dd>
                </div>
                <div>
                  <dt className="text-charcoal/60">Representative</dt>
                  <dd className="font-semibold text-navy">
                    {values.repFullName} — {values.repDesignation}
                  </dd>
                </div>
                <div>
                  <dt className="text-charcoal/60">Supporting Documents</dt>
                  <dd className="text-navy">
                    {regCertificateFile?.name}, {licenseDocFile?.name}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PasswordInputField
                id="ob-pw"
                label="Password"
                error={errors.password?.message}
                inputProps={register("password")}
              />
              <PasswordInputField
                id="ob-pw-confirm"
                label="Confirm Password"
                error={errors.confirmPassword?.message}
                inputProps={register("confirmPassword")}
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl bg-cloud p-3 text-xs text-charcoal/80">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-navy/30 text-royal"
                {...register("acceptTerms")}
              />
              <span>
                I acknowledge the preliminary{" "}
                <Link to="/terms" className="font-semibold text-royal underline">
                  Terms of Use
                </Link>{" "}
                and confirm this institution remains unverified until approved by a Super
                Administrator.
              </span>
            </label>
            {errors.acceptTerms ? (
              <p role="alert" className="text-xs text-red-700">
                {errors.acceptTerms.message}
              </p>
            ) : null}
          </>
        ) : null}

        {step === 5 ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]">
                <Clock className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-xl font-bold text-navy">
                  Step 5: Pending Administrator Approval
                </h3>
                <p className="text-xs font-semibold text-amber-800">
                  Institution Status: PENDING_REVIEW (Not Yet Verified)
                </p>
              </div>
            </div>
            <p className="text-sm text-charcoal/80">
              Your onboarding dossier for{" "}
              <strong>{values.institutionName || "your institution"}</strong> is ready for
              Super Administrator review once Phase 3 backend submission is wired. Report
              issuance stays locked until approved and authorized on-chain.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/institution/pending-approval">
                <Button variant="primary" size="sm">
                  View Pending Approval Status
                </Button>
              </Link>
              <Link to="/institution/login">
                <Button variant="outline" size="sm">
                  Institution Sign In
                </Button>
              </Link>
            </div>
          </div>
        ) : null}

        {submitError ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
          >
            {submitError}
          </p>
        ) : null}

        {step < 5 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy/10 pt-5">
            <Button
              variant="outline"
              disabled={step === 1 || isSubmittingInst}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Previous Step
            </Button>
            <Button variant="royal" disabled={isSubmittingInst} onClick={handleNext}>
              {isSubmittingInst
                ? "Submitting..."
                : step === 4
                  ? "Submit Onboarding Application"
                  : "Continue"}
            </Button>
          </div>
        ) : null}
      </div>

      <p className="mt-5 text-center text-xs text-charcoal/75">
        Already approved?{" "}
        <Link
          to="/institution/login"
          className="font-semibold text-royal hover:underline"
        >
          Institution Sign In
        </Link>
      </p>
    </RoleAuthLayout>
  );
}

export function InstitutionForgotPasswordPage() {
  return (
    <RoleAuthLayout
      roleBadge="Institution Recovery"
      brandHeadline="Recover institutional representative access."
      brandDescription="Password recovery links are sent only to verified institutional emails."
      highlights={[
        "Institutional approval state remains unaffected",
        "Audit event logged on credential recovery",
      ]}
      icon={<Building2 className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/institution/login"
      backLabel="Back to Institution Sign In"
    >
      <RoleForgotPasswordForm
        heading="Institution Password Recovery"
        subheading="Enter your registered institutional or representative email."
        loginTo="/institution/login"
        loginLabel="Return to Institution Sign In"
      />
    </RoleAuthLayout>
  );
}

export function InstitutionPendingApprovalPage() {
  return (
    <RoleAuthLayout
      roleBadge="Pending Institutional Approval"
      brandHeadline="Administrative approval protects trusted issuance."
      brandDescription="Hospitals and diagnostic laboratories cannot issue verified reports until Super Administrator review completes."
      highlights={[
        "Accreditation & license documents reviewed before approval",
        "Issuer address authorized on smart contract upon approval",
        "Notification sent once issuance privileges unlock",
      ]}
      icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/"
      backLabel="Return to Home"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]">
            <Clock className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold text-navy">
              Institution Approval Pending
            </h2>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Status: Awaiting Super Administrator Review
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-charcoal/80">
          Your institution has not been automatically verified. Once Super Administrator
          governance confirms your registration certificate and licensing documents
          (Phases 3 & 5), your portal will unlock report issuance.
        </p>

        <div className="rounded-2xl bg-cloud p-4 text-xs text-charcoal/80">
          <p className="flex items-center gap-1.5 font-semibold text-navy">
            <CheckCircle2 className="h-4 w-4 text-teal" />
            Verification Checklist
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Registration number and facility license validation</li>
            <li>Representative identity confirmation</li>
            <li>On-chain issuer authorization upon approval</li>
          </ul>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/institution/login">
            <Button variant="primary">Go to Institution Sign In</Button>
          </Link>
          <Link to="/verify">
            <Button variant="outline">Open Public Verifier</Button>
          </Link>
        </div>
      </div>
    </RoleAuthLayout>
  );
}

/* ============================================================================
 * 4. ADMINISTRATOR LOGIN (NO SELF-REGISTRATION)
 * ========================================================================== */

export function AdminLoginPage() {
  return (
    <RoleAuthLayout
      roleBadge="Platform Governance"
      brandHeadline="Super Administrator Access."
      brandDescription="Restricted governance portal for institutional onboarding reviews, blockchain transaction monitoring, and security audit inspection."
      highlights={[
        "Self-registration is permanently disabled for administrators",
        "Mandatory multi-factor authentication enforced in Phase 3",
        "Administrators do not receive unrestricted access to patient clinical files",
      ]}
      icon={<ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />}
      backTo="/"
      backLabel="Return to Public Site"
    >
      <RoleLoginForm
        heading="Administrator Sign In"
        subheading="Authorized governance operators only. Administrator permissions are enforced server-side via PostgreSQL SUPER_ADMIN role verification."
        emailLabel="Governance Email Address"
        emailPlaceholder="admin@pramaansetu.com"
        backTo="/"
        backLabel="Back to Home"
        requireMfa
        portalHint="admin"
        targetDashboardHint="/admin/dashboard"
        extraNotice="Security Notice: A separate login URL is not a security control. All administrator privileges and RBAC rules are enforced server-side. Provisioned accounts with enrolled TOTP may also enter their 6-digit code."
      />
      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-charcoal/65">
        <Lock className="h-3.5 w-3.5 text-navy" aria-hidden="true" />
        Administrator accounts are provisioned strictly through controlled backend
        governance.
      </p>
    </RoleAuthLayout>
  );
}
