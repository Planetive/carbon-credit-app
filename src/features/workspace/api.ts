import { BACKEND_URL, getAccessToken } from "@/api/config";

export type IndustryOption = { code: string; label: string };

export type OnboardingQuestion = {
  code: string;
  prompt: string;
  kind: string;
  options: { value: string; label: string }[];
};

export type OnboardingSection = {
  code: string;
  title: string;
  complete: boolean;
  questions: OnboardingQuestion[];
};

export type RecommendationItem = {
  module_code: string;
  name: string;
  status: string;
  recommended: boolean;
  uncertain: boolean;
  authorized: boolean;
  callable: boolean;
  reporting_eligible: boolean;
  availability_label: string;
  reason: string;
  methods: { method_id: string; reportable: boolean; generic_write: boolean }[];
};

export type OnboardingPayload = {
  status: string;
  resume_section: string | null;
  answers: Record<string, unknown>;
  sections: OnboardingSection[];
  recommendations: {
    recommended: RecommendationItem[];
    authorized: RecommendationItem[];
    available_methods: { module_code: string; method_id: string; reportable: boolean; available: boolean }[];
    reportable_methods: { module_code: string; method_id: string; reportable: boolean; available: boolean }[];
    unsupported: RecommendationItem[];
  };
};

export type CapabilityModule = {
  code: string;
  name: string;
  description: string;
  status: string;
  entitled: boolean;
  callable: boolean;
  reporting_eligible: boolean;
  grant_present: boolean;
};

export type Capabilities = {
  organization_id: string;
  access_mode: string;
  customer_type: string | null;
  countries: string[];
  industries: { industry_code: string; is_primary: boolean }[];
  modules: CapabilityModule[];
};

export type FacilityRow = {
  id: string;
  name: string;
  country_code: string | null;
  status: string;
};

async function request<T>(path: string, init: RequestInit = {}, adminKey?: string): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (adminKey) headers.set("X-Admin-Key", adminKey);
  const response = await fetch(`${BACKEND_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export function listIndustries(): Promise<IndustryOption[]> {
  return request("/api/v1/industries");
}

export function getOnboarding(): Promise<OnboardingPayload> {
  return request("/api/v1/organization/onboarding");
}

export function saveOnboarding(
  answers: Record<string, unknown>,
  confirmLegalName = false,
): Promise<OnboardingPayload> {
  return request("/api/v1/organization/onboarding", {
    method: "PUT",
    body: JSON.stringify({ answers, confirm_legal_name: confirmLegalName }),
  });
}

export function getCapabilities(): Promise<Capabilities> {
  return request("/api/v1/workspace/capabilities");
}

export function listFacilities(): Promise<FacilityRow[]> {
  return request("/api/v1/facilities");
}

export function createFacility(name: string, countryCode: string): Promise<FacilityRow> {
  return request("/api/v1/facilities", {
    method: "POST",
    body: JSON.stringify({ name, country_code: countryCode || null, status: "active" }),
  });
}

export function grantModule(organizationId: string, moduleCode: string, adminKey: string, reviewNote: string) {
  return request(
    `/api/v1/platform/organizations/${organizationId}/modules/${moduleCode}`,
    {
      method: "PUT",
      body: JSON.stringify({ enabled: true, review_note: reviewNote }),
    },
    adminKey,
  );
}
