// LoginPage.tsx — Login + Register UI matching the ApexBench dark glassmorphism theme.
// No email required — just username + password.

import { useState, type FormEvent } from "react";
import { Activity, User, Lock, Eye, EyeOff, Zap, LogIn, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/auth";
import { useNavigate } from "@tanstack/react-router";

type Tab = "login" | "register";

export function LoginPage() {
  const [tab, setTab] = useState<Tab>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const action = tab === "login" ? login : register;
    const res = await action(username.trim(), password);

    setLoading(false);
    if (res.ok) {
      navigate({ to: "/" });
    } else {
      setError(res.error ?? "Something went wrong. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      {/* Background ambiance */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-[-20%] left-[60%] h-[600px] w-[600px] rounded-full bg-cyan/5 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[70%] h-[500px] w-[500px] rounded-full bg-emerald/5 blur-[100px]" />
      </div>

      <div className="w-full max-w-md relative">
        {/* Logo */}
        <div className="flex items-center gap-3 justify-center mb-10">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-cyan to-emerald grid place-items-center neon-glow">
            <Activity className="h-6 w-6 text-background" strokeWidth={3} />
          </div>
          <div>
            <div className="font-bold tracking-tight text-xl leading-none">
              <span className="neon-text">APEX</span>BENCH
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-0.5">
              Performance Suite
            </div>
          </div>
        </div>

        {/* Card */}
        <div className="glass-panel rounded-2xl p-8">
          {/* Tabs */}
          <div className="flex rounded-xl border border-border overflow-hidden mb-7">
            {(["login", "register"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setError(null);
                }}
                className={cn(
                  "flex-1 py-2.5 text-sm font-semibold transition-all flex items-center justify-center gap-2",
                  t === tab
                    ? "bg-gradient-to-br from-cyan to-emerald text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t === "login" ? (
                  <><LogIn className="h-4 w-4" /> Sign In</>
                ) : (
                  <><UserPlus className="h-4 w-4" /> Create Account</>
                )}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username */}
            <div>
              <label className="text-xs uppercase tracking-[0.15em] text-muted-foreground mb-2 block">
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. apex_sniper"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  className={cn(
                    "w-full pl-10 pr-4 py-3 rounded-xl border text-sm bg-card/60 placeholder:text-muted-foreground/50",
                    "focus:outline-none focus:ring-1 focus:ring-cyan/60 focus:border-cyan/60 transition",
                    "border-border",
                  )}
                />
              </div>
              <p className="text-[11px] text-muted-foreground/70 mt-1.5 ml-0.5">
                3–20 chars · letters, numbers, underscore only
              </p>
            </div>

            {/* Password */}
            <div>
              <label className="text-xs uppercase tracking-[0.15em] text-muted-foreground mb-2 block">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  id="password"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  autoComplete={tab === "login" ? "current-password" : "new-password"}
                  required
                  minLength={8}
                  maxLength={128}
                  className={cn(
                    "w-full pl-10 pr-11 py-3 rounded-xl border text-sm bg-card/60 placeholder:text-muted-foreground/50",
                    "focus:outline-none focus:ring-1 focus:ring-cyan/60 focus:border-cyan/60 transition",
                    "border-border",
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition"
                  tabIndex={-1}
                  aria-label={showPwd ? "Hide password" : "Show password"}
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              id="auth-submit-btn"
              type="submit"
              disabled={loading}
              className={cn(
                "w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all",
                "bg-gradient-to-br from-cyan to-emerald text-background",
                "hover:opacity-90 active:scale-[0.98]",
                loading && "opacity-60 cursor-not-allowed",
              )}
            >
              {loading ? (
                <span className="h-4 w-4 border-2 border-background/40 border-t-background rounded-full animate-spin" />
              ) : tab === "login" ? (
                <><Zap className="h-4 w-4" /> Sign In</>
              ) : (
                <><UserPlus className="h-4 w-4" /> Create Account</>
              )}
            </button>
          </form>

          {/* Footer hint */}
          <p className="text-center text-xs text-muted-foreground/60 mt-6">
            {tab === "login" ? (
              <>No account?{" "}<button onClick={() => { setTab("register"); setError(null); }} className="text-cyan hover:underline">Create one free</button></>
            ) : (
              <>Already registered?{" "}<button onClick={() => { setTab("login"); setError(null); }} className="text-cyan hover:underline">Sign in</button></>
            )}
          </p>
        </div>

        <p className="text-center text-[11px] text-muted-foreground/50 mt-5 tracking-wider uppercase">
          No email required · Your performance, your identity
        </p>
      </div>
    </div>
  );
}
