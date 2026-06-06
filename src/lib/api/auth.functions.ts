// auth.functions.ts — TanStack Start server functions for authentication.
// All handlers run server-only; credentials never reach the browser.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { generateSalt, hashPassword, signToken, verifyPassword, verifyToken } from "../auth.server";
import { createUser, getUserByUsername } from "../dynamodb.server";
import { getJwtSecret } from "../config.server";

const SESSION_COOKIE = "apex_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

// ─── Username / Password Rules ────────────────────────────────────────────────

const usernameSchema = z
  .string()
  .min(3, "Username must be at least 3 characters")
  .max(20, "Username must be at most 20 characters")
  .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores");

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password too long");

// ─── Register ─────────────────────────────────────────────────────────────────

export const registerUser = createServerFn({ method: "POST" })
  .inputValidator(z.object({ username: usernameSchema, password: passwordSchema }))
  .handler(async ({ data }) => {
    const { username, password } = data;

    const existing = await getUserByUsername(username);
    if (existing) {
      return { ok: false as const, error: "Username is already taken." };
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(password, salt);

    try {
      await createUser(username, passwordHash, salt);
    } catch {
      return { ok: false as const, error: "Username is already taken." };
    }

    const token = await signToken(username, getJwtSecret());
    setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
      secure: true,
    });

    return { ok: true as const, username };
  });

// ─── Login ────────────────────────────────────────────────────────────────────

export const loginUser = createServerFn({ method: "POST" })
  .inputValidator(z.object({ username: usernameSchema, password: passwordSchema }))
  .handler(async ({ data }) => {
    const { username, password } = data;

    const user = await getUserByUsername(username);
    if (!user) {
      // Constant-time: still hash to prevent timing attacks that reveal existence
      await hashPassword(password, "00".repeat(32));
      return { ok: false as const, error: "Invalid username or password." };
    }

    const valid = await verifyPassword(password, user.salt, user.passwordHash);
    if (!valid) {
      return { ok: false as const, error: "Invalid username or password." };
    }

    const token = await signToken(username, getJwtSecret());
    setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
      secure: true,
    });

    return { ok: true as const, username };
  });

// ─── Logout ───────────────────────────────────────────────────────────────────

export const logoutUser = createServerFn({ method: "POST" }).handler(async () => {
  deleteCookie(SESSION_COOKIE);
  return { ok: true as const };
});

// ─── Get Current User ─────────────────────────────────────────────────────────

export const getMe = createServerFn({ method: "GET" }).handler(async () => {
  const token = getCookie(SESSION_COOKIE);
  if (!token) return null;

  const payload = await verifyToken(token, getJwtSecret());
  if (!payload) return null;

  return { username: payload.username };
});
