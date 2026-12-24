import React, { useEffect, useState } from "react";
import { Upload, FileText, Trash2, Loader2, Save, CheckCircle2, Edit3 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import { formatDate } from "@/lib/utils";
import type { ResumeRecord, StructuredResumeData } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function ResumesPage() {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selected, setSelected] = useState<ResumeRecord | null>(null);
  const [draft, setDraft] = useState<StructuredResumeData | null>(null);
  const [skillsText, setSkillsText] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const data = await api.listResumes();
      setResumes(data);
      if (data.length && !selected) {
        selectResume(data[0]);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load resumes.");
    } finally {
      setLoading(false);
    }
  };

  const selectResume = (r: ResumeRecord) => {
    setSelected(r);
    const cloned = structuredClone(r.structured_resume_data);
    setDraft(cloned);
    setSkillsText((cloned.skills || []).join(", "));
  };

  useEffect(() => {
    void load();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const rec = await api.uploadResume(file);
      toast.success(`Parsed "${rec.filename}" successfully!`);
      setResumes((prev) => [rec, ...prev]);
      selectResume(rec);
    } catch (err: any) {
      toast.error(err?.message || "Resume upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    if (!selected || !draft) return;
    setSaving(true);
    try {
      const updatedDraft: StructuredResumeData = {
        ...draft,
        skills: skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const updated = await api.updateResume(selected.id, {
        structured_resume_data: updatedDraft,
      });
      setResumes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      selectResume(updated);
      toast.success("Extracted resume information updated.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteResume(id);
      toast.success("Resume deleted.");
      const next = resumes.filter((r) => r.id !== id);
      setResumes(next);
      if (selected?.id === id) {
        if (next.length) selectResume(next[0]);
        else {
          setSelected(null);
          setDraft(null);
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Delete failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Resumes</h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload PDF, DOCX, or TXT resumes and review/correct extracted details.
          </p>
        </div>

        <label className="cursor-pointer">
          <input
            type="file"
            accept=".pdf,.docx,.txt"
            className="hidden"
            onChange={handleUpload}
            disabled={uploading}
          />
          <span className="inline-flex items-center gap-2 h-10 px-4 rounded-lg gradient-bg text-white text-sm font-medium shadow-soft hover:opacity-95 transition">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "Extracting..." : "Upload Resume (PDF / DOCX)"}
          </span>
        </label>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* List */}
          <Card className="lg:col-span-1 h-fit">
            <CardHeader>
              <CardTitle className="text-base">Uploaded Documents ({resumes.length})</CardTitle>
              <CardDescription>Select a resume to inspect & edit</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {resumes.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-500 border-2 border-dashed border-slate-200 rounded-xl p-4">
                  <FileText className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  No resumes uploaded yet. Upload your first PDF or DOCX above.
                </div>
              ) : (
                resumes.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => selectResume(r)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-2 ${
                      selected?.id === r.id
                        ? "border-indigo-400 bg-indigo-50/50 shadow-sm"
                        : "border-slate-200 hover:border-indigo-200"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{r.filename}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="neutral">{r.file_type.toUpperCase()}</Badge>
                        <span className="text-[11px] text-slate-400">{formatDate(r.uploaded_at)}</span>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(r.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete resume"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Inspector / Editor */}
          <Card className="lg:col-span-2">
            {!selected || !draft ? (
              <CardContent className="py-20 text-center text-slate-500">
                <Edit3 className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                Select or upload a resume to verify extracted information.
              </CardContent>
            ) : (
              <>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      {selected.filename}
                    </CardTitle>
                    <CardDescription>Verify and correct any extraction errors below</CardDescription>
                  </div>
                  <Button onClick={handleSave} disabled={saving} variant="default" size="sm">
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    Save Changes
                  </Button>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Full Name</Label>
                      <Input
                        value={draft.personal_info.full_name || ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            personal_info: { ...draft.personal_info, full_name: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Email</Label>
                      <Input
                        value={draft.personal_info.email || ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            personal_info: { ...draft.personal_info, email: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Phone</Label>
                      <Input
                        value={draft.personal_info.phone || ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            personal_info: { ...draft.personal_info, phone: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Location</Label>
                      <Input
                        value={draft.personal_info.location || ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            personal_info: { ...draft.personal_info, location: e.target.value },
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Professional Summary</Label>
                    <Textarea
                      rows={3}
                      value={draft.summary || ""}
                      onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Skills (comma-separated)</Label>
                    <Textarea
                      rows={2}
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="Python, FastAPI, React, PostgreSQL..."
                    />
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3 pt-2">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Experience Entries</p>
                      <p className="text-lg font-bold text-slate-900">{draft.experience?.length || 0}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Education Entries</p>
                      <p className="text-lg font-bold text-slate-900">{draft.education?.length || 0}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Projects Found</p>
                      <p className="text-lg font-bold text-slate-900">{draft.projects?.length || 0}</p>
                    </div>
                  </div>

                  <details className="rounded-xl border border-slate-200 p-3 bg-slate-50/50">
                    <summary className="text-xs font-semibold text-slate-600 cursor-pointer">
                      View Raw Extracted Text
                    </summary>
                    <pre className="mt-3 text-xs text-slate-600 whitespace-pre-wrap max-h-56 overflow-y-auto font-mono">
                      {selected.original_text}
                    </pre>
                  </details>
                </CardContent>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
