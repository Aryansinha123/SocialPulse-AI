import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const api = process.env.ADINTEL_API_URL || "http://127.0.0.1:8000";
function unavailable() {
  return NextResponse.json({ detail: { message: "The engagement API is offline. Start it locally, then retry." } }, { status: 502 });
}
async function get(path, options = {}) {
  return fetch(new URL(path, api), { ...options, cache: "no-store", signal: AbortSignal.timeout(7000) });
}
export async function GET() {
  try {
    const [health, metrics] = await Promise.all([get("/health"), get("/metrics")]);
    if (!health.ok || !metrics.ok) return unavailable();
    return NextResponse.json({ health: await health.json(), metrics: await metrics.json() });
  } catch { return unavailable(); }
}
export async function POST(request) {
  let input;
  try { input = await request.json(); } catch {
    return NextResponse.json({ detail: { message: "Expected a JSON form body." } }, { status: 400 });
  }
  try {
    const response = await get("/predict-engagement", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch { return unavailable(); }
}

