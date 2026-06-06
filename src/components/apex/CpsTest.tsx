import { useEffect, useRef, useState } from "react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Play, RotateCcw, Timer, Zap, TrendingUp, Trophy, AlertTriangle, Upload } from "lucide-react";
import { Panel, Stat } from "./Shell";
import { cn } from "@/lib/utils";
import { fmt } from "@/lib/apex-utils";
import { useAuth } from "@/context/auth";
import { submitCpsScore } from "@/lib/api/leaderboard.functions";
import { Leaderboard } from "./Leaderboard";

const DURATIONS = [1, 3, 5, 10] as const;

type Phase = "idle" | "running" | "done";

/** Client-side autoclicker detection: real humans have click interval stddev > 2ms */
function detectAutoclicker(intervals: number[]): { flagged: boolean; reason?: string } {
  if (intervals.length < 15) return { flagged: false };
  const mean = intervals.reduce((s, v) => s + v, 0) / intervals.length;
  const variance = intervals.reduce((s, v) => s + (v - mean) ** 2, 0) / intervals.length;
  const stddev = Math.sqrt(variance);
  if (stddev < 2) {
    return {
      flagged: true,
      reason: `Click pattern too uniform (σ=${stddev.toFixed(2)}ms) — autoclicker detected.`,
    };
  }
  const sorted = [...intervals].sort((a, b) => a - b);
  if (sorted[0] < 1 && intervals.length > 5) {
    return { flagged: true, reason: "Impossibly fast click burst detected." };
  }
  return { flagged: false };
}

export function CpsTest() {
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>(5);
  const [phase, setPhase] = useState<Phase>("idle");
  const [clicks, setClicks] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [buckets, setBuckets] = useState<{ t: number; cps: number }[]>([]);
  const [best, setBest] = useState<number>(0);

  // Leaderboard
  const [submitState, setSubmitState] = useState<
    "idle" | "loading" | "success" | "error" | "cheat" | "not_best"
  >("idle");
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [freshScore, setFreshScore] = useState<number | undefined>(undefined);

  const startRef = useRef<number>(0);
  const clickTimesRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const focusedRef = useRef(true);

  const { user } = useAuth();

  // Track window focus — ignore clicks when page not focused
  useEffect(() => {
    const onFocus = () => (focusedRef.current = true);
    const onBlur = () => (focusedRef.current = false);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const tick = () => {
    const now = performance.now();
    const e = (now - startRef.current) / 1000;
    setElapsed(Math.min(e, duration));
    const cutoff = now - 1000;
    const lastSec = clickTimesRef.current.filter((t) => t >= cutoff).length;
    setBuckets((b) => {
      const next = [...b, { t: +e.toFixed(2), cps: lastSec }];
      if (next.length > duration * 60 + 2) next.shift();
      return next;
    });
    if (e >= duration) {
      stop();
      return;
    }
    rafRef.current = window.setTimeout(() => requestAnimationFrame(tick), 50) as unknown as number;
  };

  const start = () => {
    setClicks(0);
    setElapsed(0);
    setBuckets([]);
    setSubmitState("idle");
    setSubmitMsg(null);
    clickTimesRef.current = [];
    intervalsRef.current = [];
    startRef.current = performance.now();
    setPhase("running");
    rafRef.current = requestAnimationFrame(tick);
  };

  const stop = () => {
    if (rafRef.current) clearTimeout(rafRef.current);
    setPhase("done");
    setElapsed(duration);
  };

  const reset = () => {
    if (rafRef.current) clearTimeout(rafRef.current);
    setPhase("idle");
    setClicks(0);
    setElapsed(0);
    setBuckets([]);
    setSubmitState("idle");
    setSubmitMsg(null);
    clickTimesRef.current = [];
    intervalsRef.current = [];
  };

  useEffect(() => () => {
    if (rafRef.current) clearTimeout(rafRef.current);
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (!e.nativeEvent.isTrusted) return;
    if (!focusedRef.current) return;

    if (phase === "idle") {
      start();
      clickTimesRef.current.push(performance.now());
      setClicks(1);
      return;
    }
    if (phase === "running") {
      const now = performance.now();
      const prev = clickTimesRef.current[clickTimesRef.current.length - 1];
      if (prev !== undefined) {
        intervalsRef.current.push(now - prev);
      }
      clickTimesRef.current.push(now);
      setClicks((c) => c + 1);
    }
  };

  const avgCps = elapsed > 0 ? clicks / elapsed : 0;
  const peak = buckets.reduce((m, b) => Math.max(m, b.cps), 0);
  const jitter = (() => {
    if (buckets.length < 2) return 0;
    const m = buckets.reduce((s, b) => s + b.cps, 0) / buckets.length;
    const v = buckets.reduce((s, b) => s + (b.cps - m) ** 2, 0) / buckets.length;
    return Math.sqrt(v);
  })();

  useEffect(() => {
    if (phase === "done" && avgCps > best) setBest(avgCps);
  }, [phase, avgCps, best]);

  const handleSubmit = async () => {
    if (!user) return;
    // Client-side anti-cheat first
    const acResult = detectAutoclicker(intervalsRef.current);
    if (acResult.flagged) {
      setSubmitState("cheat");
      setSubmitMsg(acResult.reason ?? "Autoclicker detected.");
      return;
    }

    setSubmitState("loading");
    try {
      const res = await submitCpsScore({
        data: {
          avgCps,
          clicks,
          duration,
          intervals: intervalsRef.current.slice(0, 500), // cap payload size
          peak,
          jitter,
        },
      });

      if (!res.ok) {
        if (res.error?.toLowerCase().includes("autoclicker") || res.error?.toLowerCase().includes("exceeds")) {
          setSubmitState("cheat");
        } else {
          setSubmitState("error");
        }
        setSubmitMsg(res.error ?? "Submission failed.");
      } else if (!res.updated) {
        setSubmitState("not_best");
        setSubmitMsg(`Not a new PB — your best is ${res.previous?.toFixed(2)} CPS.`);
      } else {
        setSubmitState("success");
        setSubmitMsg(`New personal best! ${avgCps.toFixed(2)} CPS submitted.`);
        setFreshScore(Date.now()); // trigger leaderboard refresh
      }
    } catch {
      setSubmitState("error");
      setSubmitMsg("Network error. Try again.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Panel title="Configuration" className="xl:col-span-1">
          <div className="text-xs text-muted-foreground mb-2">Duration</div>
          <div className="grid grid-cols-4 gap-2">
            {DURATIONS.map((d) => (
              <button
                key={d}
                disabled={phase === "running"}
                onClick={() => setDuration(d)}
                className={cn(
                  "rounded-lg py-2.5 text-sm font-bold font-mono border transition",
                  duration === d
                    ? "bg-gradient-to-br from-cyan to-emerald text-background border-transparent"
                    : "border-border text-muted-foreground hover:text-foreground hover:border-cyan/50",
                  phase === "running" && "opacity-40 cursor-not-allowed",
                )}
              >
                {d}s
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Stat label="Avg CPS" value={fmt(avgCps)} accent="cyan" />
            <Stat label="Peak" value={peak} unit="cps" accent="emerald" />
            <Stat label="Jitter σ" value={fmt(jitter)} accent="magenta" />
            <Stat label="Best" value={fmt(best)} accent="cyan" />
          </div>

          <button
            onClick={reset}
            className="mt-5 w-full flex items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-cyan/40"
          >
            <RotateCcw className="h-4 w-4" /> Reset session
          </button>
        </Panel>

        <Panel className="xl:col-span-2 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold">
              Click Pad
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Timer className="h-3.5 w-3.5 text-cyan" /> {fmt(elapsed, 2)}s / {duration}s
              </span>
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Zap className="h-3.5 w-3.5 text-emerald" /> {clicks} clicks
              </span>
            </div>
          </div>

          <button
            onMouseDown={handleClick}
            id="cps-click-pad"
            className={cn(
              "relative w-full select-none rounded-2xl border-2 border-dashed transition-all overflow-hidden",
              "h-72 lg:h-80 grid place-items-center text-center",
              phase === "idle" && "border-cyan/40 hover:border-cyan/80 hover:bg-cyan/5",
              phase === "running" && "border-emerald bg-emerald/5 neon-glow",
              phase === "done" && "border-magenta/60 bg-magenta/5",
            )}
          >
            {phase === "running" && (
              <>
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-40 w-40 rounded-full border border-cyan animate-pulse-ring" />
                </div>
                <div
                  className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-cyan to-emerald transition-[width]"
                  style={{ width: `${(elapsed / duration) * 100}%` }}
                />
              </>
            )}
            <div className="relative">
              <div className="text-6xl lg:text-7xl font-bold font-mono neon-text">
                {phase === "idle" ? "TAP" : clicks}
              </div>
              <div className="mt-2 text-sm text-muted-foreground">
                {phase === "idle" && "Click anywhere here to start the test"}
                {phase === "running" && "GO — click as fast as you can"}
                {phase === "done" && `Finished · ${fmt(avgCps)} CPS average`}
              </div>
              {phase === "done" && (
                <div className="mt-4 inline-flex items-center gap-2 text-xs rounded-full bg-card/60 px-3 py-1.5 border border-border">
                  <Play className="h-3 w-3 text-emerald" /> Click again to restart
                </div>
              )}
            </div>
          </button>

          {/* Submit Section */}
          {phase === "done" && (
            <div className="mt-4 space-y-2">
              {user ? (
                <button
                  id="cps-submit-btn"
                  onClick={handleSubmit}
                  disabled={submitState === "loading" || submitState === "success"}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all border",
                    submitState === "success"
                      ? "border-emerald/50 bg-emerald/10 text-emerald cursor-default"
                      : submitState === "cheat"
                        ? "border-destructive/50 bg-destructive/10 text-destructive cursor-default"
                        : "border-cyan/40 bg-cyan/5 text-cyan hover:bg-cyan/10",
                    submitState === "loading" && "opacity-60 cursor-not-allowed",
                  )}
                >
                  {submitState === "loading" ? (
                    <span className="h-4 w-4 border-2 border-cyan/40 border-t-cyan rounded-full animate-spin" />
                  ) : submitState === "success" ? (
                    <><Trophy className="h-4 w-4" /> Submitted!</>
                  ) : submitState === "cheat" ? (
                    <><AlertTriangle className="h-4 w-4" /> Rejected</>
                  ) : (
                    <><Upload className="h-4 w-4" /> Submit to Leaderboard</>
                  )}
                </button>
              ) : (
                <div className="text-xs text-center text-muted-foreground py-1">
                  <a href="/login" className="text-cyan hover:underline">Sign in</a> to submit your score.
                </div>
              )}
              {submitMsg && (
                <div
                  className={cn(
                    "text-xs text-center rounded-lg px-3 py-2 border",
                    submitState === "success"
                      ? "border-emerald/30 bg-emerald/5 text-emerald"
                      : submitState === "cheat"
                        ? "border-destructive/30 bg-destructive/5 text-destructive"
                        : "border-cyan/30 bg-cyan/5 text-cyan",
                  )}
                >
                  {submitMsg}
                </div>
              )}
            </div>
          )}

          <div className="mt-5 h-44">
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">
              <TrendingUp className="h-3.5 w-3.5 text-cyan" /> Click Distribution
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={buckets}>
                <CartesianGrid stroke="oklch(0.27 0.03 260)" strokeDasharray="3 3" />
                <XAxis dataKey="t" stroke="oklch(0.55 0.03 250)" tick={{ fontSize: 11 }} />
                <YAxis stroke="oklch(0.55 0.03 250)" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "oklch(0.18 0.028 260)",
                    border: "1px solid oklch(0.4 0.04 240 / 0.4)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cps"
                  stroke="oklch(0.82 0.17 200)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* Leaderboard */}
      <Leaderboard
        test={
          duration === 1 ? "cps_1s" :
          duration === 3 ? "cps_3s" :
          duration === 5 ? "cps_5s" : "cps_10s"
        }
        label={`CPS Test (${duration}s)`}
        scoreFormatter={(s) => s.toFixed(2)}
        scoreUnit="CPS"
        freshScore={freshScore}
      />
    </div>
  );
}
