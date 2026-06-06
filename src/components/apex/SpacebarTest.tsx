import { useEffect, useRef, useState } from "react";
import { Keyboard, Zap, Timer, RotateCcw, Trophy, Upload } from "lucide-react";
import { Panel, Stat } from "./Shell";
import { cn } from "@/lib/utils";
import { fmt } from "@/lib/apex-utils";
import { useAuth } from "@/context/auth";
import { submitSpacebarScore } from "@/lib/api/leaderboard.functions";
import { Leaderboard } from "./Leaderboard";

const DURATION = 5;

type Phase = "idle" | "running" | "done";

export function SpacebarTest() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [hits, setHits] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [bump, setBump] = useState(0);
  const [best, setBest] = useState(0);
  const startRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const [submitState, setSubmitState] = useState<
    "idle" | "loading" | "success" | "error" | "not_best"
  >("idle");
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [freshScore, setFreshScore] = useState<number | undefined>(undefined);

  const { user } = useAuth();
  const hitsRef = useRef(0); // keep a ref so the keyboard handler can read latest

  const stop = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPhase("done");
    setElapsed(DURATION);
  };

  const tick = () => {
    const e = (performance.now() - startRef.current) / 1000;
    setElapsed(Math.min(e, DURATION));
    if (e >= DURATION) {
      stop();
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  };

  const reset = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPhase("idle");
    setHits(0);
    hitsRef.current = 0;
    setElapsed(0);
    setSubmitState("idle");
    setSubmitMsg(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.isTrusted) return;
      if (e.code !== "Space") return;
      if (e.repeat) return;
      e.preventDefault();
      if (phase === "idle" || phase === "done") {
        hitsRef.current = 1;
        setHits(1);
        setElapsed(0);
        startRef.current = performance.now();
        setPhase("running");
        setSubmitState("idle");
        setSubmitMsg(null);
        rafRef.current = requestAnimationFrame(tick);
        setBump((b) => b + 1);
        return;
      }
      if (phase === "running") {
        hitsRef.current += 1;
        setHits((h) => h + 1);
        setBump((b) => b + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(() => {
    if (phase === "done" && hits > best) setBest(hits);
  }, [phase, hits, best]);

  const remaining = Math.max(0, DURATION - elapsed);
  const hps = elapsed > 0 ? hits / elapsed : 0;

  const handleSubmit = async () => {
    if (!user) return;
    setSubmitState("loading");
    try {
      const res = await submitSpacebarScore({
        data: { hits, hps, duration: DURATION },
      });
      if (!res.ok) {
        setSubmitState("error");
        setSubmitMsg(res.error ?? "Submission failed.");
      } else if (!res.updated) {
        setSubmitState("not_best");
        setSubmitMsg(`Not a new PB — your best is ${res.previous} hits.`);
      } else {
        setSubmitState("success");
        setSubmitMsg(`New PB! ${hits} hits submitted.`);
        setFreshScore(Date.now());
      }
    } catch {
      setSubmitState("error");
      setSubmitMsg("Network error. Try again.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Panel title="Telemetry" className="xl:col-span-1 h-fit">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Hits" value={hits} accent="cyan" />
            <Stat label="Hits / sec" value={fmt(hps)} accent="emerald" />
            <Stat label="Time left" value={fmt(remaining, 2)} unit="s" accent="magenta" />
            <Stat label="Personal best" value={best} accent="cyan" />
          </div>

          {/* Submit button */}
          {phase === "done" && (
            <div className="mt-4 space-y-2">
              {user ? (
                <button
                  id="spacebar-submit-btn"
                  onClick={handleSubmit}
                  disabled={submitState === "loading" || submitState === "success"}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-all",
                    submitState === "success"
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
                    <><Upload className="h-4 w-4" /> Submit Score</>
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
          )}

          <button
            onClick={reset}
            className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-cyan/40"
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
          <div className="mt-4 text-xs text-muted-foreground flex items-start gap-2">
            <Trophy className="h-3.5 w-3.5 text-emerald mt-0.5 shrink-0" />
            5-second sprint starts on first spacebar press. Focus the page and slam SPACE.
          </div>
        </Panel>

        <Panel className="xl:col-span-2 grid place-items-center min-h-[28rem]">
          <div className="text-center">
            <div className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-6 flex items-center justify-center gap-2">
              <Timer className="h-3.5 w-3.5 text-cyan" /> Spacebar Endurance
            </div>

            <div className="relative inline-block">
              <div
                key={bump}
                className={cn(
                  "select-none rounded-2xl border-2 px-16 py-10 text-3xl font-bold tracking-[0.4em] font-mono",
                  "bg-gradient-to-b from-card to-secondary border-border",
                  bump > 0 && "animate-spring",
                  phase === "running" && "border-emerald",
                )}
              >
                SPACE
              </div>
              <div className="absolute inset-x-0 -bottom-2 h-2 rounded-b-xl bg-gradient-to-b from-border to-secondary/40" />
            </div>

            <div className="mt-10 text-6xl lg:text-7xl font-bold font-mono neon-text">
              {hits}
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              {phase === "idle" && "Press SPACE to begin the 5s sprint"}
              {phase === "running" && `${fmt(remaining, 2)}s remaining`}
              {phase === "done" && `Final · ${hits} hits in ${DURATION}s (${fmt(hps)} hps)`}
            </div>

            <div className="mt-6 mx-auto h-2 max-w-md rounded-full bg-card overflow-hidden border border-border">
              <div
                className="h-full bg-gradient-to-r from-cyan to-emerald transition-[width]"
                style={{ width: `${(elapsed / DURATION) * 100}%` }}
              />
            </div>

            <div className="mt-6 flex items-center justify-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><Keyboard className="h-3.5 w-3.5" /> Click page first to focus</span>
              <span className="flex items-center gap-1.5"><Zap className="h-3.5 w-3.5 text-emerald" /> Key repeats are ignored</span>
            </div>
          </div>
        </Panel>
      </div>

      {/* Leaderboard */}
      <Leaderboard
        testType="spacebar"
        label="Spacebar Endurance"
        scoreFormatter={(s) => `${Math.round(s)}`}
        scoreUnit="hits"
        freshScore={freshScore}
      />
    </div>
  );
}
