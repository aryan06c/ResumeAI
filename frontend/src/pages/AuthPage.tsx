import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles, Loader2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRegister && password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(name.trim(), email.trim(), password);
        toast.success("Account created! Welcome to ResumeAI.");
      } else {
        await login(email.trim(), password);
        toast.success("Welcome back!");
      }
      navigate("/dashboard");
    } catch (err: any) {
      toast.error(err?.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen hero-grid flex flex-col items-center justify-center p-5">
      <Link to="/" className="flex items-center gap-2.5 mb-8">
        <div className="h-10 w-10 rounded-xl gradient-bg flex items-center justify-center shadow-soft">
          <Sparkles className="h-5 w-5 text-white" />
        </div>
        <span className="font-bold text-2xl tracking-tight text-slate-900">
          Resume<span className="gradient-text">AI</span>
        </span>
      </Link>

      <Card className="w-full max-w-md shadow-glow border-slate-200/80">
        <CardHeader className="text-center pb-4">
          <CardTitle className="text-2xl font-bold">
            {isRegister ? "Create your account" : "Welcome back"}
          </CardTitle>
          <CardDescription>
            {isRegister
              ? "Start tailoring resumes honestly with ResumeAI."
              : "Sign in to access your resumes and tailoring studio."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  placeholder="Alex Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={isRegister ? 8 : 1}
              />
            </div>

            <Button type="submit" variant="gradient" className="w-full" size="lg" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {isRegister ? "Create Account" : "Sign In"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {isRegister ? "Already have an account? " : "Don't have an account? "}
            <Link
              to={isRegister ? "/login" : "/register"}
              className="font-semibold text-indigo-600 hover:underline"
            >
              {isRegister ? "Sign in" : "Create one free"}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
