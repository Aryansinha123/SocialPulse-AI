import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

export const COOKIE = "adintel_session";
export const SESSION_SECONDS = 2 * 24 * 60 * 60;
export const authRequired = () => process.env.NODE_ENV === "production" || process.env.AUTH_REQUIRED === "true" || Boolean(process.env.MONGODB_URI?.trim());
export const authConfigured = () => Boolean(process.env.MONGODB_URI?.trim() && (process.env.JWT_SECRET || "").length >= 32);
const secret = () => {
  if (!authConfigured()) throw new Error("Authentication is not configured.");
  return new TextEncoder().encode(process.env.JWT_SECRET);
};
export const normalizeEmail = (value) => String(value ?? "").trim().toLowerCase();
export const validEmail = (email) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
export const normalizeName = (value) => String(value ?? "").trim().replace(/\s+/g, " ");
export const validName = (name) => name.length >= 2 && name.length <= 80;
export const validPassword = (password) => typeof password === "string" && password.length >= 10 && Buffer.byteLength(password, "utf8") <= 72;
export const hashPassword = (password) => bcrypt.hash(password, 12);
export const matchesPassword = (password, hash) => bcrypt.compare(password, hash);
export async function signSession(userId, sessionId) {
  return new SignJWT({ sid: sessionId }).setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("adintel").setAudience("adintel-web").setSubject(String(userId))
    .setIssuedAt().setExpirationTime(`${SESSION_SECONDS}s`).sign(secret());
}
export async function verifySession(token) {
  if (!token || !authConfigured()) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], issuer: "adintel", audience: "adintel-web", requiredClaims: ["sub", "iat", "exp", "sid"] });
    return /^[a-f0-9]{24}$/.test(payload.sub) && /^[a-f0-9-]{36}$/.test(payload.sid) ? payload : null;
  } catch { return null; }
}
