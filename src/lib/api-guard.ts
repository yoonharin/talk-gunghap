/**
 * API 공통 검사: 같은 출처, JSON 형식, 요청 제한, 본문 크기 (서버 전용).
 */

import { NextResponse } from "next/server";
import { hasBetaAccess } from "@/lib/beta-access";
import { rateLimit } from "@/lib/rate-limit";

export function apiError(status: number, code: string, message: string, headers?: HeadersInit) {
  return NextResponse.json({ error: { code, message } }, { status, headers });
}

/** 다른 사이트의 페이지에서 이 API를 호출하지 못하게 한다 (브라우저가 보내는 Origin 기준) */
function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // 같은 출처의 일부 요청·서버 간 호출은 Origin이 없다 (요청 제한으로 따로 막는다)
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/**
 * 검사를 통과하면 파싱된 JSON을, 실패하면 오류 응답을 돌려준다.
 */
export async function guardJsonRequest(
  req: Request,
  opts: { bucket: string; limit: number; windowMs: number; maxBytes: number },
): Promise<{ ok: true; json: unknown } | { ok: false; response: NextResponse }> {
  if (!isSameOrigin(req)) return { ok: false, response: apiError(403, "FORBIDDEN", "허용되지 않은 요청이에요.") };
  // 베타 기간: proxy 와 별개로 API 에서도 초대 쿠키를 다시 확인한다
  if (!(await hasBetaAccess(req))) {
    return { ok: false, response: apiError(401, "BETA_ONLY", "초대받은 베타 테스터만 이용할 수 있어요.") };
  }
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return { ok: false, response: apiError(415, "BAD_CONTENT_TYPE", "요청 형식이 올바르지 않아요.") };
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = rateLimit(`${opts.bucket}:${ip}`, opts.limit, opts.windowMs);
  if (!limit.ok) {
    return {
      ok: false,
      response: apiError(429, "RATE_LIMITED", "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.", {
        "Retry-After": String(limit.retryAfterSec),
      }),
    };
  }

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > opts.maxBytes * 4) return { ok: false, response: apiError(413, "TOO_LARGE", "요청이 너무 커요.") };
  const raw = await req.text();
  if (raw.length > opts.maxBytes) return { ok: false, response: apiError(413, "TOO_LARGE", "요청이 너무 커요.") };

  try {
    return { ok: true, json: JSON.parse(raw) };
  } catch {
    return { ok: false, response: apiError(400, "BAD_JSON", "요청 형식이 올바르지 않아요.") };
  }
}
