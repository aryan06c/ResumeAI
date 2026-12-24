import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileText,
  Briefcase,
  Target,
  Sparkles,
  Plus,
  Loader2,
  Database,
  Cpu,
  Clock,
  KanbanSquare,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { formatDate } from "@/lib/utils";
import type { DashboardStats } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .dashboardStats()
      .then(setStats)
      .catch((err) => toast.error(err?.message || "Failed to load dashboard."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  const statCards = [
    {
      label: "Resumes Created",
      value: (stats?.total_resumes ?? 0) + (stats?.total_generated_resumes ?? 0),
      sub: `${stats?.total_resumes ?? 0} uploaded · ${stats?.total_generated_resumes ?? 0} tailored`,
      icon: FileText,
      color: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Job Descriptions",
      value: stats?.total_jds ?? 0,
      sub: `${stats?.total_analyses ?? 0} analyses completed`,
      icon: Briefcase,
      color: "bg-purple-50 text-purple-600",
    },
    {
      label: "Average Match Score",
      value: `${stats?.average_match_score ?? 0}%`,
      sub: "Heuristic ATS-style estimate",
      icon: Target,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Tracked Applications",
      value: stats?.total_applications ?? 0,
      sub: "Active pipeline items",
      icon: KanbanSquare,
      color: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.name?.split(" ")[0] || "there"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload resumes, analyze job descriptions, and generate tailored versions.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/resumes">
            <Button variant="outline">
              <FileText className="h-4 w-4" />
              Upload Resume
            </Button>
          </Link>
          <Link to="/analyze">
            <Button variant="gradient">
              <Plus className="h-4 w-4" />
              Create New Tailored Resume
            </Button>
          </Link>
        </div>
      </div>

      {/* System Status Strip */}
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant={stats?.database_backend === "neon-postgresql" ? "success" : "warning"}>
          <Database className="h-3 w-3" />
          DB: {stats?.database_backend === "neon-postgresql" ? "Neon PostgreSQL" : stats?.database_backend}
        </Badge>
        <Badge variant={stats?.ai_configured ? "purple" : "neutral"}>
          <Cpu className="h-3 w-3" />
          AI Engine: {stats?.ai_configured ? "Gemini API Active" : "Deterministic Local (configure GEMINI_API_KEY)"}
        </Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map(({ label, value, sub, icon: Icon, color }) => (
          <Card key={label}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
                  <p className="mt-1 text-xs text-slate-500">{sub}</p>
                </div>
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Start + Recent Activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-600" />
              Recent Activity
            </CardTitle>
            <CardDescription>Your latest uploads, analyses, and generated resumes</CardDescription>
          </CardHeader>
          <CardContent>
            {stats?.recent_activities?.length ? (
              <div className="divide-y divide-slate-100">
                {stats.recent_activities.map((act, idx) => (
                  <div key={`${act.type}-${act.id}-${idx}`} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                          act.type === "resume"
                            ? "bg-indigo-500"
                            : act.type === "job"
                            ? "bg-purple-500"
                            : act.type === "analysis"
                            ? "bg-emerald-500"
                            : "bg-amber-500"
                        }`}
                      />
                      <span className="text-sm text-slate-800 truncate">{act.title}</span>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {formatDate(act.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-sm text-slate-500">
                No activity yet. Start by uploading a resume and adding a job description.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-600" />
              Quick Workflow
            </CardTitle>
            <CardDescription>Four steps to a tailored resume</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { step: "1", label: "Upload PDF or DOCX resume", to: "/resumes" },
              { step: "2", label: "Input target job description", to: "/jobs" },
              { step: "3", label: "Run match & gap analysis", to: "/analyze" },
              { step: "4", label: "Edit & export PDF/DOCX", to: "/history" },
            ].map((item) => (
              <Link
                key={item.step}
                to={item.to}
                className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/40 transition-colors"
              >
                <span className="h-7 w-7 rounded-lg gradient-bg text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {item.step}
                </span>
                <span className="text-sm font-medium text-slate-700">{item.label}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
