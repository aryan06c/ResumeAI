import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Wand2,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import { scoreColorClass } from "@/lib/utils";
import type {
  AnalysisRecord,
  JobDescriptionRecord,
  ResumeRecord,
  TemplateName,
} from "@/types";
import { TEMPLATE_OPTIONS } from "@/components/ResumePreview";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/input";

export function AnalyzePage() {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [jobs, setJobs] = useState<JobDescriptionRecord[]>([]);
  const [resumeId, setResumeId] = useState<string>("");
  const [jdId, setJdId] = useState<string>("");
  const [template, setTemplate] = useState<TemplateName>("modern");
  const [analysis, setAnalysis] = useState<AnalysisRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    Promise.all([api.listResumes(), api.listJobs()])
      .then(([rList, jList]) => {
        setResumes(rList);
        setJobs(jList);
        if (rList.length) setResumeId(String(rList[0].id));
        if (jList.length) setJdId(String(jList[0].id));
      })
      .catch((err) => toast.error(err?.message || "Failed to load data."))
      .finally(() => setLoading(false));
  }, []);

  const handleAnalyze = async () => {
    if (!resumeId || !jdId) {
      toast.error("Please select both a resume and a job description.");
      return;
    }
    setComparing(true);
    try {
      const res = await api.compareResumeAndJD(Number(resumeId), Number(jdId));
      setAnalysis(res);
      toast.success("Resume-to-JD analysis completed!");
    } catch (err: any) {
      toast.error(err?.message || "Analysis failed.");
    } finally {
      setComparing(false);
    }
  };

  const handleGenerate = async () => {
    if (!resumeId || !jdId) return;
    setGenerating(true);
    try {
      const gen = await api.generateResume({
        resume_id: Number(resumeId),
        jd_id: Number(jdId),
        template_name: template,
      });
      toast.success("Tailored resume generated & saved to history!");
      navigate(`/editor/${gen.id}`);
    } catch (err: any) {
      toast.error(err?.message || "Resume generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Match & Tailor Studio</h1>
        <p className="text-sm text-slate-500 mt-1">
          Compare a resume against a target job description and generate a factually grounded tailored resume.
        </p>
      </div>

      {/* Selector Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Select Inputs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Source Resume</Label>
              <select
                value={resumeId}
                onChange={(e) => setResumeId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">— Select a resume —</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.filename} ({r.structured_resume_data.skills?.length || 0} skills)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Target Job Description</Label>
              <select
                value={jdId}
                onChange={(e) => setJdId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">— Select a job description —</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.job_title} {j.company_name ? `— ${j.company_name}` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Template for Tailored Resume</Label>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {TEMPLATE_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`p-3 rounded-xl border text-left transition ${
                    template === t.id
                      ? "border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500"
                      : "border-slate-200 hover:border-indigo-200 bg-white"
                  }`}
                >
                  <div className={`h-1.5 w-12 rounded-full bg-gradient-to-r ${t.accent} mb-2`} />
                  <p className="text-xs font-semibold text-slate-900">{t.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{t.description}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={handleAnalyze} disabled={comparing || !resumeId || !jdId} variant="outline">
              {comparing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Run Match Analysis
            </Button>
            <Button onClick={handleGenerate} disabled={generating || !resumeId || !jdId} variant="gradient">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              Generate Tailored Resume
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Analysis Output */}
      {analysis && (
        <div className="space-y-6">
          {/* Score Overview */}
          <Card className="overflow-hidden">
            <div className="h-1.5 w-full gradient-bg" />
            <CardContent className="p-6">
              <div className="grid lg:grid-cols-3 gap-6 items-center">
                <div className="flex items-center gap-5">
                  <div
                    className={`h-24 w-24 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${scoreColorClass(
                      analysis.match_score
                    )}`}
                  >
                    <span className="text-3xl font-extrabold">{Math.round(analysis.match_score)}%</span>
                    <span className="text-[10px] font-semibold uppercase">Match</span>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">ATS-Style Match Estimate</h2>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {analysis.score_breakdown.explanation}
                    </p>
                    <Badge variant="neutral" className="mt-2">
                      Engine: {analysis.analysis_report.engine_mode}
                    </Badge>
                  </div>
                </div>

                <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
                  {[
                    { label: "Skills Match (45%)", val: analysis.score_breakdown.skills_match },
                    { label: "Experience Match (25%)", val: analysis.score_breakdown.experience_match },
                    { label: "Education Match (15%)", val: analysis.score_breakdown.education_match },
                    { label: "Keyword Match (15%)", val: analysis.score_breakdown.keyword_match },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span>{item.label}</span>
                        <span className="font-bold">{item.val}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 transition-all"
                          style={{ width: `${Math.min(100, item.val)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-lg bg-indigo-50/70 border border-indigo-100 p-3 text-xs text-indigo-800">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{analysis.analysis_report.disclaimer}</span>
              </div>
            </CardContent>
          </Card>

          {/* 3-Category Skills Comparison */}
          <div className="grid md:grid-cols-3 gap-5">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Matching Skills ({analysis.matching_skills.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {analysis.matching_skills.length ? (
                  analysis.matching_skills.map((s) => (
                    <Badge key={s} variant="success">{s}</Badge>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No direct matches detected.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                  Related / Transferable ({analysis.related_skills.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {analysis.related_skills.length ? (
                  analysis.related_skills.map((rel, i) => (
                    <div key={i} className="text-xs p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                      <p className="font-semibold text-amber-900">
                        {rel.jd_skill} ← <span className="font-normal">{rel.candidate_skill}</span>
                      </p>
                      <p className="text-amber-700 mt-0.5">{rel.reason}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">None identified.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2 text-rose-700">
                  <XCircle className="h-4 w-4" />
                  Missing Skills ({analysis.missing_skills.length})
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Never added automatically to your resume.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {analysis.missing_skills.length ? (
                  analysis.missing_skills.map((s) => (
                    <Badge key={s} variant="danger">{s}</Badge>
                  ))
                ) : (
                  <p className="text-xs text-emerald-600 font-medium">No major skill gaps detected!</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Integrity & Suggestions + Skills Gap Learning Resources */}
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  Improvement Suggestions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  {analysis.analysis_report.improvement_suggestions.map((s, i) => (
                    <li key={i} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="h-5 w-5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Skills Gap Learning Resources</CardTitle>
                <CardDescription>
                  Close missing skill gaps authentically before listing them on your resume.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {analysis.analysis_report.skills_gap_resources?.length ? (
                  analysis.analysis_report.skills_gap_resources.map((item, i) => (
                    <div key={i} className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.skill}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.importance}</p>
                        <p className="text-xs font-medium text-indigo-600 mt-1">{item.resource}</p>
                      </div>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-100 shrink-0"
                        title="Open learning resource"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">All detected skills are already present!</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
