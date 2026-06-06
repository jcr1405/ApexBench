import { type ReactNode, useState, useEffect } from "react";
import {
  MousePointerClick,
  Zap,
  Crosshair,
  Keyboard,
  Grid3x3,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CpsTest } from "./CpsTest";
import { ReactionTest } from "./ReactionTest";
import { AimTest } from "./AimTest";
import { SpacebarTest } from "./SpacebarTest";
import { RolloverTest } from "./RolloverTest";
import { AuthHeader } from "./AuthHeader";
import { AuthProvider } from "@/context/auth";

type ModuleId = "cps" | "reaction" | "aim" | "spacebar" | "rollover";

const MODULES: { id: ModuleId; label: string; icon: typeof Zap; desc: string }[] = [
  { id: "cps", label: "CPS Test", icon: MousePointerClick, desc: "Click velocity & jitter" },
  { id: "reaction", label: "Reaction", icon: Zap, desc: "Visual reflex latency" },
  { id: "aim", label: "Aim Lab", icon: Crosshair, desc: "Flick & tracking sandbox" },
  { id: "spacebar", label: "Spacebar", icon: Keyboard, desc: "Tap endurance" },
  { id: "rollover", label: "NKRO Matrix", icon: Grid3x3, desc: "Key rollover & ghosting" },
];

export function ApexShell() {
  return (
    <AuthProvider>
      <ApexShellInner />
    </AuthProvider>
  );
}

function ApexShellInner() {
  const [active, setActive] = useState<ModuleId>("cps");
  const activeMod = MODULES.find((m) => m.id === active)!;

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-72 shrink-0 flex-col border-r border-border/60 px-5 py-7 sticky top-0 h-screen">
        <div className="flex items-center gap-2 mb-10">
          <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-cyan to-emerald grid place-items-center neon-glow">
            <Activity className="h-5 w-5 text-background" strokeWidth={3} />
          </div>
          <div>
            <div className="font-bold tracking-tight text-lg leading-none">
              <span className="neon-text">APEX</span>BENCH
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-1">
              Performance Suite
            </div>
          </div>
        </div>

        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-3 px-2">
          Modules
        </div>
        <nav className="flex flex-col gap-1">
          {MODULES.map((m) => {
            const Icon = m.icon;
            const isActive = m.id === active;
            return (
              <button
                key={m.id}
                onClick={() => setActive(m.id)}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all border border-transparent",
                  isActive
                    ? "glass-panel border-cyan/40 text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-card/40",
                )}
              >
                <div
                  className={cn(
                    "h-8 w-8 rounded-lg grid place-items-center transition",
                    isActive
                      ? "bg-gradient-to-br from-cyan to-emerald text-background"
                      : "bg-card/60 text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.4} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">{m.label}</div>
                  <div className="text-[11px] text-muted-foreground truncate">{m.desc}</div>
                </div>
                {isActive && <div className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_10px] shadow-cyan" />}
              </button>
            );
          })}
        </nav>

        {/* Auth section at bottom of sidebar */}
        <div className="mt-auto pt-6 space-y-3">
          <AuthHeader />
          <div className="text-[10px] text-muted-foreground/70 tracking-wider uppercase px-1">
            v1.0 · Built for speed
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0">
        {/* Mobile top nav */}
        <div className="lg:hidden flex gap-2 overflow-x-auto px-4 py-3 border-b border-border/60 sticky top-0 bg-background/80 backdrop-blur-xl z-20">
          {MODULES.map((m) => {
            const Icon = m.icon;
            const isActive = m.id === active;
            return (
              <button
                key={m.id}
                onClick={() => setActive(m.id)}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-lg whitespace-nowrap text-xs font-semibold border",
                  isActive
                    ? "bg-gradient-to-br from-cyan to-emerald text-background border-transparent"
                    : "border-border text-muted-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {m.label}
              </button>
            );
          })}
        </div>

        <div className="px-6 lg:px-10 py-8 lg:py-10 max-w-7xl">
          <Header label={activeMod.label} desc={activeMod.desc} />
          <div className="mt-8">
            {active === "cps" && <CpsTest />}
            {active === "reaction" && <ReactionTest />}
            {active === "aim" && <AimTest />}
            {active === "spacebar" && <SpacebarTest />}
            {active === "rollover" && <RolloverTest />}
          </div>
        </div>
      </main>
    </div>
  );
}

function Header({ label, desc }: { label: string; desc: string }) {
  // Must be client-only — server and browser render different timestamps,
  // which causes React hydration error #418.
  const [time, setTime] = useState("");
  useEffect(() => {
    setTime(new Date().toLocaleTimeString());
    const id = setInterval(() => setTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald animate-pulse" /> Live module
        </div>
        <h1 className="mt-2 text-4xl lg:text-5xl font-bold tracking-tight">
          {label}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">{desc}</p>
      </div>
      {/* Render nothing on the server (empty string) so client hydration matches */}
      <div className="glass-panel rounded-xl px-4 py-2 text-xs font-mono tracking-wider text-muted-foreground">
        {time ? `SESSION · ${time}` : "SESSION"}
      </div>
    </div>
  );
}

export function Panel({
  children,
  className,
  title,
  hint,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  hint?: string;
}) {
  return (
    <div className={cn("glass-panel rounded-2xl p-5 lg:p-6", className)}>
      {title && (
        <div className="flex items-center justify-between mb-4">
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold">
            {title}
          </div>
          {hint && <div className="text-[11px] text-muted-foreground/80">{hint}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  unit,
  accent = "cyan",
}: {
  label: string;
  value: string | number;
  unit?: string;
  accent?: "cyan" | "emerald" | "magenta";
}) {
  const accentClass = {
    cyan: "from-cyan to-cyan/40",
    emerald: "from-emerald to-emerald/40",
    magenta: "from-magenta to-magenta/40",
  }[accent];
  return (
    <div className="glass-panel rounded-xl p-4 relative overflow-hidden">
      <div className={cn("absolute inset-x-0 top-0 h-px bg-gradient-to-r opacity-80", accentClass)} />
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <div className="text-3xl font-bold font-mono tracking-tight">{value}</div>
        {unit && <div className="text-xs text-muted-foreground">{unit}</div>}
      </div>
    </div>
  );
}
