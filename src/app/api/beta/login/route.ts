/**
 * POST /api/beta/login — 베타 초대 코드 확인 후 접근 쿠키 발급.
 * 본문: { code: string }
 */

import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-guard";
import { BETA_COOKIE, BETA_COOKIE_MAX_AGE, isBetaGateEnabled, issueBetaCookie } from "@/lib/beta-access";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!isBetaGateEnabled()) return NextResponse.json({ ok: true });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  // 코드 무작위 대입을 막기 위해 10분에 10번까지
  if (!rateLimit(`beta-login:${ip}`, 10, 10 * 60_000).ok) {
    return apiError(429, "RATE_LIMITED", "시도가 너무 많아요. 10분 뒤에 다시 해 주세요.");
  }

  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const value = typeof body?.code === "string" ? await issueBetaCookie(body.code) : null;
  if (!value) return apiError(401, "WRONG_CODE", "초대 코드가 맞지 않아요.");

  const res = NextResponse.json({ ok: true });
  res.cookies.set(BETA_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: BETA_COOKIE_MAX_AGE,
  });
  return res;
}
