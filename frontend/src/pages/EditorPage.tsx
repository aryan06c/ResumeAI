import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Save,
  Download,
  Loader2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  FileDown,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import type { GeneratedResumeRecord, StructuredResumeData, TemplateName } from "@/types";
import { ResumePreview, TEMPLATE_OPTIONS } from "@/components/ResumePreview";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const DEFAULT_ORDER = [
  "summary",
  "skills",
  "experience",
  "projects",
  "education",
  "certifications",
  "achievements",
];

const EMPTY_RESUME: StructuredResumeData = {
  personal_info: {
    full_name: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
  },
  summary: "",
  skills: [],
  experience: [],
  education: [],
  projects: [],
  certifications: [],
  achievements: [],
  section_order: DEFAULT_ORDER,
};

export function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [record, setRecord] = useState<GeneratedResumeRecord | null>(null);
  const [title, setTitle] = useState("Tailored Resume");
  const [template, setTemplate] = useState<TemplateName>("modern");
  const [content, setContent] = useState<StructuredResumeData>(EMPTY_RESUME);
  const [skillsInput, setSkillsInput] = useState("");
  const [certsInput, setCertsInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        let target: GeneratedResumeRecord | null = null;
        if (id) {
          target = await api.getGeneratedResume(Number(id));
        } else {
          const hist = await api.listHistory();
          if (hist.length) {
            target = hist[0];
            navigate(`/editor/${hist[0].id}`, { replace: true });
          }
        }
        if (target) {
          setRecord(target);
          setTitle(target.title);
          setTemplate(target.template_name);
          const merged: StructuredResumeData = {
            ...EMPTY_RESUME,
            ...target.generated_content,
            personal_info: { ...EMPTY_RESUME.personal_info, ...(target.generated_content?.personal_info || {}) },
            section_order: target.generated_content?.section_order?.length
              ? target.generated_content.section_order
              : DEFAULT_ORDER,
          };
          setContent(merged);
          setSkillsInput((merged.skills || []).join(", "));
          setCertsInput((merged.certifications || []).join("\n"));
        }
      } catch (err: any) {
        toast.error(err?.message || "Failed to load resume.");
      } finally {
        setLoading(false);
      }
    };
    void loadData();
  }, [id, navigate]);

  const syncedContent: StructuredResumeData = {
    ...content,
    skills: skillsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    certifications: certsInput
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  };

  const handleSave = async () => {
    if (!record) return;
    setSaving(true);
    try {
      const updated = await api.updateGeneratedResume(record.id, {
        title,
        template_name: template,
        generated_content: syncedContent,
      });
      setRecord(updated);
      toast.success("Resume saved successfully!");
    } catch (err: any) {
      toast.error(err?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (fmt: "pdf" | "docx") => {
    if (!record) return;
    try {
      await handleSave();
      await api.exportFile(record.id, fmt, title);
      toast.success(`Downloaded ${fmt.toUpperCase()} resume!`);
    } catch (err: any) {
      toast.error(err?.message || "Export failed.");
    }
  };

  const moveSection = (sec: string, dir: -1 | 1) => {
    const order = [...(content.section_order || DEFAULT_ORDER)];
    const idx = order.indexOf(sec);
    if (idx === -1) return;
    const swap = idx + dir;
    if (swap < 0 || swap >= order.length) return;
    [order[idx], order[swap]] = [order[swap], order[idx]];
    setContent({ ...content, section_order: order });
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!record) {
    return (
      <div className="text-center py-24 bg-white rounded-2xl border border-slate-200">
        <h2 className="text-xl font-bold text-slate-900">No tailored resume yet</h2>
        <p className="text-sm text-slate-500 mt-2">
          Go to Match & Tailor to generate your first tailored resume.
        </p>
        <Button className="mt-5" variant="gradient" onClick={() => navigate("/analyze")}>
          Go to Match & Tailor
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="flex-1 flex flex-wrap items-center gap-3">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="max-w-xs font-semibold"
          />
          <Badge variant="purple">v{record.version_number}</Badge>
          {content._tailoring_meta?.factuality_check === "passed" && (
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" /> Factuality Guard Passed
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={template}
            onChange={(e) => setTemplate(e.target.value as TemplateName)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            {TEMPLATE_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <Button size="sm" variant="default" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </Button>
          <Button size="sm" variant="outline" onClick={() => void handleExport("pdf")}>
            <Download className="h-3.5 w-3.5" /> PDF
          </Button>
          <Button size="sm" variant="outline" onClick={() => void handleExport("docx")}>
            <FileDown className="h-3.5 w-3.5" /> DOCX
          </Button>
        </div>
      </div>

      {/* Two-Column Editor */}
      <div className="grid xl:grid-cols-2 gap-6 items-start">
        {/* Left: Editable Form */}
        <div className="space-y-4 max-h-[82vh] overflow-y-auto pr-1">
          {/* Section Order */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <Label>Section Order (Reorder Live)</Label>
            <div className="flex flex-wrap gap-2">
              {(content.section_order || DEFAULT_ORDER).map((sec, idx, arr) => (
                <div
                  key={sec}
                  className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs capitalize font-medium text-slate-700"
                >
                  {sec}
                  <button
                    onClick={() => moveSection(sec, -1)}
                    disabled={idx === 0}
                    className="p-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => moveSection(sec, 1)}
                    disabled={idx === arr.length - 1}
                    className="p-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Personal Info */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Personal Information</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {(
                [
                  ["full_name", "Full Name"],
                  ["email", "Email"],
                  ["phone", "Phone"],
                  ["location", "Location"],
                  ["linkedin", "LinkedIn"],
                  ["github", "GitHub"],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1">
                  <Label>{label}</Label>
                  <Input
                    value={content.personal_info[field] || ""}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        personal_info: { ...content.personal_info, [field]: e.target.value },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <Label>Professional Summary</Label>
            <Textarea
              rows={4}
              value={content.summary}
              onChange={(e) => setContent({ ...content, summary: e.target.value })}
            />
          </div>

          {/* Skills */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <Label>Skills (comma-separated)</Label>
            <Textarea
              rows={3}
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
            />
          </div>

          {/* Experience */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Work Experience</h3>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setContent({
                    ...content,
                    experience: [
                      ...content.experience,
                      { role: "", company: "", location: "", duration: "", bullets: [""] },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
            {content.experience.map((exp, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-500">Entry #{idx + 1}</span>
                  <button
                    onClick={() =>
                      setContent({
                        ...content,
                        experience: content.experience.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-500 hover:bg-rose-50 p-1 rounded"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <Input
                    placeholder="Role / Title"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, role: e.target.value };
                      setContent({ ...content, experience: next });
                    }}
                  />
                  <Input
                    placeholder="Company"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, company: e.target.value };
                      setContent({ ...content, experience: next });
                    }}
                  />
                  <Input
                    placeholder="Location"
                    value={exp.location}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, location: e.target.value };
                      setContent({ ...content, experience: next });
                    }}
                  />
                  <Input
                    placeholder="Duration (e.g. 2023 – Present)"
                    value={exp.duration}
                    onChange={(e) => {
                      const next = [...content.experience];
                      next[idx] = { ...exp, duration: e.target.value };
                      setContent({ ...content, experience: next });
                    }}
                  />
                </div>
                <Textarea
                  rows={3}
                  placeholder="One bullet point per line..."
                  value={(exp.bullets || []).join("\n")}
                  onChange={(e) => {
                    const next = [...content.experience];
                    next[idx] = { ...exp, bullets: e.target.value.split("\n") };
                    setContent({ ...content, experience: next });
                  }}
                />
              </div>
            ))}
          </div>

          {/* Education */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Education</h3>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setContent({
                    ...content,
                    education: [...content.education, { degree: "", institution: "", year: "", details: "" }],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
            {content.education.map((edu, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex justify-end">
                  <button
                    onClick={() =>
                      setContent({ ...content, education: content.education.filter((_, i) => i !== idx) })
                    }
                    className="text-rose-500 hover:bg-rose-50 p-1 rounded"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <Input
                    placeholder="Degree"
                    value={edu.degree}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, degree: e.target.value };
                      setContent({ ...content, education: next });
                    }}
                  />
                  <Input
                    placeholder="Institution"
                    value={edu.institution}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, institution: e.target.value };
                      setContent({ ...content, education: next });
                    }}
                  />
                  <Input
                    placeholder="Year"
                    value={edu.year}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, year: e.target.value };
                      setContent({ ...content, education: next });
                    }}
                  />
                  <Input
                    placeholder="Details / GPA"
                    value={edu.details}
                    onChange={(e) => {
                      const next = [...content.education];
                      next[idx] = { ...edu, details: e.target.value };
                      setContent({ ...content, education: next });
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Projects */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Projects</h3>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setContent({
                    ...content,
                    projects: [...content.projects, { name: "", tech_stack: "", description: "", bullets: [] }],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
            {content.projects.map((proj, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex justify-end">
                  <button
                    onClick={() =>
                      setContent({ ...content, projects: content.projects.filter((_, i) => i !== idx) })
                    }
                    className="text-rose-500 hover:bg-rose-50 p-1 rounded"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <Input
                    placeholder="Project Name"
                    value={proj.name}
                    onChange={(e) => {
                      const next = [...content.projects];
                      next[idx] = { ...proj, name: e.target.value };
                      setContent({ ...content, projects: next });
                    }}
                  />
                  <Input
                    placeholder="Tech Stack"
                    value={proj.tech_stack}
                    onChange={(e) => {
                      const next = [...content.projects];
                      next[idx] = { ...proj, tech_stack: e.target.value };
                      setContent({ ...content, projects: next });
                    }}
                  />
                </div>
                <Textarea
                  rows={2}
                  placeholder="Highlights (one per line)"
                  value={(proj.bullets || []).join("\n")}
                  onChange={(e) => {
                    const next = [...content.projects];
                    next[idx] = { ...proj, bullets: e.target.value.split("\n") };
                    setContent({ ...content, projects: next });
                  }}
                />
              </div>
            ))}
          </div>

          {/* Certifications */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <Label>Certifications (one per line)</Label>
            <Textarea
              rows={3}
              value={certsInput}
              onChange={(e) => setCertsInput(e.target.value)}
            />
          </div>
        </div>

        {/* Right: Live Preview */}
        <div className="xl:sticky xl:top-6 max-h-[82vh] overflow-y-auto">
          <ResumePreview data={syncedContent} template={template} />
        </div>
      </div>
    </div>
  );
}
