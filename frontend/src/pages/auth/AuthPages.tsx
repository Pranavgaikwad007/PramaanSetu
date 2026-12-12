import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";
import { AuthShell } from "@/components/shared/AuthShell";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/useToast";
import { PasswordInputField } from "@/pages/auth/RoleAuthComponents";
import { authService } from "@/services/authService";

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

/**
 * Shared callback pages retained for Supabase Auth email verification
 * and password recovery redirect links (Phase 3).
 */
export function ResetPasswordPage() {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    try {
      await authService.resetPassword(values.password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Password reset requires Phase 3.";
      setStatusMsg(msg);
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Complete your password recovery via Supabase Auth callback."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <PasswordInputField
          id="reset-pw"
          label="New Password"
          error={errors.password?.message}
          inputProps={register("password")}
        />
        <PasswordInputField
          id="reset-pw-confirm"
          label="Confirm New Password"
          error={errors.confirmPassword?.message}
          inputProps={register("confirmPassword")}
        />
        {statusMsg ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            {statusMsg}
          </div>
        ) : null}
        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={isSubmitting}
        >
          Update Password
        </Button>
        <p className="text-center text-xs">
          <Link to="/sign-in" className="font-semibold text-royal hover:underline">
            Return to Portal Sign In
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const { showToast } = useToast();

  return (
    <AuthShell
      title="Verify your email address"
      subtitle="Mandatory email verification confirms your contact address before portal sign-in."
    >
      <div className="space-y-5 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-periwinkle/35 text-royal">
          <MailCheck className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="text-sm text-charcoal/80">
          Once Phase 3 Supabase Auth is connected, a verification email will be dispatched
          to your inbox. Note that doctors and healthcare institutions also require
          professional/institutional verification before privileged actions.
        </p>
        <div className="flex flex-col gap-2.5">
          <Button
            variant="royal"
            onClick={() =>
              showToast({
                variant: "info",
                title: "Email dispatch requires Phase 3 backend",
                description: "Resend verification email will connect to Supabase Auth.",
              })
            }
          >
            Resend Verification Email
          </Button>
          <Link to="/sign-in">
            <Button variant="outline" className="w-full">
              Continue to Portal Sign In
            </Button>
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
