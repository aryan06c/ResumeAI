import React from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  FileUp,
  Target,
  ShieldCheck,
  Download,
  Layers,
  ArrowRight,
  CheckCircle2,
  BarChart3,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const FEATURES = [
  {
    icon: FileUp,
    title: "Smart PDF & DOCX Parsing",
    description:
      "Upload your resume and instantly extract summary, skills, work history, education, projects, and certifications.",
  },
  {
    icon: Target,
    title: "Transparent Match Scoring",
    description:
      "See exactly how skills, experience, education, and keywords contribute to your ATS-style match estimate.",
  },
  {
    icon: ShieldCheck,
    title: "Zero-Fabrication AI Guard",
    description:
      "ResumeAI never invents skills, degrees, or metrics. Missing skills stay in your gap report until you actually learn them.",
  },
  {
    icon: Layers,
    title: "4 Designer Templates",
    description:
      "Switch live between Modern Professional, Minimal ATS-Friendly, Corporate, and Technical Resume layouts.",
  },
  {
    icon: Download,
    title: "Crisp PDF & DOCX Exports",
    description:
      "Download pixel-clean PDF and editable Word documents that faithfully preserve formatting and section order.",
  },
  {
    icon: BookOpen,
    title: "Skills Gap Guidance",
    description:
      "Discover why missing skills matter for a role and get curated learning resources to close the gap genuinely.",
  },
];

const STEPS = [
  { num: "01", title: "Upload Resume", desc: "Drop your PDF, DOCX, or TXT resume and verify the parsed sections." },
  { num: "02", title: "Add Job Description", desc: "Paste or upload the target role to extract required & preferred skills." },
  { num: "03", title: "Analyze & Tailor", desc: "Inspect matching, transferable, and missing skills with honest scoring." },
  { num: "04", title: "Edit & Export", desc: "Refine in our live two-column editor and download PDF or DOCX." },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Nav */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl gradient-bg flex items-center justify-center shadow-soft">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">
              Resume<span className="gradient-text">AI</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-indigo-600 transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-indigo-600 transition-colors">
              How It Works
            </a>
            <a href="#templates" className="hover:text-indigo-600 transition-colors">
              Templates
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard">
                <Button variant="gradient" size="sm">
                  Go to Dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Log In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="gradient" size="sm">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="hero-grid pt-20 pb-24 border-b border-slate-100">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-7">
            <Sparkles className="h-3.5 w-3.5" />
            Factually Honest AI Resume Tailoring Platform
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
            Tailor Every Resume to the{" "}
            <span className="gradient-text">Exact Role</span> — Without Fabricating Skills
          </h1>
          <p className="mt-6 text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Upload your resume, compare it transparently against any job description, discover real
            skill gaps, and export beautifully formatted PDF or DOCX resumes in minutes.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to={user ? "/dashboard" : "/register"}>
              <Button variant="gradient" size="lg">
                Start Tailoring Free <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#how-it-works">
              <Button variant="outline" size="lg">
                See How It Works
              </Button>
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No invented experience
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              PDF & DOCX export
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Private encrypted storage
            </span>
          </div>

          {/* Preview mockup card */}
          <div className="mt-16 rounded-2xl border border-slate-200 bg-white shadow-glow p-5 sm:p-8 text-left">
            <div className="grid md:grid-cols-3 gap-6 items-center">
              <div className="md:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                      Live Tailoring Preview
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">
                      Full-Stack Engineer Match Report
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold">
                    86% Match
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {["React", "TypeScript", "FastAPI", "PostgreSQL", "REST APIs"].map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                    >
                      ✓ {s}
                    </span>
                  ))}
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                    ~ Docker (related)
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                    ! Kubernetes (gap)
                  </span>
                </div>
              </div>
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <BarChart3 className="h-4 w-4 text-indigo-600" />
                  Score Breakdown (Heuristic)
                </div>
                {[
                  { label: "Skills", val: 84 },
                  { label: "Experience", val: 90 },
                  { label: "Education", val: 88 },
                  { label: "Keywords", val: 82 },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>{bar.label}</span>
                      <span className="font-semibold">{bar.val}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-purple-600"
                        style={{ width: `${bar.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 max-w-7xl mx-auto px-5 sm:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
            Platform Features
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
            Everything you need to apply with confidence
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="group p-6 rounded-2xl border border-slate-200/80 bg-white shadow-card hover:shadow-glow hover:border-indigo-200 transition-all"
            >
              <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 bg-slate-50/80 border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-purple-600">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              Four simple steps from draft to tailored resume
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((s) => (
              <div key={s.num} className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
                <span className="text-3xl font-extrabold gradient-text">{s.num}</span>
                <h3 className="mt-3 text-base font-bold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Templates */}
      <section id="templates" className="py-24 max-w-7xl mx-auto px-5 sm:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
            Resume Templates
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
            Clean, recruiter-ready layouts
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { name: "Modern Professional", desc: "Indigo accents & visual hierarchy", bar: "from-indigo-600 to-purple-600" },
            { name: "Minimal ATS-Friendly", desc: "Crisp monochrome readability", bar: "from-slate-800 to-slate-600" },
            { name: "Corporate", desc: "Executive serif & navy dividers", bar: "from-blue-900 to-blue-700" },
            { name: "Technical Resume", desc: "Monospace skill badges & clarity", bar: "from-indigo-700 to-teal-600" },
          ].map((t) => (
            <div key={t.name} className="rounded-2xl border border-slate-200 overflow-hidden shadow-card">
              <div className={`h-2.5 bg-gradient-to-r ${t.bar}`} />
              <div className="p-5 bg-white space-y-2">
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="h-2 w-36 rounded bg-slate-100" />
                <div className="pt-2 space-y-1.5">
                  <div className="h-1.5 w-full rounded bg-slate-100" />
                  <div className="h-1.5 w-5/6 rounded bg-slate-100" />
                  <div className="h-1.5 w-4/6 rounded bg-slate-100" />
                </div>
                <div className="pt-3 border-t border-slate-100">
                  <h4 className="font-semibold text-sm text-slate-900">{t.name}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{t.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer CTA */}
      <section className="py-20 px-5 sm:px-8">
        <div className="max-w-5xl mx-auto rounded-3xl gradient-bg p-10 sm:p-14 text-center text-white shadow-glow">
          <h2 className="text-3xl sm:text-4xl font-bold">Ready to land your next interview?</h2>
          <p className="mt-3 text-indigo-100 max-w-xl mx-auto">
            Create your free ResumeAI workspace and tailor your first resume honestly in minutes.
          </p>
          <div className="mt-8">
            <Link to={user ? "/dashboard" : "/register"}>
              <Button size="lg" className="bg-white text-indigo-700 hover:bg-indigo-50">
                Get Started Now <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} ResumeAI — Built with React, FastAPI, SQLAlchemy & Neon PostgreSQL.
      </footer>
    </div>
  );
}
