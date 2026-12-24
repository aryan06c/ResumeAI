import React, { useEffect, useState } from "react";
import { Briefcase, Loader2, Trash2, Upload, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import { formatDate } from "@/lib/utils";
import type { JobDescriptionRecord } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function JobsPage() {
  const [jobs, setJobs] = useState<JobDescriptionRecord[]>([]);
  const [selected, setSelected] = useState<JobDescriptionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jdText, setJdText] = useState("");

  useEffect(() => {
    api
      .listJobs()
      .then((data) => {
        setJobs(data);
        if (data.length) setSelected(data[0]);
      })
      .catch((err) => toast.error(err?.message || "Failed to load job descriptions."))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jdText.trim().length < 20) {
      toast.error("Please paste at least 20 characters of job description text.");
      return;
    }
    setSubmitting(true);
    try {
      const rec = await api.analyzeJob({
        company_name: companyName.trim(),
        job_title: jobTitle.trim(),
        job_location: jobLocation.trim(),
        jd_text: jdText.trim(),
      });
      toast.success("Job description analyzed and saved!");
      setJobs((prev) => [rec, ...prev]);
      setSelected(rec);
      setCompanyName("");
      setJobTitle("");
      setJobLocation("");
      setJdText("");
    } catch (err: any) {
      toast.error(err?.message || "Failed to analyze JD.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadJD = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!jobTitle.trim()) {
      toast.error("Enter a Job Title first before uploading a JD document.");
      e.target.value = "";
      return;
    }
    setSubmitting(true);
    try {
      const rec = await api.uploadJob(file, jobTitle.trim(), companyName.trim(), jobLocation.trim());
      toast.success(`Extracted JD from "${file.name}"!`);
      setJobs((prev) => [rec, ...prev]);
      setSelected(rec);
      setCompanyName("");
      setJobTitle("");
      setJobLocation("");
    } catch (err: any) {
      toast.error(err?.message || "JD file upload failed.");
    } finally {
      setSubmitting(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteJob(id);
      const next = jobs.filter((j) => j.id !== id);
      setJobs(next);
      if (selected?.id === id) setSelected(next[0] || null);
      toast.success("Job description deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Delete failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Job Descriptions</h1>
        <p className="text-sm text-slate-500 mt-1">
          Paste or upload a target job description to extract required skills, experience, and keywords.
        </p>
      </div>

      {/* Add JD Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            Add & Extract New Job Description
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmitText} className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="jt">Job Title *</Label>
                <Input
                  id="jt"
                  placeholder="Senior Backend Engineer"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cn">Company Name</Label>
                <Input
                  id="cn"
                  placeholder="Acme Tech"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="jl">Location</Label>
                <Input
                  id="jl"
                  placeholder="Singapore / Remote"
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="jdtext">Job Description Text</Label>
              <Textarea
                id="jdtext"
                rows={5}
                placeholder="Paste the full job description here (requirements, preferred skills, responsibilities)..."
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="submit" variant="gradient" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Extract Requirements
              </Button>
              <label className="cursor-pointer">
                <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={handleUploadJD} />
                <span className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-4 w-4" />
                  Or Upload JD File
                </span>
              </label>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-1 h-fit">
            <CardHeader>
              <CardTitle className="text-base">Saved JDs ({jobs.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {jobs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No job descriptions yet.</p>
              ) : (
                jobs.map((j) => (
                  <div
                    key={j.id}
                    onClick={() => setSelected(j)}
                    className={`p-3.5 rounded-xl border cursor-pointer flex items-start justify-between gap-2 transition ${
                      selected?.id === j.id
                        ? "border-indigo-400 bg-indigo-50/50"
                        : "border-slate-200 hover:border-indigo-200"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{j.job_title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {j.company_name || "Unspecified"} · {formatDate(j.created_at)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(j.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            {!selected ? (
              <CardContent className="py-16 text-center text-slate-500">
                <Briefcase className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                Select a job description to inspect extracted requirements.
              </CardContent>
            ) : (
              <>
                <CardHeader>
                  <CardTitle>{selected.job_title}</CardTitle>
                  <CardDescription>
                    {[selected.company_name, selected.job_location].filter(Boolean).join(" · ") || "Target role"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-xs font-semibold text-slate-500 uppercase">Experience</p>
                      <p className="text-sm font-semibold text-slate-900 mt-1">
                        {selected.extracted_requirements.experience_requirements}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-xs font-semibold text-slate-500 uppercase">Education</p>
                      <p className="text-sm text-slate-800 mt-1">
                        {selected.extracted_requirements.education_requirements?.[0] || "Not specified"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <Label className="block mb-2">Required Technical Skills</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.extracted_requirements.required_skills?.length ? (
                        selected.extracted_requirements.required_skills.map((s) => (
                          <Badge key={s} variant="default">{s}</Badge>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None explicitly detected</span>
                      )}
                    </div>
                  </div>

                  {selected.extracted_requirements.preferred_skills?.length > 0 && (
                    <div>
                      <Label className="block mb-2">Preferred Skills</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {selected.extracted_requirements.preferred_skills.map((s) => (
                          <Badge key={s} variant="purple">{s}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {selected.extracted_requirements.soft_skills?.length > 0 && (
                    <div>
                      <Label className="block mb-2">Soft Skills</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {selected.extracted_requirements.soft_skills.map((s) => (
                          <Badge key={s} variant="neutral">{s}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {selected.extracted_requirements.responsibilities?.length > 0 && (
                    <div>
                      <Label className="block mb-2">Key Responsibilities</Label>
                      <ul className="list-disc ml-5 space-y-1 text-sm text-slate-700">
                        {selected.extracted_requirements.responsibilities.map((resp, i) => (
                          <li key={i}>{resp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
