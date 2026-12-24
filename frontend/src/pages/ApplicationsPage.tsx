import React, { useEffect, useState } from "react";
import { Plus, Trash2, ExternalLink, Loader2, KanbanSquare } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import type { ApplicationRecord, ApplicationStatus } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const STATUSES: ApplicationStatus[] = ["Saved", "Applied", "Interview", "Offer", "Rejected", "Withdrawn"];

function statusVariant(status: ApplicationStatus) {
  switch (status) {
    case "Offer":
      return "success";
    case "Interview":
      return "purple";
    case "Applied":
      return "default";
    case "Rejected":
    case "Withdrawn":
      return "danger";
    default:
      return "neutral";
  }
}

export function ApplicationsPage() {
  const [apps, setApps] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [appDate, setAppDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<ApplicationStatus>("Saved");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    api
      .listApplications()
      .then(setApps)
      .catch((err) => toast.error(err?.message || "Failed to load applications."))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const rec = await api.createApplication({
        company_name: companyName.trim(),
        job_title: jobTitle.trim(),
        job_url: jobUrl.trim() || undefined,
        application_date: appDate,
        status,
        notes: notes.trim(),
      });
      setApps((prev) => [rec, ...prev]);
      setCompanyName("");
      setJobTitle("");
      setJobUrl("");
      setNotes("");
      toast.success("Application added!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to create application.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: number, nextStatus: ApplicationStatus) => {
    try {
      const updated = await api.updateApplication(id, { status: nextStatus });
      setApps((prev) => prev.map((a) => (a.id === id ? updated : a)));
      toast.success("Status updated.");
    } catch (err: any) {
      toast.error(err?.message || "Update failed.");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteApplication(id);
      setApps((prev) => prev.filter((a) => a.id !== id));
      toast.success("Application deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Delete failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Application Tracker</h1>
        <p className="text-sm text-slate-500 mt-1">
          Track every job you save, apply to, and interview for in one place.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Application</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label>Company *</Label>
                <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required placeholder="Google" />
              </div>
              <div className="space-y-1.5">
                <Label>Job Title *</Label>
                <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required placeholder="Software Engineer" />
              </div>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={appDate} onChange={(e) => setAppDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Job URL (optional)</Label>
                <Input type="url" value={jobUrl} onChange={(e) => setJobUrl(e.target.value)} placeholder="https://..." />
              </div>
              <div className="space-y-1.5">
                <Label>Notes</Label>
                <Textarea rows={1} className="min-h-[40px]" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Recruiter name, referral, follow-up date..." />
              </div>
            </div>
            <Button type="submit" variant="gradient" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add Application
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : apps.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center text-slate-500">
            <KanbanSquare className="h-8 w-8 mx-auto text-slate-300 mb-2" />
            No applications tracked yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {apps.map((app) => (
            <Card key={app.id}>
              <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900">{app.job_title}</h3>
                    <span className="text-slate-400">·</span>
                    <span className="text-sm font-medium text-indigo-700">{app.company_name}</span>
                    <Badge variant={statusVariant(app.status)}>{app.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {app.application_date ? `Applied / Saved: ${app.application_date}` : "No date set"}
                    {app.notes ? ` — ${app.notes}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={app.status}
                    onChange={(e) => void handleStatusChange(app.id, e.target.value as ApplicationStatus)}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  {app.job_url && (
                    <a
                      href={app.job_url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    onClick={() => void handleDelete(app.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
