export const fmt = (n: number, digits = 2) =>
  Number.isFinite(n) ? n.toFixed(digits) : "—";

export const fmtMs = (n: number) => (Number.isFinite(n) ? `${Math.round(n)} ms` : "—");

export const rand = (min: number, max: number) => Math.random() * (max - min) + min;

export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
