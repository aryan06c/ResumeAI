import React from "react";
import { Mail, Phone, MapPin, Linkedin, Github, Globe } from "lucide-react";
import type { StructuredResumeData, TemplateName } from "@/types";
import { cn } from "@/lib/utils";

interface ResumePreviewProps {
  data: StructuredResumeData;
  template: TemplateName;
  className?: string;
}

const DEFAULT_ORDER = [
  "summary",
  "skills",
  "experience",
  "projects",
  "education",
  "certifications",
  "achievements",
];

export const TEMPLATE_OPTIONS: Array<{
  id: TemplateName;
  name: string;
  description: string;
  accent: string;
}> = [
  {
    id: "modern",
    name: "Modern Professional",
    description: "Indigo accents, skill pills, clean visual hierarchy",
    accent: "from-indigo-600 to-purple-600",
  },
  {
    id: "minimal",
    name: "Minimal ATS-Friendly",
    description: "Monochrome, crisp typography, maximum scannability",
    accent: "from-slate-800 to-slate-600",
  },
  {
    id: "corporate",
    name: "Corporate",
    description: "Centered serif header, navy dividers, executive feel",
    accent: "from-blue-900 to-blue-700",
  },
  {
    id: "technical",
    name: "Technical Resume",
    description: "Monospace tags, compact engineering layout",
    accent: "from-indigo-700 to-teal-700",
  },
];

export function ResumePreview({ data, template, className }: ResumePreviewProps) {
  const pi = data.personal_info || {
    full_name: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
  };
  const order = data.section_order?.length ? data.section_order : DEFAULT_ORDER;

  const isCorporate = template === "corporate";
  const isMinimal = template === "minimal";
  const isTechnical = template === "technical";
  const isModern = template === "modern";

  const headingColor = isCorporate
    ? "text-blue-900 border-blue-900/30"
    : isMinimal
    ? "text-slate-900 border-slate-300"
    : isTechnical
    ? "text-indigo-800 border-teal-600/40"
    : "text-indigo-700 border-indigo-200";

  const renderSection = (sec: string) => {
    switch (sec) {
      case "summary":
        if (!data.summary?.trim()) return null;
        return (
          <section key="summary" className="mb-5">
            <h2
              className={cn(
                "text-xs font-bold uppercase tracking-[0.14em] pb-1 mb-2 border-b",
                headingColor,
                isTechnical && "font-mono"
              )}
            >
              {isTechnical ? "// Summary" : "Professional Summary"}
            </h2>
            <p className="text-[12.5px] leading-relaxed text-slate-700 whitespace-pre-line">
              {data.summary}
            </p>
          </section>
        );

      case "skills":
        if (!data.skills?.length) return null;
        return (
          <section key="skills" className="mb-5">
            <h2
              className={cn(
                "text-xs font-bold uppercase tracking-[0.14em] pb-1 mb-2 border-b",
                headingColor,
                isTechnical && "font-mono"
              )}
            >
              {isTechnical ? "// Technical Stack & Skills" : "Skills"}
            </h2>
            {isModern || isTechnical ? (
              <div className="flex flex-wrap gap-1.5">
                {data.skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className={cn(
                      "px-2 py-0.5 text-[11px] font-medium rounded-md border",
                      isTechnical
                        ? "bg-teal-50/70 text-teal-900 border-teal-200 font-mono"
                        : "bg-indigo-50 text-indigo-700 border-indigo-100"
                    )}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[12.5px] text-slate-700 leading-relaxed">
                {data.skills.join(" • ")}
              </p>
            )}
          </section>
        );

      case "experience":
        if (!data.experience?.length) return null;
        return (
          <section key="experience" className="mb-5">
            <h2
              className={cn(
                "text-xs font-bold uppercase tracking-[0.14em] pb-1 mb-2.5 border-b",
                headingColor,
                isTechnical && "font-mono"
              )}
            >
              {isTechnical ? "// Work Experience" : "Work Experience"}
            </h2>
            <div className="space-y-3.5">
              {data.experience.map((exp, idx) => (
                <div key={idx}>
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <p className="text-[13px] font-semibold text-slate-900">
                      {exp.role || "Role"}
                      {exp.company ? (
                        <span className="font-normal text-slate-600"> — {exp.company}</span>
                      ) : null}
                    </p>
                    <span
                      className={cn(
                        "text-[11px] text-slate-500 whitespace-nowrap",
                        isTechnical && "font-mono"
                      )}
                    >
                      {[exp.location, exp.duration].filter(Boolean).join(" | ")}
                    </span>
                  </div>
                  {exp.bullets?.length > 0 && (
                    <ul className="mt-1.5 space-y-1 list-disc list-outside ml-4 text-[12px] text-slate-700 leading-relaxed">
                      {exp.bullets.map((b, bi) => (
                        <li key={bi}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        );

      case "projects":
        if (!data.projects?.length) return null;
        return (
          <section key="projects" className="mb-5">
            <h2
              className={cn(
                "text-xs font-bold uppercase tracking-[0.14em] pb-1 mb-2.5 border-b",
                headingColor,
                isTechnical && "font-mono"
              )}
            >
              {isTechnical ? "// Projects" : "Projects"}
            </h2>
            <div className="space-y-3">
              {data.projects.map((proj, idx) => (
                <div key={idx}>
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <p className="text-[13px] font-semibold text-slate-900">{proj.name || "Project"}</p>
                    {proj.tech_stack && (
                      <span
                        className={cn(
                          "text-[11px] text-indigo-600 font-medium",
                          isMinimal && "text-slate-600",
                          isTechnical && "font-mono text-teal-700"
                        )}
                      >
                        {proj.tech_stack}
                      </span>
                    )}
                  </div>
                  {proj.description && (
                    <p className="text-[12px] text-slate-600 mt-0.5">{proj.description}</p>
                  )}
                  {proj.bullets?.length > 0 && (
                    <ul className="mt-1 space-y-0.5 list-disc list-outside ml-4 text-[12px] text-slate-700">
                      {proj.bullets.map((b, bi) => (
                        <li key={bi}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        );

      case "education":
        if (!data.education?.length) return null;
        return (
          <section key="education" className="mb-5">
            <h2
              className={cn(
                "text-xs font-bold uppercase tracking-[0.14em] pb-1 mb-2.5 border-b",
                headingColor,
                isTechnical && "font-mono"
              )}
            >
              {isTechnical ? "// Education" : "Education"}
            </h2>
            <div className="space-y-2">
              {data.education.map((edu, idx) => (
                <div key={idx} className="flex items-baseline justify-between gap-2 flex-wrap">
                  <div>
                    <p className="text-[13px] font-semibold text-slate-900">
                      {edu.degree || "Degree"}
                    </p>
                    <p className="text-[12px] text-slate-600">
                      {[edu.institution, edu.details].filter(Boolean).join(" • ")}
                    </p>
                  </div>
                  <span className={cn("text-[11px] text-slate-500", isTechnical && "font-mono")}>
                    {edu.year}
                  </span>
                </div>
              ))}
            </div>
          </section>
        );

      case "certifications":
        if (!data.certifications?.length) return null;
        return (
          <section key="certifications" className="mb-5">
            <h2
              className={cn(
                "text-xs font-bold uppercase tracking-[0.14em] pb-1 mb-2 border-b",
                headingColor,
                isTechnical && "font-mono"
              )}
            >
              {isTechnical ? "// Certifications" : "Certifications"}
            </h2>
            <ul className="space-y-1 list-disc list-outside ml-4 text-[12px] text-slate-700">
              {data.certifications.map((cert, idx) => (
                <li key={idx}>{cert}</li>
              ))}
            </ul>
          </section>
        );

      case "achievements":
        if (!data.achievements?.length) return null;
        return (
          <section key="achievements" className="mb-2">
            <h2
              className={cn(
                "text-xs font-bold uppercase tracking-[0.14em] pb-1 mb-2 border-b",
                headingColor,
                isTechnical && "font-mono"
              )}
            >
              {isTechnical ? "// Achievements" : "Achievements"}
            </h2>
            <ul className="space-y-1 list-disc list-outside ml-4 text-[12px] text-slate-700">
              {data.achievements.map((ach, idx) => (
                <li key={idx}>{ach}</li>
              ))}
            </ul>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div
      className={cn(
        "bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden text-slate-900",
        isCorporate ? "font-serif" : "font-sans",
        className
      )}
    >
      {/* Top accent strip for Modern & Technical */}
      {isModern && <div className="h-2 w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-500" />}
      {isTechnical && <div className="h-1.5 w-full bg-gradient-to-r from-indigo-700 to-teal-600" />}
      {isCorporate && <div className="h-2 w-full bg-blue-900" />}

      <div className="p-8 md:p-9">
        <header
          className={cn(
            "pb-4 mb-5 border-b",
            isCorporate ? "text-center border-blue-900/25" : "border-slate-200"
          )}
        >
          <h1
            className={cn(
              "text-2xl font-bold tracking-tight",
              isCorporate ? "text-blue-950" : isMinimal ? "text-slate-900" : "text-indigo-700",
              isTechnical && "font-mono text-xl"
            )}
          >
            {pi.full_name || "Your Full Name"}
          </h1>

          <div
            className={cn(
              "mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-slate-600",
              isCorporate && "justify-center"
            )}
          >
            {pi.email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3 text-slate-400" />
                {pi.email}
              </span>
            )}
            {pi.phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3 text-slate-400" />
                {pi.phone}
              </span>
            )}
            {pi.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-slate-400" />
                {pi.location}
              </span>
            )}
            {pi.linkedin && (
              <span className="inline-flex items-center gap-1">
                <Linkedin className="h-3 w-3 text-slate-400" />
                {pi.linkedin}
              </span>
            )}
            {pi.github && (
              <span className="inline-flex items-center gap-1">
                <Github className="h-3 w-3 text-slate-400" />
                {pi.github}
              </span>
            )}
            {pi.portfolio && (
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3 w-3 text-slate-400" />
                {pi.portfolio}
              </span>
            )}
          </div>
        </header>

        {order.map((sec) => renderSection(sec))}
      </div>
    </div>
  );
}
