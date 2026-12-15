import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { z } from "zod";
import { useOptionalAuth } from "@/app/useAuth";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/useToast";
import { BackendIntegrationPendingError } from "@/services/apiClient";
import { authService } from "@/services/authService";
import type { PortalKey } from "@/types/api";

export function RoleAuthLayout({
  roleBadge,
  brandHeadline,
  brandDescription,
  highlights,
  icon,
  backTo = "/get-started",
  backLabel = "Back to Portal Selection",
  children,
}: {
  roleBadge: string;
  brandHeadline: string;
  brandDescription: string;
  highlights: readonly string[];
  icon: ReactNode;
  backTo?: string;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#D4DCF0] via-[#E8EDF8] to-cloud px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl items-center justify-between pb-6">
        <BrandLogo variant="compact" to="/" />
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {backLabel}
        </Link>
      </div>

      <main className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Branding & Trust Column */}
        <section className="ps-glass-panel rounded-[2rem] p-6 sm:p-8 lg:col-span-5 lg:sticky lg:top-8">
          <div className="mb-5">
            <BrandLogo variant="full" to="/" className="h-12 sm:h-14" />
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-periwinkle/45 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-navy">
            {icon}
            <span>{roleBadge}</span>
          </div>

          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            {brandHeadline}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-charcoal/80">
            {brandDescription}
          </p>

          <ul className="mt-6 space-y-3 border-t border-navy/10 pt-5 text-xs text-charcoal/80">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 rounded-2xl bg-cloud/85 p-3.5 text-[11px] leading-relaxed text-charcoal/70">
            <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
              <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              Server-Side Authorization Boundary
            </span>
            <p className="mt-1">
              Portal selection is a navigation choice only. Real account verification,
              role enforcement, and session permissions are validated server-side in Phase
              3.
            </p>
          </div>
        </section>

        {/* Right Form Column */}
        <section className="lg:col-span-7">
          <Card className="border-white bg-white/95 shadow-lg">
            <CardContent className="p-6 sm:p-8">{children}</CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

export function PasswordInputField({
  id,
  label,
  error,
  placeholder = "••••••••",
  inputProps,
}: {
  id: string;
  label: string;
  error?: string;
  placeholder?: string;
  inputProps: React.InputHTMLAttributes<HTMLInputElement>;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1.5">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="pr-11"
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-charcoal/60 hover:bg-periwinkle/25 hover:text-navy"
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  mfaCode: z.string().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function RoleLoginForm({
  heading,
  subheading,
  emailLabel = "Email Address",
  emailPlaceholder = "name@example.com",
  forgotPasswordTo,
  registerTo,
  registerLabel = "Create an account",
  backTo = "/sign-in",
  backLabel = "Choose a different portal",
  requireMfa = false,
  portalHint,
  targetDashboardHint,
  extraNotice,
}: {
  heading: string;
  subheading: string;
  emailLabel?: string;
  emailPlaceholder?: string;
  forgotPasswordTo?: string;
  registerTo?: string;
  registerLabel?: string;
  backTo?: string;
  backLabel?: string;
  requireMfa?: boolean;
  portalHint?: PortalKey;
  targetDashboardHint: string;
  extraNotice?: string;
}) {
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { showToast } = useToast();
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    setAuthFeedback(null);
    if (
      requireMfa &&
      values.mfaCode &&
      values.mfaCode.trim().length > 0 &&
      !/^\d{6}$/.test(values.mfaCode.trim())
    ) {
      setFormError("Enter a valid 6-digit authenticator MFA code.");
      return;
    }

    try {
      const session = await authService.login({
        email: values.email,
        password: values.password,
        mfaCode: values.mfaCode,
        expectedPortal: portalHint,
      });
      auth?.setAuthSession(session);
      showToast({
        variant: "success",
        title: `Welcome, ${session.user.full_name}`,
        description: `Signed in cleanly to your ${session.user.portal} workspace.`,
      });
      navigate(session.user.redirect_path || targetDashboardHint, { replace: true });
    } catch (err) {
      if (err instanceof BackendIntegrationPendingError) {
        setAuthFeedback(
          `${err.message} Configure VITE_API_BASE_URL to connect your PramaanSetu backend.`,
        );
        return;
      }
      setFormError(
        err instanceof Error ? err.message : "Unable to sign in with those credentials.",
      );
    }
  };

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-navy">{heading}</h2>
      <p className="mt-1.5 text-sm text-charcoal/75">{subheading}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div>
          <Label htmlFor="role-login-email">{emailLabel}</Label>
          <Input
            id="role-login-email"
            type="email"
            placeholder={emailPlaceholder}
            aria-invalid={Boolean(errors.email)}
            className="mt-1.5"
            {...register("email")}
          />
          {errors.email ? (
            <p role="alert" className="mt-1 text-xs font-medium text-red-700">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <PasswordInputField
          id="role-login-password"
          label="Password"
          error={errors.password?.message}
          inputProps={register("password")}
        />

        {requireMfa ? (
          <div>
            <Label htmlFor="admin-mfa-code">
              Authenticator MFA Code (Optional unless TOTP enrolled)
            </Label>
            <Input
              id="admin-mfa-code"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code if MFA is enrolled"
              className="mt-1.5 font-mono tracking-widest"
              {...register("mfaCode")}
            />
          </div>
        ) : null}

        {forgotPasswordTo ? (
          <div className="flex justify-end text-xs">
            <Link
              to={forgotPasswordTo}
              className="font-semibold text-royal hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{formError}</span>
          </div>
        ) : null}

        {authFeedback ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{authFeedback}</span>
          </div>
        ) : null}

        {extraNotice ? (
          <div className="rounded-2xl border border-navy/10 bg-cloud p-3.5 text-xs text-charcoal/75">
            {extraNotice}
          </div>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Verifying..." : "Sign In"}
        </Button>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-4 text-xs text-charcoal/75">
          <Link to={backTo} className="font-semibold text-navy hover:underline">
            ← {backLabel}
          </Link>
          {registerTo ? (
            <Link to={registerTo} className="font-semibold text-royal hover:underline">
              {registerLabel}
            </Link>
          ) : null}
        </div>
      </form>
    </div>
  );
}

const forgotSchema = z.object({
  email: z.string().email("Enter your registered email address."),
});

export function RoleForgotPasswordForm({
  heading,
  subheading,
  loginTo,
  loginLabel = "Back to Sign In",
}: {
  heading: string;
  subheading: string;
  loginTo: string;
  loginLabel?: string;
}) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    try {
      await authService.requestPasswordRecovery(values.email);
      setStatusMessage(
        `If ${values.email} matches a registered account, password recovery instructions have been dispatched.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Password recovery unavailable.";
      setStatusMessage(msg);
    }
  };

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-navy">{heading}</h2>
      <p className="mt-1.5 text-sm text-charcoal/75">{subheading}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div>
          <Label htmlFor="role-forgot-email">Registered Email Address</Label>
          <Input
            id="role-forgot-email"
            type="email"
            placeholder="name@example.com"
            aria-invalid={Boolean(errors.email)}
            className="mt-1.5"
            {...register("email")}
          />
          {errors.email ? (
            <p role="alert" className="mt-1 text-xs font-medium text-red-700">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        {statusMessage ? (
          <div
            role="status"
            className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            {statusMessage}
          </div>
        ) : null}

        <Button type="submit" variant="royal" className="w-full" disabled={isSubmitting}>
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Send Recovery Link
        </Button>

        <p className="text-center text-xs">
          <Link to={loginTo} className="font-semibold text-royal hover:underline">
            {loginLabel}
          </Link>
        </p>
      </form>
    </div>
  );
}
