// leaderboard.functions.ts — TanStack Start server functions for leaderboards.
// All submit functions: verify auth → anti-cheat → upsert if personal best.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getCookie } from "@tanstack/react-start/server";
import { verifyToken } from "../auth.server";
import { getJwtSecret } from "../config.server";
import {
  getTopScores,
  getUserBest,
  upsertScore,
  type LeaderboardTest,
  type TopEntry,
} from "../dynamodb.server";
import {
  validateCps,
  validateReaction,
  validateAim,
  validateAimTracking,
  validateSpacebar,
} from "../anti-cheat.server";

const SESSION_COOKIE = "apex_session";

// ─── Auth helper ─────────────────────────────────────────────────────────────

async function requireAuth(): Promise<string> {
  const token = getCookie(SESSION_COOKIE);
  if (!token) throw new Error("Not authenticated. Please log in to submit scores.");
  const payload = await verifyToken(token, getJwtSecret());
  if (!payload) throw new Error("Session expired. Please log in again.");
  return payload.username;
}

// ─── Get Leaderboard ─────────────────────────────────────────────────────────

export const getLeaderboard = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      test: z.enum([
        "cps_1s",
        "cps_3s",
        "cps_5s",
        "cps_10s",
        "reaction",
        "aim_flick",
        "aim_tracking",
        "spacebar",
      ]),
      limit: z.number().int().min(1).max(50).default(10),
    }),
  )
  .handler(async ({ data }): Promise<{ entries: TopEntry[]; userBest: number | null }> => {
    const test = data.test as LeaderboardTest;

    // Try to get the current user's best (optional — not required to view)
    let userBest: number | null = null;
    try {
      const token = getCookie(SESSION_COOKIE);
      if (token) {
        const payload = await verifyToken(token, getJwtSecret());
        if (payload) {
          const entry = await getUserBest(test, payload.username);
          userBest = entry?.score ?? null;
        }
      }
    } catch {
      // Not logged in — that's fine for viewing leaderboard
    }

    const entries = await getTopScores(test, data.limit);
    return { entries, userBest };
  });

// ─── Submit CPS Score ─────────────────────────────────────────────────────────

export const submitCpsScore = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      avgCps: z.number().positive(),
      clicks: z.number().int().positive(),
      duration: z.number().positive(),
      intervals: z.array(z.number()).min(0).max(2000),
      peak: z.number().nonnegative(),
      jitter: z.number().nonnegative(),
    }),
  )
  .handler(async ({ data }) => {
    const username = await requireAuth();

    const check = validateCps({
      avgCps: data.avgCps,
      clicks: data.clicks,
      duration: data.duration,
      intervals: data.intervals,
    });
    if (!check.ok) return { ok: false as const, error: check.reason };

    const duration = data.duration;
    const testKey: LeaderboardTest =
      duration === 1 ? "cps_1s" :
      duration === 3 ? "cps_3s" :
      duration === 5 ? "cps_5s" :
      duration === 10 ? "cps_10s" : "cps_5s";

    const result = await upsertScore(testKey, username, data.avgCps, {
      clicks: data.clicks,
      duration: data.duration,
      peak: data.peak,
      jitter: data.jitter,
    });

    return { ok: true as const, ...result };
  });

// ─── Submit Reaction Score ────────────────────────────────────────────────────

export const submitReactionScore = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      bestMs: z.number().positive(),
      avgMs: z.number().positive(),
      attempts: z.number().int().positive(),
    }),
  )
  .handler(async ({ data }) => {
    const username = await requireAuth();

    const check = validateReaction(data);
    if (!check.ok) return { ok: false as const, error: check.reason };

    const result = await upsertScore("reaction", username, data.bestMs, {
      avgMs: data.avgMs,
      attempts: data.attempts,
    });

    return { ok: true as const, ...result };
  });

// ─── Submit Aim Score ─────────────────────────────────────────────────────────

export const submitAimScore = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      avgTtk: z.number().positive(),
      bestTtk: z.number().positive(),
      hits: z.number().int().positive(),
    }),
  )
  .handler(async ({ data }) => {
    const username = await requireAuth();

    const check = validateAim(data);
    if (!check.ok) return { ok: false as const, error: check.reason };

    // Score = avgTtk (lower is better for reaction/aim)
    const result = await upsertScore("aim_flick", username, data.avgTtk, {
      bestTtk: data.bestTtk,
      hits: data.hits,
    });

    return { ok: true as const, ...result };
  });

// ─── Submit Spacebar Score ────────────────────────────────────────────────────

export const submitSpacebarScore = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      hits: z.number().int().positive(),
      hps: z.number().positive(),
      duration: z.number().positive(),
    }),
  )
  .handler(async ({ data }) => {
    const username = await requireAuth();

    const check = validateSpacebar(data);
    if (!check.ok) return { ok: false as const, error: check.reason };

    const result = await upsertScore("spacebar", username, data.hits, {
      hps: data.hps,
      duration: data.duration,
    });

    return { ok: true as const, ...result };
  });

// ─── Submit Aim Tracking Score ───────────────────────────────────────────────

export const submitAimTrackingScore = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      accuracy: z.number().nonnegative(),
      onTargetSec: z.number().nonnegative(),
      heldSec: z.number().nonnegative(),
    }),
  )
  .handler(async ({ data }) => {
    const username = await requireAuth();

    const check = validateAimTracking(data);
    if (!check.ok) return { ok: false as const, error: check.reason };

    const result = await upsertScore("aim_tracking", username, data.accuracy, {
      onTargetSec: data.onTargetSec,
      heldSec: data.heldSec,
    });

    return { ok: true as const, ...result };
  });
