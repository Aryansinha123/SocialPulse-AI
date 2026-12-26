import { NextResponse } from "next/server";
import { COOKIE, authRequired } from "./lib/auth-core.mjs";
import { authState } from "./lib/auth-db.mjs";

export async function proxy(request) {
  const path = request.nextUrl.pathname;
  if (!authRequired() || path === "/login" || path === "/register" || path.startsWith("/api/auth/")) return NextResponse.next();
  const state = await authState(request.cookies.get(COOKIE)?.value);
  if (state.user) return NextResponse.next();
  const unavailable = !state.configured || state.unavailable;
  if (path.startsWith("/api/") || request.method !== "GET" || request.headers.get("accept")?.includes("application/json")) {
    return NextResponse.json({ error: unavailable ? "Account service unavailable." : "Sign in required." }, { status: unavailable ? 503 : 401, headers: { "Cache-Control": "no-store" } });
  }
  const url = new URL("/login", request.url);
  if (unavailable) url.searchParams.set("unavailable", "1");
  return NextResponse.redirect(url);
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)"] };
