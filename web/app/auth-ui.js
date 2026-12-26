"use client";
import { useState } from "react";
import { useAuth } from "./auth-context";

function initials(name) { return (name || "Account").split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join(""); }
async function action(path, method, data) {
  const response = await fetch("/api/auth/" + path, { method, headers: { "Content-Type": "application/json" }, ...(data ? { body: JSON.stringify(data) } : {}), cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Unable to complete the request.");
  return result;
}
export function AccountPanel() {
  const { user, configured } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    setBusy(true); setError("");
    try { await action("logout", "POST"); window.location.replace("/login"); }
    catch (e) { setError(e.message); setBusy(false); }
  }
  return <div className="workspace-account">
    {user ? <>
      <a className="account-profile-link" href="/profile" title="Your profile">
        <span className="account-avatar" aria-hidden="true">{initials(user.name)}</span>
        <span className="account-meta"><strong>{user.name}</strong><small>{user.email}</small></span>
      </a>
      <button className="account-logout" type="button" disabled={busy} onClick={logout} aria-label="Log out" title="Log out">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M10 17l5-5-5-5m5 5H3m9-8h8v16h-8"/></svg>
        <span>{busy ? "Signing out..." : "Log out"}</span>
      </button>
    </> : <a className="account-profile-link" href="/login" title="Sign in"><span className="account-avatar">?</span><span className="account-meta"><strong>Sign in</strong><small>{configured ? "AdIntel account" : "Account setup pending"}</small></span></a>}
    {error && <p className="account-error" role="alert">{error}</p>}
  </div>;
}
export function AuthForm({ mode }) {
  const { user, configured, unavailable } = useAuth();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try { await action(mode, "POST", { name, email, password }); window.location.replace("/"); }
    catch(e) { setError(e.message); setBusy(false); }
  }
  return <main className="auth-shell">
    <aside className="auth-brand-panel"><div className="auth-brand-lockup"><img src="/icon.svg" alt="" width="52" height="52"/><span>AdIntel AI</span></div><h1>Campaign decisions, backed by evidence.</h1><p>Your workspace for audience insights, model predictions and campaign planning.</p><div className="auth-feature">Research evidence &bull; Scenario comparison</div></aside>
    <section className="auth-card">
      <p className="eng-kicker">ADINTEL WORKSPACE</p>
      <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>
      <p>{isRegister ? "Set up your personal AdIntel workspace." : "Sign in to access your workspace."}</p>
      {user ? <a className="btn-primary" href="/">Open workspace</a> : <>
        {(!configured || unavailable) && <p className="notice" role="status">{!configured ? "Account setup is pending. Configure MongoDB and JWT in the project environment." : "The account service is temporarily unavailable."}</p>}
        <form className="auth-form" onSubmit={submit}>
          {isRegister && <label>Full name<input autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)} /></label>}
          <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} /></label>
          <div className="auth-password-field">
            <label htmlFor="auth-password">Password</label>
            <div className="auth-password-control">
              <input id="auth-password" type={showPassword?"text":"password"} autoComplete={isRegister?"new-password":"current-password"} required minLength={isRegister?10:1} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} />
              <button type="button" className="auth-password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword} title={showPassword?"Hide password":"Show password"}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.7"/>{showPassword&&<path d="M3 3l18 18"/>}
                </svg>
              </button>
            </div>
          </div>
          {isRegister && <small>Use at least 10 characters.</small>}
          {error && <p role="alert" className="error">{error}</p>}
          <button className="auth-submit" disabled={busy || !configured} type="submit">{busy ? "Please wait..." : isRegister ? "Create account" : "Sign in"}</button>
        </form>
        <p>{isRegister ? "Already registered? " : "New to AdIntel? "}<a href={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</a></p>
      </>}
    </section>
  </main>;
}
export function ProfileCard() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  if (!user) return <section className="work-panel"><h2>Account profile</h2><a href="/login">Sign in to view your profile.</a></section>;
  async function save(event) {
    event.preventDefault(); setBusy(true); setStatus("");
    try { const result = await action("profile", "PATCH", { name }); setUser(result.user); setStatus("Profile updated."); }
    catch (e) { setStatus(e.message); } finally { setBusy(false); }
  }
  return <section className="work-panel profile-card"><div className="profile-heading"><span className="account-avatar profile-avatar">{initials(user.name)}</span><div><h2>{user.name}</h2><p>{user.email}</p></div></div>
    <form className="auth-form" onSubmit={save}><label>Display name<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><label>Email address<input readOnly value={user.email}/></label><button type="submit" disabled={busy}>{busy ? "Saving..." : "Save profile"}</button><p role="status">{status}</p></form>
    <p className="work-note">Campaign drafts and scenarios remain in this browser, separated by account. Your earlier guest drafts are preserved separately.</p></section>;
}
