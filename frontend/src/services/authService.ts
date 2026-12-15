import {
  apiRequest,
  clearStoredSession,
  getStoredAccessToken,
  setStoredSessionTokens,
} from "@/services/apiClient";
import type {
  AuthenticatedUserSummary,
  AuthSessionApiResponse,
  DoctorVerificationStatusApi,
  InstitutionApprovalStatusApi,
  InstitutionTypeApi,
  PortalKey,
} from "@/types/api";

export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number | null;
  user: AuthenticatedUserSummary;
}

export interface RegisterCredentials {
  fullName: string;
  email: string;
  mobileNumber: string;
  password: string;
  intendedOnboardingRole: "PATIENT" | "DOCTOR" | "INSTITUTION_REP";
  medicalRegistrationNumber?: string;
  registeringCouncil?: string;
  specialization?: string;
  affiliatedInstitutionName?: string;
  institutionName?: string;
  institutionType?: InstitutionTypeApi;
  officialEmail?: string;
  institutionContactNumber?: string;
  registrationNumber?: string;
  addressSummary?: string;
  representativeDesignation?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  mfaCode?: string;
  expectedPortal?: PortalKey;
}

export interface DoctorVerificationRecord {
  status: DoctorVerificationStatusApi;
  medicalRegistrationNumber?: string;
  registeringCouncil?: string;
}

function persistAuthResponse(res: AuthSessionApiResponse): void {
  if (res.access_token) {
    setStoredSessionTokens(res.access_token, res.refresh_token, res.user);
  }
}

export const authService = {
  async registerPatient(payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<AuthSessionApiResponse> {
    const res = await apiRequest<AuthSessionApiResponse>(
      "/api/v1/auth/register/patient",
      {
        method: "POST",
        body: JSON.stringify({
          full_name: payload.fullName,
          email: payload.email,
          phone: payload.phone,
          password: payload.password,
        }),
      },
    );
    persistAuthResponse(res);
    return res;
  },

  async registerDoctor(payload: {
    fullName: string;
    email: string;
    phone: string;
    medicalRegistrationNumber: string;
    registeringCouncil: string;
    specialization: string;
    affiliatedInstitutionName?: string;
    password: string;
  }): Promise<AuthSessionApiResponse> {
    const res = await apiRequest<AuthSessionApiResponse>("/api/v1/auth/register/doctor", {
      method: "POST",
      body: JSON.stringify({
        full_name: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        medical_registration_number: payload.medicalRegistrationNumber,
        registering_council: payload.registeringCouncil,
        specialization: payload.specialization,
        affiliated_institution_name: payload.affiliatedInstitutionName || null,
        password: payload.password,
      }),
    });
    persistAuthResponse(res);
    return res;
  },

  async registerInstitution(payload: {
    institutionName: string;
    institutionType: InstitutionTypeApi;
    officialEmail: string;
    contactNumber: string;
    registrationNumber: string;
    addressSummary: string;
    representativeName: string;
    representativeDesignation: string;
    representativeEmail: string;
    representativePhone: string;
    password: string;
  }): Promise<AuthSessionApiResponse> {
    const res = await apiRequest<AuthSessionApiResponse>(
      "/api/v1/auth/register/institution",
      {
        method: "POST",
        body: JSON.stringify({
          institution_name: payload.institutionName,
          institution_type: payload.institutionType,
          official_email: payload.officialEmail,
          contact_number: payload.contactNumber,
          registration_number: payload.registrationNumber,
          address_summary: payload.addressSummary,
          representative_name: payload.representativeName,
          representative_designation: payload.representativeDesignation,
          representative_email: payload.representativeEmail,
          representative_phone: payload.representativePhone,
          password: payload.password,
        }),
      },
    );
    persistAuthResponse(res);
    return res;
  },

  async register(payload: RegisterCredentials): Promise<AuthSessionApiResponse> {
    if (payload.intendedOnboardingRole === "PATIENT") {
      return this.registerPatient({
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.mobileNumber,
        password: payload.password,
      });
    }
    if (payload.intendedOnboardingRole === "DOCTOR") {
      return this.registerDoctor({
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.mobileNumber,
        medicalRegistrationNumber: payload.medicalRegistrationNumber ?? "",
        registeringCouncil: payload.registeringCouncil ?? "",
        specialization: payload.specialization ?? "",
        affiliatedInstitutionName: payload.affiliatedInstitutionName,
        password: payload.password,
      });
    }
    return this.registerInstitution({
      institutionName: payload.institutionName ?? "",
      institutionType: payload.institutionType ?? "HOSPITAL",
      officialEmail: payload.officialEmail ?? payload.email,
      contactNumber: payload.institutionContactNumber ?? payload.mobileNumber,
      registrationNumber: payload.registrationNumber ?? "",
      addressSummary: payload.addressSummary ?? "",
      representativeName: payload.fullName,
      representativeDesignation:
        payload.representativeDesignation ?? "Authorized Representative",
      representativeEmail: payload.email,
      representativePhone: payload.mobileNumber,
      password: payload.password,
    });
  },

  async login(payload: LoginCredentials): Promise<AuthSessionApiResponse> {
    const res = await apiRequest<AuthSessionApiResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
        expected_portal: payload.expectedPortal ?? null,
      }),
    });
    persistAuthResponse(res);
    return res;
  },

  async requestPasswordRecovery(email: string): Promise<void> {
    await apiRequest("/api/v1/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(newPassword: string): Promise<void> {
    void newPassword;
    throw new Error(
      "Password reset callbacks are handled directly via the verification email recovery link.",
    );
  },

  async getSessionUser(): Promise<AuthenticatedUserSummary | null> {
    const token = getStoredAccessToken();
    if (!token) return null;
    try {
      const user = await apiRequest<AuthenticatedUserSummary>("/api/v1/auth/session");
      setStoredSessionTokens(
        getStoredAccessToken(),
        localStorage.getItem("pramaansetu_refresh_token"),
        user,
      );
      return user;
    } catch {
      clearStoredSession();
      return null;
    }
  },

  async logout(): Promise<void> {
    try {
      if (getStoredAccessToken()) {
        await apiRequest("/api/v1/auth/logout", { method: "POST" });
      }
    } catch {
      // Clear local session regardless of network failure
    } finally {
      clearStoredSession();
    }
  },

  async updateProfile(payload: { fullName?: string; phone?: string }): Promise<void> {
    await apiRequest("/api/v1/users/me/profile", {
      method: "PATCH",
      body: JSON.stringify({
        full_name: payload.fullName,
        phone: payload.phone,
      }),
    });
  },

  async getInstitutionApprovalStatus(): Promise<InstitutionApprovalStatusApi> {
    const summary = await apiRequest<AuthenticatedUserSummary>("/api/v1/auth/session");
    return summary.institution?.approval_status ?? "PENDING_REVIEW";
  },

  async getDoctorVerificationStatus(): Promise<DoctorVerificationRecord> {
    const summary = await apiRequest<AuthenticatedUserSummary>("/api/v1/auth/session");
    return {
      status: summary.doctor_profile?.verification_status ?? "PENDING_VERIFICATION",
      medicalRegistrationNumber: summary.doctor_profile?.medical_registration_number,
      registeringCouncil: summary.doctor_profile?.registering_council,
    };
  },
};
