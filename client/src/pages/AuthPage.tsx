import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import { trpc } from "@/lib/trpc";

type AccountRole = "user" | "provider" | "admin";
const titles: Record<string, { title: string; copy: string }> = {
  "/login": { title: "Good to see you again.", copy: "Choose your Sahulat account type to sign in." },
  "/signup": { title: "Make life a little easier.", copy: "Create a user or provider account. Access starts after admin approval." },
  "/forgot-password": { title: "Let’s get you back in.", copy: "Enter your email and we’ll send a password-reset link if an account exists." },
  "/reset-password": { title: "Choose a new password.", copy: "Use at least 12 characters. The reset link can only be used once." },
};
const roleLabels: Record<AccountRole, string> = { user: "User", provider: "Provider", admin: "Admin" };

export default function AuthPage() {
  const [path, navigate] = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AccountRole>("user");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const utils = trpc.useUtils();
  const page = titles[path] || titles["/login"];
  const isReset = path === "/reset-password";
  useEffect(() => { if (path !== "/login" && role === "admin") setRole("user"); }, [path, role]);

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      const endpoint = path === "/signup" ? "/api/auth/register" : path === "/forgot-password" ? "/api/auth/forgot-password" : isReset ? "/api/auth/reset-password" : "/api/auth/login";
      const body = path === "/signup" ? { name, email, password, role } : isReset ? { token: new URLSearchParams(window.location.search).get("token"), password } : path === "/forgot-password" ? { email, role } : { email, password, role };
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      if (path === "/signup") { setMessage(data.message || "Your account request is pending admin approval. We’ll notify you when you can sign in."); return; }
      if (path === "/login") { await utils.auth.me.invalidate(); navigate(data.user?.accountType === "admin" ? "/admin" : "/dashboard"); return; }
      setMessage(data.message || (isReset ? "Your password has been updated. You can now sign in." : "If an account exists for that email, a password reset link has been sent."));
      if (isReset) window.history.replaceState({}, "", "/login");
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  return <SiteLayout><section className="login-page page-section"><span className="login-page-icon">{isReset ? <KeyRound /> : <ShieldCheck />}</span><div className="eyebrow eyebrow-muted">Sahulat account</div><h1>{page.title}</h1><p>{page.copy}</p><form onSubmit={submit} className="auth-form">
    {!isReset && <fieldset className="field-label" style={{ border: 0, padding: 0, margin: 0 }}><legend className="field-label">Account type</legend><div className="dashboard-tabs" role="group" aria-label="Account type">{(path === "/login" ? ["user", "provider", "admin"] : ["user", "provider"]).map(value => <button key={value} type="button" className={role === value ? "dashboard-tab active" : "dashboard-tab"} aria-pressed={role === value} onClick={() => setRole(value as AccountRole)}>{roleLabels[value as AccountRole]}</button>)}</div></fieldset>}
    {path === "/signup" && <label className="field-label">Your name<input className="form-input" autoComplete="name" required minLength={2} maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>}
    {path !== "/reset-password" && <label className="field-label">Email address<input className="form-input" type="email" autoComplete="email" required maxLength={320} value={email} onChange={e => setEmail(e.target.value)} /></label>}
    {path !== "/forgot-password" && <label className="field-label">{isReset ? "New password" : "Password"}<input className="form-input" type="password" autoComplete={path === "/login" ? "current-password" : "new-password"} required minLength={12} maxLength={200} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 12 characters" /></label>}
    {error && <p role="alert" className="auth-error">{error}</p>}{message && <p role="status" className="provider-welcome-strip">{message}</p>}
    <button className="button button-dark" type="submit" disabled={busy}>{busy ? "Please wait…" : path === "/login" ? `Sign in as ${roleLabels[role]}` : path === "/signup" ? "Request account" : path === "/forgot-password" ? "Send reset link" : "Update password"}<ArrowRight size={16} /></button>
  </form><div className="auth-links">{path === "/login" && <><Link href="/forgot-password">Forgot password?</Link><span>New to Sahulat? <Link href="/signup">Create a user/provider account</Link></span></>}{path === "/signup" && <span>Already registered? <Link href="/login">Sign in</Link></span>}{(path === "/forgot-password" || isReset) && <Link href="/login">Back to sign in</Link>}</div></section></SiteLayout>;
}
