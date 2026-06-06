// anti-cheat.server.ts — Server-side score validation.
// Enforces physical human performance limits to reject bot/autoclicker submissions.

export type AntiCheatResult = { ok: true } | { ok: false; reason: string };

// ─── Physical limits ──────────────────────────────────────────────────────────

/** Max humanly possible sustained CPS (world record ~16, give generous headroom) */
const MAX_CPS = 25;
/** Fastest possible human reaction time (neurological lower bound ~80ms) */
const MIN_REACTION_MS = 80;
/** Fastest possible flick TTK for a human aimer */
const MIN_FLICK_TTK_MS = 60;
/** Max hits per second on spacebar (world record ~15, give headroom) */
const MAX_HPS = 20;

// ─── CPS Validation ───────────────────────────────────────────────────────────

export type CpsSubmission = {
  avgCps: number;
  clicks: number;
  duration: number; // seconds
  /** Array of inter-click intervals in ms — computed client-side */
  intervals: number[];
};

export function validateCps(data: CpsSubmission): AntiCheatResult {
  if (data.avgCps > MAX_CPS) {
    return { ok: false, reason: `CPS of ${data.avgCps.toFixed(1)} exceeds maximum possible (${MAX_CPS}).` };
  }
  if (data.clicks < 3) {
    return { ok: false, reason: "Too few clicks to record a meaningful score." };
  }
  if (![1, 3, 5, 10].includes(data.duration)) {
    return { ok: false, reason: "Invalid test duration." };
  }
  // Sanity: clicks / duration should be close to avgCps
  const computed = data.clicks / data.duration;
  if (Math.abs(computed - data.avgCps) > 2) {
    return { ok: false, reason: "CPS value doesn't match click count and duration." };
  }

  // Autoclicker detection: real humans have high variance in click intervals.
  // Autoclickers fire at a constant rate → extremely low stddev.
  if (data.intervals.length >= 15) {
    const mean = data.intervals.reduce((s, v) => s + v, 0) / data.intervals.length;
    const variance = data.intervals.reduce((s, v) => s + (v - mean) ** 2, 0) / data.intervals.length;
    const stddev = Math.sqrt(variance);
    if (stddev < 2) {
      return {
        ok: false,
        reason: "Click pattern is too regular — possible autoclicker detected.",
      };
    }
    // Check for impossibly fast bursts: >3 clicks in 1ms window
    const sorted = [...data.intervals].sort((a, b) => a - b);
    if (sorted[0] < 1 && data.intervals.length > 5) {
      return { ok: false, reason: "Impossibly fast click burst detected." };
    }
  }

  return { ok: true };
}

// ─── Reaction Validation ──────────────────────────────────────────────────────

export type ReactionSubmission = {
  bestMs: number;
  avgMs: number;
  attempts: number;
};

export function validateReaction(data: ReactionSubmission): AntiCheatResult {
  if (data.bestMs < MIN_REACTION_MS) {
    return {
      ok: false,
      reason: `Reaction time of ${Math.round(data.bestMs)}ms is below the human physiological limit (${MIN_REACTION_MS}ms).`,
    };
  }
  if (data.attempts < 3) {
    return { ok: false, reason: "Need at least 3 attempts to submit a score." };
  }
  if (data.avgMs < data.bestMs) {
    return { ok: false, reason: "Average cannot be faster than best." };
  }
  if (data.avgMs < MIN_REACTION_MS) {
    return { ok: false, reason: "Average reaction time below human limit." };
  }
  return { ok: true };
}

// ─── Aim / Flick Validation ───────────────────────────────────────────────────

export type AimSubmission = {
  avgTtk: number;
  bestTtk: number;
  hits: number;
};

export function validateAim(data: AimSubmission): AntiCheatResult {
  if (data.avgTtk < MIN_FLICK_TTK_MS) {
    return {
      ok: false,
      reason: `Average TTK of ${Math.round(data.avgTtk)}ms is below the human physiological limit (${MIN_FLICK_TTK_MS}ms).`,
    };
  }
  if (data.hits < 5) {
    return { ok: false, reason: "Need at least 5 hits to submit a score." };
  }
  if (data.bestTtk < MIN_FLICK_TTK_MS) {
    return { ok: false, reason: "Best TTK below human physiological limit." };
  }
  if (data.avgTtk < data.bestTtk) {
    return { ok: false, reason: "Average TTK cannot be faster than best TTK." };
  }
  return { ok: true };
}

export type AimTrackingSubmission = {
  accuracy: number;
  onTargetSec: number;
  heldSec: number;
};

export function validateAimTracking(data: AimTrackingSubmission): AntiCheatResult {
  if (data.accuracy < 0 || data.accuracy > 100) {
    return { ok: false, reason: "Invalid accuracy value." };
  }
  if (data.heldSec <= 0 || data.heldSec > 25) {
    return { ok: false, reason: "Invalid hold duration." };
  }
  if (data.onTargetSec < 0 || data.onTargetSec > data.heldSec + 0.5) {
    return { ok: false, reason: "On-target duration cannot exceed held duration." };
  }
  // Sanity check
  const computed = (data.onTargetSec / data.heldSec) * 100;
  if (Math.abs(computed - data.accuracy) > 5) {
    return { ok: false, reason: "Accuracy does not match target and hold durations." };
  }
  return { ok: true };
}

// ─── Spacebar Validation ──────────────────────────────────────────────────────

export type SpacebarSubmission = {
  hits: number;
  hps: number;
  duration: number;
};

export function validateSpacebar(data: SpacebarSubmission): AntiCheatResult {
  if (data.hps > MAX_HPS) {
    return {
      ok: false,
      reason: `${data.hps.toFixed(1)} hits/sec exceeds the maximum possible (${MAX_HPS}).`,
    };
  }
  if (data.hits < 5) {
    return { ok: false, reason: "Too few hits to record a score." };
  }
  if (data.duration !== 5) {
    return { ok: false, reason: "Invalid test duration." };
  }
  // Sanity check
  const computed = data.hits / data.duration;
  if (Math.abs(computed - data.hps) > 1) {
    return { ok: false, reason: "HPS value doesn't match hit count and duration." };
  }
  return { ok: true };
}
