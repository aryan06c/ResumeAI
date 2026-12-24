export type TemplateName = "modern" | "minimal" | "corporate" | "technical";

export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface PersonalInfo {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface ExperienceItem {
  role: string;
  company: string;
  location: string;
  duration: string;
  bullets: string[];
}

export interface EducationItem {
  degree: string;
  institution: string;
  year: string;
  details: string;
}

export interface ProjectItem {
  name: string;
  tech_stack: string;
  description: string;
  bullets: string[];
}

export interface StructuredResumeData {
  personal_info: PersonalInfo;
  summary: string;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  certifications: string[];
  achievements: string[];
  section_order?: string[];
  _tailoring_meta?: {
    engine_mode?: string;
    blocked_unverified_skills?: string[];
    factuality_check?: string;
    missing_skills_excluded?: string[];
  };
}

export interface ResumeRecord {
  id: number;
  user_id: number;
  filename: string;
  file_type: string;
  original_text: string;
  structured_resume_data: StructuredResumeData;
  uploaded_at: string;
  updated_at: string;
}

export interface ExtractedJD {
  job_title: string;
  company_name: string;
  required_skills: string[];
  preferred_skills: string[];
  technical_skills: string[];
  soft_skills: string[];
  experience_requirements: string;
  education_requirements: string[];
  responsibilities: string[];
  keywords: string[];
}

export interface JobDescriptionRecord {
  id: number;
  user_id: number;
  company_name: string;
  job_title: string;
  job_location: string;
  source_filename?: string | null;
  jd_text: string;
  extracted_requirements: ExtractedJD;
  created_at: string;
}

export interface RelatedSkill {
  jd_skill: string;
  candidate_skill: string;
  reason: string;
}

export interface ScoreBreakdown {
  skills_match: number;
  experience_match: number;
  education_match: number;
  keyword_match: number;
  weights: Record<string, number>;
  explanation: string;
}

export interface SkillGapResource {
  skill: string;
  importance: string;
  resource: string;
  url: string;
}

export interface AnalysisRecord {
  id: number;
  user_id: number;
  resume_id: number;
  jd_id: number;
  matching_skills: string[];
  related_skills: RelatedSkill[];
  missing_skills: string[];
  match_score: number;
  score_breakdown: ScoreBreakdown;
  analysis_report: {
    engine_mode: string;
    disclaimer: string;
    relevant_experience: string[];
    relevant_projects: string[];
    keyword_analysis: {
      total_jd_keywords: number;
      matched_keywords: string[];
      missing_keywords: string[];
    };
    improvement_suggestions: string[];
    skills_gap_resources: SkillGapResource[];
  };
  created_at: string;
}

export interface GeneratedResumeRecord {
  id: number;
  user_id: number;
  resume_id: number | null;
  jd_id: number | null;
  title: string;
  generated_content: StructuredResumeData;
  template_name: TemplateName;
  version_number: number;
  created_at: string;
  updated_at: string;
}

export type ApplicationStatus =
  | "Saved"
  | "Applied"
  | "Interview"
  | "Offer"
  | "Rejected"
  | "Withdrawn";

export interface ApplicationRecord {
  id: number;
  user_id: number;
  company_name: string;
  job_title: string;
  job_url?: string | null;
  application_date: string;
  status: ApplicationStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  total_resumes: number;
  total_generated_resumes: number;
  total_jds: number;
  total_analyses: number;
  total_applications: number;
  average_match_score: number;
  recent_activities: Array<{
    type: string;
    title: string;
    timestamp: string;
    id: number;
  }>;
  ai_configured: boolean;
  ai_provider: string;
  database_backend: string;
}
