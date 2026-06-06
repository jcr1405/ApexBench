import { useEffect, useRef, useState } from "react";
import { Crosshair, Target, Activity, RotateCcw, Play, Trophy, Upload } from "lucide-react";
import { Panel, Stat } from "./Shell";
import { cn } from "@/lib/utils";
import { fmt, fmtMs, rand, clamp } from "@/lib/apex-utils";
import { useAuth } from "@/context/auth";
import { submitAimScore, submitAimTrackingScore } from "@/lib/api/leaderboard.functions";
import { Leaderboard } from "./Leaderboard";

type Mode = "flick" | "tracking";
const FLICK_TARGET_COUNT = 20;

export function AimTest() {
  const [mode, setMode] = useState<Mode>("flick");
  const [freshScore, setFreshScore] = useState<number | undefined>(undefined);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Panel title="Mode" className="xl:col-span-1 h-fit">
          <div className="grid grid-cols-2 gap-2">
            {(["flick", "tracking"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-lg py-2.5 text-sm font-bold capitalize border transition",
                  mode === m
                    ? "bg-gradient-to-br from-cyan to-emerald text-background border-transparent"
                    : "border-border text-muted-foreground hover:text-foreground hover:border-cyan/50",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
            {mode === "flick"
              ? `Click ${FLICK_TARGET_COUNT} targets. Each one teleports the next instantly — we measure average time-to-kill.`
              : "Hold left-click on the moving orb. Accuracy = % of held time spent on target."}
          </p>
        </Panel>

        <div className="xl:col-span-2">
          {mode === "flick" ? (
            <FlickMode onSubmitted={() => setFreshScore(Date.now())} />
          ) : (
            <TrackingMode onSubmitted={() => setFreshScore(Date.now())} />
          )}
        </div>
      </div>

      {mode === "flick" ? (
        <Leaderboard
          test="aim_flick"
          label="Aim Lab (Flick TTK)"
          scoreFormatter={(s) => `${Math.round(s)}`}
          scoreUnit="ms avg TTK"
          lowerIsBetter
          freshScore={freshScore}
        />
      ) : (
        <Leaderboard
          test="aim_tracking"
          label="Aim Lab (Tracking Accuracy)"
          scoreFormatter={(s) => `${s.toFixed(1)}`}
          scoreUnit="%"
          lowerIsBetter={false}
          freshScore={freshScore}
        />
      )}
    </div>
  );
}

/* ---------- Flick ---------- */

function FlickMode({ onSubmitted }: { onSubmitted: () => void }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [running, setRunning] = useState(false);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const [hits, setHits] = useState<number[]>([]);
  const lastT = useRef<number>(0);

  const [submitState, setSubmitState] = useState<
    "idle" | "loading" | "success" | "error" | "not_best"
  >("idle");
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);

  const { user } = useAuth();

  const spawn = () => {
    const el = areaRef.current;
    if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    const pad = 50;
    setPos({ x: rand(pad, w - pad), y: rand(pad, h - pad) });
    lastT.current = performance.now();
  };

  const start = () => {
    setHits([]);
    setRunning(true);
    setSubmitState("idle");
    setSubmitMsg(null);
    requestAnimationFrame(spawn);
  };

  const reset = () => {
    setRunning(false);
    setHits([]);
    setSubmitState("idle");
    setSubmitMsg(null);
  };

  const onHit = (e: React.MouseEvent) => {
    e.stopPropagation();
    const ttk = performance.now() - lastT.current;
    setHits((prev) => {
      const next = [...prev, ttk];
      if (next.length >= FLICK_TARGET_COUNT) {
        setRunning(false);
      } else {
        spawn();
      }
      return next;
    });
  };

  const avgTtk = hits.length ? hits.reduce((s, n) => s + n, 0) / hits.length : 0;
  const best = hits.length ? Math.min(...hits) : 0;
  const progress = hits.length / FLICK_TARGET_COUNT;
  const isDone = hits.length >= FLICK_TARGET_COUNT;

  const handleSubmit = async () => {
    if (!user) return;
    setSubmitState("loading");
    try {
      const res = await submitAimScore({
        data: { avgTtk, bestTtk: best, hits: hits.length },
      });
      if (!res.ok) {
        setSubmitState("error");
        setSubmitMsg(res.error ?? "Submission failed.");
      } else if (!res.updated) {
        setSubmitState("not_best");
        setSubmitMsg(`Not a new PB — your best avg TTK is ${Math.round(res.previous ?? 0)}ms.`);
      } else {
        setSubmitState("success");
        setSubmitMsg(`New PB! Avg TTK ${Math.round(avgTtk)}ms submitted.`);
        onSubmitted();
      }
    } catch {
      setSubmitState("error");
      setSubmitMsg("Network error. Try again.");
    }
  };

  return (
    <Panel>
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold">
          Flick Arena
        </div>
        <div className="text-xs font-mono text-muted-foreground">
          {hits.length} / {FLICK_TARGET_COUNT}
        </div>
      </div>

      <div
        ref={areaRef}
        className="relative w-full h-[26rem] rounded-2xl border border-border bg-[radial-gradient(circle_at_50%_50%,oklch(0.2_0.04_240)_0,oklch(0.14_0.025_260)_100%)] overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "linear-gradient(oklch(0.3 0.04 250 / 0.5) 1px, transparent 1px), linear-gradient(90deg, oklch(0.3 0.04 250 / 0.5) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        {running && (
          <button
            onMouseDown={onHit}
            className="absolute h-12 w-12 rounded-full bg-gradient-to-br from-cyan to-emerald neon-glow grid place-items-center -translate-x-1/2 -translate-y-1/2"
            style={{ left: pos.x, top: pos.y }}
          >
            <div className="h-3 w-3 rounded-full bg-background" />
          </button>
        )}
        {!running && (
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <Crosshair className="mx-auto h-10 w-10 text-cyan mb-3" />
              <div className="text-2xl font-bold">
                {hits.length === 0 ? "Ready" : `Avg TTK ${fmtMs(avgTtk)}`}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                {hits.length === 0
                  ? "Click START to spawn targets"
                  : `Best ${fmtMs(best)} · ${FLICK_TARGET_COUNT} targets`}
              </div>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  id="aim-flick-start-btn"
                  onClick={start}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-cyan to-emerald text-background px-5 py-2.5 font-bold"
                >
                  <Play className="h-4 w-4" /> {hits.length ? "Run again" : "Start"}
                </button>
                {hits.length > 0 && (
                  <button
                    onClick={reset}
                    className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="h-4 w-4" /> Reset
                  </button>
                )}
              </div>

              {/* Submit */}
              {isDone && (
                <div className="mt-4 space-y-2">
                  {user ? (
                    <button
                      id="aim-submit-btn"
                      onClick={handleSubmit}
                      disabled={submitState === "loading" || submitState === "success"}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-xl border px-5 py-2 text-sm font-semibold transition-all",
                        submitState === "success"
                          ? "border-emerald/50 bg-emerald/10 text-emerald"
                          : "border-cyan/40 bg-cyan/5 text-cyan hover:bg-cyan/10",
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
                    <p className="text-xs text-muted-foreground">
                      <a href="/login" className="text-cyan hover:underline">Sign in</a> to submit.
                    </p>
                  )}
                  {submitMsg && (
                    <p className={cn("text-xs", submitState === "success" ? "text-emerald" : "text-cyan")}>
                      {submitMsg}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        <div
          className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-cyan to-emerald transition-[width]"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <Stat label="Avg TTK" value={hits.length ? Math.round(avgTtk) : "—"} unit="ms" />
        <Stat label="Best" value={hits.length ? Math.round(best) : "—"} unit="ms" accent="emerald" />
        <Stat label="Hits" value={hits.length} accent="magenta" />
      </div>
    </Panel>
  );
}

/* ---------- Tracking ---------- */

function TrackingMode({ onSubmitted }: { onSubmitted: () => void }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [running, setRunning] = useState(false);
  const [pos, setPos] = useState({ x: 100, y: 100 });
  const [accuracy, setAccuracy] = useState(0);
  const [duration] = useState(15);
  const [elapsed, setElapsed] = useState(0);

  const [submitState, setSubmitState] = useState<
    "idle" | "loading" | "success" | "error" | "not_best"
  >("idle");
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);

  const { user } = useAuth();

  const dirRef = useRef({ x: 1, y: 1, speed: 220 });
  const lastFrame = useRef(0);
  const heldRef = useRef(false);
  const onTargetRef = useRef(false);
  const heldMsRef = useRef(0);
  const accurateMsRef = useRef(0);
  const startRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const posRef = useRef(pos);

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  const stop = () => {
    setRunning(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  };

  useEffect(() => () => stop(), []);

  const start = () => {
    const el = areaRef.current;
    if (!el) return;
    heldMsRef.current = 0;
    accurateMsRef.current = 0;
    startRef.current = performance.now();
    lastFrame.current = performance.now();
    setAccuracy(0);
    setElapsed(0);
    setRunning(true);
    setSubmitState("idle");
    setSubmitMsg(null);
    dirRef.current = { x: Math.random() > 0.5 ? 1 : -1, y: Math.random() > 0.5 ? 1 : -1, speed: 240 };
    setPos({ x: el.clientWidth / 2, y: el.clientHeight / 2 });
    loop();
  };

  const loop = () => {
    const el = areaRef.current;
    if (!el) return;
    const now = performance.now();
    const dt = (now - lastFrame.current) / 1000;
    lastFrame.current = now;

    const w = el.clientWidth, h = el.clientHeight;
    const r = 28;
    let { x, y } = posRef.current;
    const d = dirRef.current;
    x += d.x * d.speed * dt;
    y += d.y * d.speed * dt;
    if (Math.random() < 0.02) d.x += rand(-0.2, 0.2);
    if (Math.random() < 0.02) d.y += rand(-0.2, 0.2);
    const mag = Math.hypot(d.x, d.y) || 1;
    d.x /= mag; d.y /= mag;
    if (x < r) { x = r; d.x = Math.abs(d.x); }
    if (x > w - r) { x = w - r; d.x = -Math.abs(d.x); }
    if (y < r) { y = r; d.y = Math.abs(d.y); }
    if (y > h - r) { y = h - r; d.y = -Math.abs(d.y); }
    posRef.current = { x, y };
    setPos({ x, y });

    if (heldRef.current) {
      heldMsRef.current += dt * 1000;
      if (onTargetRef.current) accurateMsRef.current += dt * 1000;
    }

    const e = (now - startRef.current) / 1000;
    setElapsed(Math.min(e, duration));
    if (heldMsRef.current > 0) {
      setAccuracy(clamp((accurateMsRef.current / heldMsRef.current) * 100, 0, 100));
    }

    if (e >= duration) {
      stop();
      return;
    }
    rafRef.current = requestAnimationFrame(loop);
  };

  const onDown = () => { heldRef.current = true; };
  const onUp = () => { heldRef.current = false; };
  const onMove = (e: React.MouseEvent) => {
    const el = areaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const dist = Math.hypot(mx - posRef.current.x, my - posRef.current.y);
    onTargetRef.current = dist <= 28;
  };
  const onLeave = () => { onTargetRef.current = false; heldRef.current = false; };

  const isDone = !running && elapsed >= duration;

  const handleSubmit = async () => {
    if (!user) return;
    setSubmitState("loading");
    try {
      const res = await submitAimTrackingScore({
        data: {
          accuracy,
          onTargetSec: accurateMsRef.current / 1000,
          heldSec: heldMsRef.current / 1000,
        },
      });
      if (!res.ok) {
        setSubmitState("error");
        setSubmitMsg(res.error ?? "Submission failed.");
      } else if (!res.updated) {
        setSubmitState("not_best");
        setSubmitMsg(`Not a new PB — your best is ${res.previous?.toFixed(1)}% accuracy.`);
      } else {
        setSubmitState("success");
        setSubmitMsg(`New PB! Accuracy ${accuracy.toFixed(1)}% submitted.`);
        onSubmitted();
      }
    } catch {
      setSubmitState("error");
      setSubmitMsg("Network error. Try again.");
    }
  };

  return (
    <Panel>
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold">
          Tracking Arena
        </div>
        <div className="text-xs font-mono text-muted-foreground">
          {fmt(elapsed, 1)}s / {duration}s
        </div>
      </div>

      <div
        ref={areaRef}
        onMouseDown={onDown}
        onMouseUp={onUp}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        className="relative w-full h-[26rem] rounded-2xl border border-border overflow-hidden cursor-crosshair bg-[radial-gradient(circle_at_50%_50%,oklch(0.2_0.04_240)_0,oklch(0.14_0.025_260)_100%)]"
      >
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "linear-gradient(oklch(0.3 0.04 250 / 0.5) 1px, transparent 1px), linear-gradient(90deg, oklch(0.3 0.04 250 / 0.5) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        {running ? (
          <div
            className={cn(
              "absolute h-14 w-14 rounded-full -translate-x-1/2 -translate-y-1/2 grid place-items-center pointer-events-none transition-colors",
              onTargetRef.current && heldRef.current
                ? "bg-emerald neon-glow"
                : "bg-gradient-to-br from-cyan to-emerald/60",
            )}
            style={{ left: pos.x, top: pos.y }}
          >
            <div className="h-4 w-4 rounded-full bg-background" />
          </div>
        ) : (
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <Target className="mx-auto h-10 w-10 text-cyan mb-3" />
              <div className="text-2xl font-bold">
                {heldMsRef.current > 0 ? `${fmt(accuracy, 1)}% accuracy` : "Ready"}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                {heldMsRef.current > 0
                  ? "Run again to improve your tracking"
                  : "Hold left-click on the moving orb for 15s"}
              </div>
              <div className="mt-4 flex flex-col items-center gap-3">
                <button
                  id="aim-tracking-start-btn"
                  onClick={start}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-cyan to-emerald text-background px-5 py-2.5 font-bold"
                >
                  <Play className="h-4 w-4" /> {heldMsRef.current > 0 ? "Retry" : "Start"}
                </button>

                {/* Submit Section */}
                {isDone && (
                  <div className="space-y-2">
                    {user ? (
                      <button
                        id="aim-tracking-submit-btn"
                        onClick={handleSubmit}
                        disabled={submitState === "loading" || submitState === "success"}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-xl border px-5 py-2 text-sm font-semibold transition-all",
                          submitState === "success"
                            ? "border-emerald/50 bg-emerald/10 text-emerald"
                            : "border-cyan/40 bg-cyan/5 text-cyan hover:bg-cyan/10",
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
                      <p className="text-xs text-muted-foreground">
                        <a href="/login" className="text-cyan hover:underline">Sign in</a> to submit.
                      </p>
                    )}
                    {submitMsg && (
                      <p className={cn("text-xs", submitState === "success" ? "text-emerald" : "text-cyan")}>
                        {submitMsg}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        <div
          className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-cyan to-emerald transition-[width]"
          style={{ width: `${(elapsed / duration) * 100}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <Stat label="Accuracy" value={fmt(accuracy, 1)} unit="%" accent="emerald" />
        <Stat label="On-target" value={fmt(accurateMsRef.current / 1000, 1)} unit="s" />
        <Stat label="Held" value={fmt(heldMsRef.current / 1000, 1)} unit="s" accent="magenta" />
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <Activity className="h-3.5 w-3.5 text-cyan" />
        Accuracy = on-target hold time ÷ total hold time
      </div>
    </Panel>
  );
}
