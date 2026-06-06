import { useEffect, useRef, useState } from "react";
import { Grid3x3, RotateCcw, Trophy, AlertCircle } from "lucide-react";
import { Panel, Stat } from "./Shell";
import { cn } from "@/lib/utils";

// Compact keyboard layout. Each row is a list of [code, label, widthUnits].
type Key = [string, string, number];
const ROWS: Key[][] = [
  [
    ["Escape", "Esc", 1],
    ["F1", "F1", 1], ["F2", "F2", 1], ["F3", "F3", 1], ["F4", "F4", 1],
    ["F5", "F5", 1], ["F6", "F6", 1], ["F7", "F7", 1], ["F8", "F8", 1],
    ["F9", "F9", 1], ["F10", "F10", 1], ["F11", "F11", 1], ["F12", "F12", 1],
  ],
  [
    ["Backquote", "`", 1],
    ["Digit1", "1", 1], ["Digit2", "2", 1], ["Digit3", "3", 1], ["Digit4", "4", 1],
    ["Digit5", "5", 1], ["Digit6", "6", 1], ["Digit7", "7", 1], ["Digit8", "8", 1],
    ["Digit9", "9", 1], ["Digit0", "0", 1], ["Minus", "-", 1], ["Equal", "=", 1],
    ["Backspace", "⌫", 2],
  ],
  [
    ["Tab", "Tab", 1.5],
    ["KeyQ", "Q", 1], ["KeyW", "W", 1], ["KeyE", "E", 1], ["KeyR", "R", 1], ["KeyT", "T", 1],
    ["KeyY", "Y", 1], ["KeyU", "U", 1], ["KeyI", "I", 1], ["KeyO", "O", 1], ["KeyP", "P", 1],
    ["BracketLeft", "[", 1], ["BracketRight", "]", 1], ["Backslash", "\\", 1.5],
  ],
  [
    ["CapsLock", "Caps", 1.75],
    ["KeyA", "A", 1], ["KeyS", "S", 1], ["KeyD", "D", 1], ["KeyF", "F", 1], ["KeyG", "G", 1],
    ["KeyH", "H", 1], ["KeyJ", "J", 1], ["KeyK", "K", 1], ["KeyL", "L", 1],
    ["Semicolon", ";", 1], ["Quote", "'", 1], ["Enter", "⏎", 2.25],
  ],
  [
    ["ShiftLeft", "Shift", 2.25],
    ["KeyZ", "Z", 1], ["KeyX", "X", 1], ["KeyC", "C", 1], ["KeyV", "V", 1], ["KeyB", "B", 1],
    ["KeyN", "N", 1], ["KeyM", "M", 1], ["Comma", ",", 1], ["Period", ".", 1], ["Slash", "/", 1],
    ["ShiftRight", "Shift", 2.75],
  ],
  [
    ["ControlLeft", "Ctrl", 1.4],
    ["MetaLeft", "Win", 1.2],
    ["AltLeft", "Alt", 1.2],
    ["Space", "Space", 6.5],
    ["AltRight", "Alt", 1.2],
    ["MetaRight", "Win", 1.2],
    ["ControlRight", "Ctrl", 1.4],
  ],
];

// Codes we proactively preventDefault on (avoid losing focus / scrolling)
const PREVENT = new Set([
  "Tab", "Space", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
  "MetaLeft", "MetaRight",
]);

export function RolloverTest() {
  const [active, setActive] = useState<Set<string>>(() => new Set());
  const [maxConcurrent, setMaxConcurrent] = useState(0);
  const [totalUnique, setTotalUnique] = useState<Set<string>>(() => new Set());
  const liveRef = useRef(active);
  liveRef.current = active;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      setActive((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        if (next.size > maxConcurrent) setMaxConcurrent(next.size);
        return next;
      });
      setTotalUnique((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });
    };
    const up = (e: KeyboardEvent) => {
      setActive((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };
    const blur = () => setActive(new Set());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [maxConcurrent]);

  const reset = () => {
    setMaxConcurrent(0);
    setTotalUnique(new Set());
    setActive(new Set());
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
      <Panel title="Diagnostics" className="xl:col-span-1 h-fit">
        <div className="flex flex-col gap-3">
          <Stat label="Current Keys Held" value={active.size} accent="cyan" />
          <Stat label="Peak Keys Registered" value={maxConcurrent} accent="emerald" />
        </div>
        <button
          onClick={reset}
          className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-cyan/40"
        >
          <RotateCcw className="h-4 w-4" /> Reset matrix
        </button>
        <p className="mt-4 text-xs text-muted-foreground leading-relaxed">
          Mash multiple keys simultaneously to test your hardware. This active monitor displays the exact number of concurrent physical inputs registered by your keyboard controller at this millisecond.
        </p>
      </Panel>

      <Panel className="xl:col-span-3">
        <div className="flex items-center justify-between mb-4">
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground font-semibold flex items-center gap-2">
            <Grid3x3 className="h-3.5 w-3.5 text-cyan" /> Key Matrix
          </div>
          <div className="text-[11px] text-muted-foreground">
            Press anywhere on the page to register
          </div>
        </div>

        <div className="space-y-1.5">
          {ROWS.map((row, ri) => (
            <div key={ri} className="flex gap-1.5">
              {row.map(([code, label, width]) => {
                const isOn = active.has(code);
                const seen = totalUnique.has(code);
                return (
                  <div
                    key={code}
                    style={{ flex: width }}
                    className={cn(
                      "h-11 rounded-md border text-xs font-mono font-semibold grid place-items-center transition-all duration-75 select-none",
                      isOn
                        ? "bg-gradient-to-br from-cyan to-emerald text-background border-transparent neon-glow scale-[0.96]"
                        : seen
                        ? "border-cyan/40 bg-cyan/5 text-foreground"
                        : "border-border bg-card/40 text-muted-foreground",
                    )}
                  >
                    {label}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className="mt-5 text-xs text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-gradient-to-br from-cyan to-emerald" /> Pressed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-cyan/40 bg-cyan/10" /> Previously seen
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-border bg-card/60" /> Idle
          </span>
        </div>
      </Panel>
    </div>
  );
}
