// auth.server.ts — Server-only auth helpers using Web Crypto API (CF Workers compatible).
// NO bcrypt — uses PBKDF2 via SubtleCrypto which is available in all modern runtimes.

import { SignJWT, jwtVerify } from "jose";

const PBKDF2_ITERATIONS = 100_000;
const HASH_ALGO = "SHA-256";
const SALT_LENGTH = 32; // bytes

// ─── Helpers ────────────────────────────────────────────────────────────────

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ─── Salt ───────────────────────────────────────────────────────────────────

export function generateSalt(): string {
  const bytes = new Uint8Array(SALT_LENGTH);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

// ─── Password Hashing ────────────────────────────────────────────────────────

export async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: hexToBytes(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: HASH_ALGO,
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function verifyPassword(
  password: string,
  salt: string,
  storedHash: string,
): Promise<boolean> {
  const hash = await hashPassword(password, salt);
  // Timing-safe comparison via SubtleCrypto HMAC trick
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode("timing-safe"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const [sig1, sig2] = await Promise.all([
    crypto.subtle.sign("HMAC", key, enc.encode(hash)),
    crypto.subtle.sign("HMAC", key, enc.encode(storedHash)),
  ]);
  const a = new Uint8Array(sig1);
  const b = new Uint8Array(sig2);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// ─── JWT ─────────────────────────────────────────────────────────────────────

export async function signToken(username: string, secret: string): Promise<string> {
  const secretKey = new TextEncoder().encode(secret);
  return new SignJWT({ username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey);
}

export async function verifyToken(
  token: string,
  secret: string,
): Promise<{ username: string } | null> {
  try {
    const secretKey = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, secretKey);
    if (typeof payload.username !== "string") return null;
    return { username: payload.username };
  } catch {
    return null;
  }
}
