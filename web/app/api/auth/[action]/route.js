import { NextResponse } from "next/server";
import { COOKIE, SESSION_SECONDS, authConfigured } from "../../../../lib/auth-core.mjs";
import { AuthError, authState, register, login, revoke, updateProfile } from "../../../../lib/auth-db.mjs";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
const json = (data, status = 200) => NextResponse.json(data, { status, headers });
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" };
const token = (request) => request.cookies.get(COOKIE)?.value;
function sameOrigin(request) {
  const origin = request.headers.get("origin");
  return origin === (process.env.AUTH_ORIGIN || request.nextUrl.origin);
}
function checkOrigin(request) {
  if (!sameOrigin(request)) throw new AuthError(403, "Request origin is not allowed.");
}
async function body(request) {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new AuthError(415, "JSON required.");
  const text = await request.text();
  if (text.length > 4096) throw new AuthError(413, "Request is too large.");
  try {
    const input = JSON.parse(text);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error();
    return input;
  } catch { throw new AuthError(400, "Invalid request."); }
}
function errorResponse(error) {
  if (error instanceof AuthError) return json({ error: error.message }, error.status);
  return json({ error: "Account service is temporarily unavailable." }, 503);
}
export async function GET(request, { params }) {
  const { action } = await params;
  if (action !== "me") return json({ error: "Not found." }, 404);
  return json(await authState(token(request)));
}
export async function POST(request, { params }) {
  const { action } = await params;
  try {
    checkOrigin(request);
    if (action === "logout") {
      await revoke(token(request));
      const response = json({ ok: true });
      response.cookies.set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
      return response;
    }
    if (!["login", "register"].includes(action)) return json({ error: "Not found." }, 404);
    if (!authConfigured()) throw new AuthError(503, "MongoDB and JWT secret must be configured before signing in.");
    const input = await body(request);
    const result = await (action === "register" ? register(input) : login(input));
    const response = json({ user: result.user }, action === "register" ? 201 : 200);
    response.cookies.set(COOKIE, result.token, { ...cookieOptions, maxAge: SESSION_SECONDS });
    return response;
  } catch (error) { return errorResponse(error); }
}
export async function PATCH(request, { params }) {
  const { action } = await params;
  if (action !== "profile") return json({ error: "Not found." }, 404);
  try { checkOrigin(request); return json({ user: await updateProfile(token(request), await body(request)) }); }
  catch (error) { return errorResponse(error); }
}
