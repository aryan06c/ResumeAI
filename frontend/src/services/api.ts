import type {
  AnalysisRecord,
  ApplicationRecord,
  ApplicationStatus,
  AuthResponse,
  DashboardStats,
  GeneratedResumeRecord,
  JobDescriptionRecord,
  ResumeRecord,
  StructuredResumeData,
  TemplateName,
  User,
} from "@/types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api";

const ACCESS_KEY = "resumeai_access_token";
const REFRESH_KEY = "resumeai_refresh_token";

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function tryRefreshToken(): Promise<boolean> {
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) {
      clearTokens();
      return false;
    }
    const data = (await res.json()) as AuthResponse;
    setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    clearTokens();
    return false;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && retryOn401 && !path.startsWith("/auth/")) {
    const refreshed = await tryRefreshToken();
    if (refreshed) return request<T>(path, options, false);
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (typeof errBody?.detail === "string") detail = errBody.detail;
      else if (Array.isArray(errBody?.detail)) detail = errBody.detail.map((d: any) => d.msg).join(", ");
    } catch {
      // ignore json parse failure
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; database: any; ai: any }>("/health"),

  // Auth
  register: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request<{ message: string }>("/auth/logout", { method: "POST" }),
  me: () => request<User>("/auth/me"),
  deleteAccount: () => request<{ message: string }>("/auth/me", { method: "DELETE" }),

  // Dashboard
  dashboardStats: () => request<DashboardStats>("/dashboard/stats"),

  // Resumes
  uploadResume: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<ResumeRecord>("/resumes/upload", { method: "POST", body: fd });
  },
  listResumes: () => request<ResumeRecord[]>("/resumes"),
  getResume: (id: number) => request<ResumeRecord>(`/resumes/${id}`),
  updateResume: (id: number, payload: { filename?: string; structured_resume_data: StructuredResumeData }) =>
    request<ResumeRecord>(`/resumes/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteResume: (id: number) => request<{ message: string }>(`/resumes/${id}`, { method: "DELETE" }),

  // Jobs
  analyzeJob: (payload: { company_name: string; job_title: string; job_location?: string; jd_text: string }) =>
    request<JobDescriptionRecord>("/jobs/analyze", { method: "POST", body: JSON.stringify(payload) }),
  uploadJob: (file: File, jobTitle: string, companyName: string, jobLocation = "") => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("job_title", jobTitle);
    fd.append("company_name", companyName);
    fd.append("job_location", jobLocation);
    return request<JobDescriptionRecord>("/jobs/upload", { method: "POST", body: fd });
  },
  listJobs: () => request<JobDescriptionRecord[]>("/jobs"),
  getJob: (id: number) => request<JobDescriptionRecord>(`/jobs/${id}`),
  deleteJob: (id: number) => request<{ message: string }>(`/jobs/${id}`, { method: "DELETE" }),

  // Analysis
  compareResumeAndJD: (resumeId: number, jdId: number) =>
    request<AnalysisRecord>("/analysis/compare", {
      method: "POST",
      body: JSON.stringify({ resume_id: resumeId, jd_id: jdId }),
    }),
  listAnalyses: () => request<AnalysisRecord[]>("/analysis"),
  getAnalysis: (id: number) => request<AnalysisRecord>(`/analysis/${id}`),

  // Generated Resumes & History
  generateResume: (payload: {
    resume_id: number;
    jd_id: number;
    template_name: TemplateName;
    title?: string;
    confirmed_additional_info?: string[];
  }) => request<GeneratedResumeRecord>("/resume/generate", { method: "POST", body: JSON.stringify(payload) }),
  getGeneratedResume: (id: number) => request<GeneratedResumeRecord>(`/resume/${id}`),
  updateGeneratedResume: (
    id: number,
    payload: { title?: string; template_name?: TemplateName; generated_content: StructuredResumeData }
  ) => request<GeneratedResumeRecord>(`/resume/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  listHistory: () => request<GeneratedResumeRecord[]>("/history"),
  deleteHistory: (id: number) => request<{ message: string }>(`/history/${id}`, { method: "DELETE" }),

  exportFile: async (id: number, format: "pdf" | "docx", fallbackTitle: string) => {
    const token = getAccessToken();
    const res = await fetch(`${API_BASE}/resume/${id}/export/${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fallbackTitle.replace(/[^a-z0-9_-]+/gi, "_")}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Applications
  listApplications: () => request<ApplicationRecord[]>("/applications"),
  createApplication: (payload: {
    company_name: string;
    job_title: string;
    job_url?: string;
    application_date?: string;
    status: ApplicationStatus;
    notes?: string;
  }) => request<ApplicationRecord>("/applications", { method: "POST", body: JSON.stringify(payload) }),
  updateApplication: (
    id: number,
    payload: Partial<{
      company_name: string;
      job_title: string;
      job_url: string;
      application_date: string;
      status: ApplicationStatus;
      notes: string;
    }>
  ) => request<ApplicationRecord>(`/applications/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteApplication: (id: number) => request<{ message: string }>(`/applications/${id}`, { method: "DELETE" }),
};
