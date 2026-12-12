import { BackendIntegrationPendingError } from "@/services/apiClient";
import type { InstitutionApprovalStatus, User, UserRole } from "@/types/domain";

export interface AuthSession {
  accessToken: string;
  expiresAt: string;
  userId: string;
}

export interface RegisterCredentials {
  fullName: string;
  email: string;
  mobileNumber: string;
  password: string;
  intendedOnboardingRole: "PATIENT" | "DOCTOR" | "INSTITUTION_REP";
}

export interface LoginCredentials {
  email: string;
  password: string;
  mfaCode?: string;
}

export interface DoctorVerificationRecord {
  status: "UNVERIFIED" | "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
  medicalRegistrationNumber?: string;
  registeringCouncil?: string;
}

export interface AuthServiceInterface {
  register(payload: RegisterCredentials): Promise<{ requiresEmailVerification: boolean }>;
  login(payload: LoginCredentials): Promise<AuthSession>;
  verifyEmail(tokenHash: string): Promise<void>;
  requestPasswordRecovery(email: string): Promise<void>;
  resetPassword(newPassword: string): Promise<void>;
  getSession(): Promise<AuthSession | null>;
  logout(): Promise<void>;
  getVerifiedUserProfile(): Promise<User>;
  getServerAuthorizedRole(): Promise<UserRole>;
  getInstitutionApprovalStatus(): Promise<InstitutionApprovalStatus>;
  getDoctorVerificationStatus(): Promise<DoctorVerificationRecord>;
  verifyAdminMfa(totpCode: string): Promise<boolean>;
}

/**
 * Centralized Phase 3 authentication boundary for Supabase Auth + FastAPI RBAC.
 * All roles share a single identity provider and database; role selection in UI
 * is purely an onboarding/navigation choice, never proof of authorization.
 */
export const authService: AuthServiceInterface = {
  async register() {
    throw new BackendIntegrationPendingError("User registration", "Phase 3");
  },
  async login() {
    throw new BackendIntegrationPendingError("User authentication", "Phase 3");
  },
  async verifyEmail() {
    throw new BackendIntegrationPendingError("Email verification", "Phase 3");
  },
  async requestPasswordRecovery() {
    throw new BackendIntegrationPendingError("Password recovery", "Phase 3");
  },
  async resetPassword() {
    throw new BackendIntegrationPendingError("Password reset", "Phase 3");
  },
  async getSession() {
    return null;
  },
  async logout() {
    throw new BackendIntegrationPendingError("Session logout", "Phase 3");
  },
  async getVerifiedUserProfile() {
    throw new BackendIntegrationPendingError(
      "Verified user profile retrieval",
      "Phase 3",
    );
  },
  async getServerAuthorizedRole() {
    throw new BackendIntegrationPendingError("Server-side role authorization", "Phase 3");
  },
  async getInstitutionApprovalStatus() {
    throw new BackendIntegrationPendingError("Institution approval status", "Phase 3");
  },
  async getDoctorVerificationStatus() {
    throw new BackendIntegrationPendingError("Doctor verification status", "Phase 3");
  },
  async verifyAdminMfa() {
    throw new BackendIntegrationPendingError("Administrator MFA verification", "Phase 3");
  },
};
