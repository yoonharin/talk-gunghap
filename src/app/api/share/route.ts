/**
 * POST /api/share — 짧은 공유 링크 만들기.
 * 본문: { data: string } (lib/share-link 의 encodeShare 결과: 예시 대화·발췌·결제 정보가 빠진 리포트)
 * 응답: { id } → 공유 주소는 /s/{id}, 1일 뒤 자동 삭제.
 */

import { NextResponse } from "next/server";
import { apiError, guardJsonRequest } from "@/lib/api-guard";
import { decodeShare, MAX_SHARE_ENCODED } from "@/lib/share-link";
import { isShareStoreConfigured, saveShare, shareStoreEnvNames } from "@/lib/share-store";

export async function POST(req: Request) {
  const guard = await guardJsonRequest(req, { bucket: "share", limit: 10, windowMs: 60_000, maxBytes: MAX_SHARE_ENCODED + 200 });
  if (!guard.ok) return guard.response;
  if (!isShareStoreConfigured()) {
    console.error("[share] store not configured; related env names:", shareStoreEnvNames().join(",") || "(none)");
    return apiError(503, "SHARE_NOT_CONFIGURED", "짧은 링크 저장소가 아직 설정되지 않았어요.");
  }

  const data = (guard.json as { data?: unknown })?.data;
  // 리포트로 열 수 있는 값인지 서버에서도 확인한다 (아무 글이나 저장하지 않게)
  if (typeof data !== "string" || !decodeShare(data)) return apiError(400, "BAD_REQUEST", "요청 형식이 올바르지 않아요.");

  try {
    const id = await saveShare(data);
    return NextResponse.json({ id });
  } catch (e) {
    console.error("[share] save failed", e instanceof Error ? e.message : e);
    return apiError(502, "SHARE_SAVE_FAILED", "링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}
