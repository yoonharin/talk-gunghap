/**
 * GET /api/share/{id} — 짧은 공유 링크의 리포트 데이터 (없거나 1일이 지났으면 404).
 */

import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-guard";
import { rateLimit } from "@/lib/rate-limit";
import { loadShare, SHARE_ID_PATTERN } from "@/lib/share-store";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`share-get:${ip}`, 60, 60_000).ok) return apiError(429, "RATE_LIMITED", "요청이 너무 많아요.");

  const { id } = await ctx.params;
  if (!SHARE_ID_PATTERN.test(id)) return apiError(404, "NOT_FOUND", "링크를 찾을 수 없어요.");
  try {
    const data = await loadShare(id);
    if (!data) return apiError(404, "NOT_FOUND", "링크를 찾을 수 없어요.");
    return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[share] load failed", e instanceof Error ? e.message : e);
    return apiError(502, "SHARE_LOAD_FAILED", "링크를 불러오지 못했어요.");
  }
}
