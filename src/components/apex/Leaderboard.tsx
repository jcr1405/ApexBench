// Leaderboard.tsx — Reusable leaderboard panel for any test type.
// Fetches top N scores and highlights the logged-in user's row.

import { useEffect, useState, useCallback } from "react";
import { Trophy, Medal, Crown, RefreshCw, Lock } from "lucide-react";
import { Panel } from "./Shell";
import { cn } from "@/lib/utils";
import { getLeaderboard } from "@/lib/api/leaderboard.functions";
import { useAuth } from "@/context/auth";
import type { TopEntry } from "@/lib/dynamodb.server";

type LeaderboardTest =
  | "cps_1s"
  | "cps_3s"
  | "cps_5s"
  | "cps_10s"
  | "reaction"
  | "aim_flick"
  | "aim_tracking"
  | "spacebar";

type Props = {
  test?: LeaderboardTest;
  testType?: LeaderboardTest;
  label: string;
  scoreFormatter: (score: number) => string;
  scoreUnit?: string;
  /** Is this a "lower is better" test? (reaction, aim TTK) */
  lowerIsBetter?: boolean;
  /** If set, this score was just submitted — triggers a refresh */
  freshScore?: number;
};

const RANK_ICONS = [
  <Crown className="h-4 w-4 text-yellow-400" key="1" />,
  <Medal className="h-4 w-4 text-slate-300" key="2" />,
  <Medal className="h-4 w-4 text-amber-600" key="3" />,
];

export function Leaderboard({
  test,
  testType,
  label,
  scoreFormatter,
  scoreUnit,
  lowerIsBetter = false,
  freshScore,
}: Props) {
  const activeTest = testType || test;
  if (!activeTest) {
    throw new Error("Leaderboard component requires either 'test' or 'testType' prop.");
  }

  const { user } = useAuth();
  const [entries, setEntries] = useState<TopEntry[]>([]);
  const [userBest, setUserBest] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getLeaderboard({ data: { test: activeTest, limit: 10 } });
      setEntries(res.entries);
      setUserBest(res.userBest);
    } catch (e) {
      setError("Failed to load leaderboard.");
    } finally {
      setLoading(false);
    }
  }, [activeTest]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  // Refresh when a fresh score comes in
  useEffect(() => {
    if (freshScore !== undefined) fetch();
  }, [freshScore, fetch]);

  return (
    <Panel title={`${label} Leaderboard`} hint="Top 10 globally">
      {/* User's personal best badge */}
      {user && userBest !== null && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-cyan/30 bg-cyan/5 px-3 py-2 text-sm">
          <Trophy className="h-3.5 w-3.5 text-cyan shrink-0" />
          <span className="text-muted-foreground text-xs">Your best:</span>
          <span className="font-bold font-mono text-cyan">
            {scoreFormatter(userBest)}{scoreUnit ? ` ${scoreUnit}` : ""}
          </span>
        </div>
      )}
      {!user && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-border bg-card/40 px-3 py-2 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          Sign in to submit your score and appear on the leaderboard.
        </div>
      )}

      {/* Entries */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 rounded-lg bg-card/40 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="text-sm text-destructive text-center py-6">{error}</div>
      ) : entries.length === 0 ? (
        <div className="text-sm text-muted-foreground/70 text-center py-8">
          No scores yet. Be the first!
        </div>
      ) : (
        <ul className="space-y-1.5">
          {entries.map((entry, i) => {
            const isMe = user?.username === entry.username;
            return (
              <li
                key={entry.username}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 border text-sm transition-all",
                  isMe
                    ? "border-cyan/50 bg-cyan/10"
                    : i < 3
                      ? "border-border/60 bg-card/60"
                      : "border-border/30 bg-card/30",
                )}
              >
                {/* Rank */}
                <div className="w-6 flex justify-center shrink-0">
                  {i < 3 ? (
                    RANK_ICONS[i]
                  ) : (
                    <span className="text-xs font-bold text-muted-foreground font-mono">
                      #{entry.rank}
                    </span>
                  )}
                </div>

                {/* Username */}
                <div className="flex-1 min-w-0">
                  <span
                    className={cn(
                      "font-semibold truncate",
                      isMe ? "text-cyan" : "text-foreground",
                      i === 0 && "text-yellow-400",
                    )}
                  >
                    {entry.username}
                  </span>
                  {isMe && (
                    <span className="ml-2 text-[10px] text-cyan/70 font-mono uppercase tracking-wide">
                      you
                    </span>
                  )}
                </div>

                {/* Score */}
                <div
                  className={cn(
                    "font-bold font-mono text-right",
                    i === 0 ? "text-yellow-400" : isMe ? "text-cyan" : "text-foreground",
                  )}
                >
                  {scoreFormatter(entry.score)}
                  {scoreUnit && (
                    <span className="ml-1 text-[10px] text-muted-foreground font-normal">
                      {scoreUnit}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Refresh */}
      <button
        onClick={fetch}
        id={`lb-refresh-${activeTest}`}
        disabled={loading}
        className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl border border-border py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-cyan/40 transition-all"
      >
        <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
        Refresh
      </button>
    </Panel>
  );
}
