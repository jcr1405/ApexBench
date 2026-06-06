import { useEffect, useRef, useState } from "react";
import { Trophy, History, AlertTriangle, RotateCcw, Upload } from "lucide-react";
import { Panel, Stat } from "./Shell";
import { cn } from "@/lib/utils";
import { fmtMs, rand } from "@/lib/apex-utils";
import { useAuth } from "@/context/auth";
import { submitReactionScore } from "@/lib/api/leaderboard.functions";
import { Leaderboard } from "./Leaderboard";

type Phase = "idle" | "waiting" | "ready" | "result" | "early";

export function ReactionTest() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [latency, setLatency] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [best, setBest] = useState<number | null>(null);
  const startRef = useRef<number>(0);
  const timeoutRef = useRef<number | null>(null);

  // Submit state
  const [submitState, setSubmitState] = useState<
    "idle" | "loading" | "success" | "error" | "not_best"
  >("idle");
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [freshScore, setFreshScore] = useState<number | undefined>(undefined);

  const { user } = useAuth();

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  const begin = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setPhase("waiting");
    setLatency(null);
    const delay = rand(2000, 6000);
    timeoutRef.current = window.setTimeout(() => {
      startRef.current = performance.now();
      setPhase("ready");
    }, delay);
  };

  const onClick = () => {
    if (phase === "idle" || phase === "result" || phase === "early") {
      begin();
      return;
    }
    if (phase === "waiting") {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setPhase("early");
      return;
    }
    if (phase === "ready") {
      const ms = performance.now() - startRef.current;
      setLatency(ms);
      setHistory((h) => [ms, ...h].slice(0, 10));
      setBest((b) => (b === null || ms < b ? ms : b));
      setPhase("result");
    }
  };

  const reset = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setHistory([]);
    setBest(null);
    setLatency(null);
    setPhase("idle");
    setSubmitState("idle");
    setSubmitMsg(null);
  };

  const avg = history.length ? history.reduce((s, n) => s + n, 0) / history.length : NaN;

  const handleSubmit = async () => {
    if (!user || !best) return;
    setSubmitState("loading");
    try {
      const res = await submitReactionScore({
        data: {
          bestMs: best,
          avgMs: Number.isFinite(avg) ? avg : best,
          attempts: history.length,
        },
      });
      if (!res.ok) {
        setSubmitState("error");
        setSubmitMsg(res.error ?? "Submission failed.");
      } else if (!res.updated) {
        setSubmitState("not_best");
        setSubmitMsg(`Not a new PB — your best is ${Math.round(res.previous ?? 0)}ms.`);
      } else {
        setSubmitState("success");
        setSubmitMsg(`New personal best! ${Math.round(best)}ms submitted.`);
        setFreshScore(Date.now());
      }
    } catch {
      setSubmitState("error");
      setSubmitMsg("Network error. Try again.");
    }
  };

  const bg = {
    idle: "bg-slate-900/40 border-cyan/40",
    waiting: "bg-destructive/15 border-destructive/60",
    ready: "bg-emerald/30 border-emerald neon-glow",
    result: "bg-cyan/15 border-cyan/60",
    early: "bg-magenta/15 border-magenta/60",
  }[phase];

  const title = {
    idle: "Click to begin",
    waiting: "Wait for green…",
    ready: "CLICK NOW",
    result: fmtMs(latency ?? 0),
    early: "Too soon!",
  }[phase];

  const sub = {
    idle: "A random delay (2–6s) prevents anticipation cheating.",
    waiting: "Hold steady. Do not click yet.",
    ready: "React as fast as you can.",
    result: "Click to try again.",
    early: "Click to retry.",
  }[phase];

  const canSubmit = history.length >= 3 && best !== null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Panel className="xl:col-span-2">
          <button
            onMouseDown={onClick}
            id="reaction-click-pad"
            className={cn(
              "w-full h-[28rem] rounded-2xl border-2 transition-colors text-center grid place-items-center select-none",
              bg,
            )}
          >
            <div>
              {phase === "early" && (
                <AlertTriangle className="mx-auto h-10 w-10 text-magenta mb-3" />
              )}
              <div className="text-6xl lg:text-7xl font-bold font-mono tracking-tight">
                {title}
              </div>
              <div className="mt-3 text-sm text-muted-foreground">{sub}</div>
            </div>
          </button>
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel title="Telemetry">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Last" value={latency ? Math.round(latency) : "—"} unit="ms" accent="cyan" />
              <Stat label="Best" value={best ? Math.round(best) : "—"} unit="ms" accent="emerald" />
              <Stat label="Average" value={Number.isFinite(avg) ? Math.round(avg) : "—"} unit="ms" accent="magenta" />
              <Stat label="Attempts" value={history.length} accent="cyan" />
            </div>

            {/* Submit button */}
            <div className="mt-4 space-y-2">
              {user ? (
                <button
                  id="reaction-submit-btn"
                  onClick={handleSubmit}
                  disabled={!canSubmit || submitState === "loading" || submitState === "success"}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all border",
                    !canSubmit
                      ? "border-border text-muted-foreground/50 cursor-not-allowed"
                      : submitState === "success"
                        ? "border-emerald/50 bg-emerald/10 text-emerald cursor-default"
                        : "border-cyan/40 bg-cyan/5 text-cyan hover:bg-cyan/10",
                    submitState === "loading" && "opacity-60 cursor-not-allowed",
                  )}
                >
                  {submitState === "loading" ? (
                    <span className="h-4 w-4 border-2 border-cyan/40 border-t-cyan rounded-full animate-spin" />
                  ) : submitState === "success" ? (
                    <><Trophy className="h-4 w-4" /> Submitted!</>
                  ) : (
                    <><Upload className="h-4 w-4" /> Submit Best {!canSubmit ? "(3+ attempts)" : ""}</>
                  )}
                </button>
              ) : (
                <div className="text-xs text-center text-muted-foreground">
                  <a href="/login" className="text-cyan hover:underline">Sign in</a> to submit.
                </div>
              )}
              {submitMsg && (
                <div
                  className={cn(
                    "text-xs text-center rounded-lg px-3 py-2 border",
                    submitState === "success"
                      ? "border-emerald/30 bg-emerald/5 text-emerald"
                      : "border-cyan/30 bg-cyan/5 text-cyan",
                  )}
                >
                  {submitMsg}
                </div>
              )}
            </div>

            <button
              onClick={reset}
              className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-cyan/40"
            >
              <RotateCcw className="h-4 w-4" /> Clear history
            </button>
          </Panel>

          <Panel title="History" hint="Last 10">
            {history.length === 0 ? (
              <div className="text-sm text-muted-foreground/70 text-center py-6">
                No attempts yet
              </div>
            ) : (
              <ul className="space-y-1.5">
                {history.map((h, i) => {
                  const isBest = h === best;
                  return (
                    <li
                      key={i}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-mono border",
                        isBest
                          ? "border-emerald/60 bg-emerald/10 text-emerald"
                          : "border-border/60 bg-card/40",
                      )}
                    >
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        {isBest ? <Trophy className="h-3.5 w-3.5" /> : <History className="h-3.5 w-3.5" />}
                        #{history.length - i}
                      </span>
                      <span className="font-bold">{Math.round(h)} ms</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      {/* Leaderboard */}
      <Leaderboard
        test="reaction"
        label="Reaction Time"
        scoreFormatter={(s) => `${Math.round(s)}`}
        scoreUnit="ms"
        lowerIsBetter
        freshScore={freshScore}
      />
    </div>
  );
}
