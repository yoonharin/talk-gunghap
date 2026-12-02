/**
 * POST /api/analysis — 무료 미리보기용 AI 분석 (별명·총평).
 * 본문: { inputJson: string }  (가린 대화 발췌. 원본 파일은 받지 않는다)
 *
 * - 원본·결과를 저장하지 않는다. 로그에는 토큰 수·모델만 남긴다.
 */

import { NextResponse } from "next/server";
import { AiAnalysisError, isAiConfigured, runPreviewAnalysis } from "@/core/ai/analysis-service";
import { MAX_INPUT_CHARS, parseAnalysisInput } from "@/core/ai/request";
import { apiError, guardJsonRequest } from "@/lib/api-guard";

// runtime 은 기본값(nodejs). cacheComponents 설정에서는 runtime 지정이 허용되지 않는다.
export const maxDuration = 60; // Vercel Hobby 요금제 한도에 맞춤 (AI 분석은 보통 10~25초)

export async function POST(req: Request) {
  const guard = await guardJsonRequest(req, { bucket: "analysis", limit: 5, windowMs: 60_000, maxBytes: MAX_INPUT_CHARS + 1000 });
  if (!guard.ok) return guard.response;
  if (!isAiConfigured()) return apiError(503, "AI_NOT_CONFIGURED", "AI 분석이 아직 설정되지 않았어요.");

  const input = parseAnalysisInput((guard.json as { inputJson?: unknown })?.inputJson);
  if (!input) return apiError(400, "BAD_REQUEST", "요청 형식이 올바르지 않아요.");

  try {
    const { result, meta } = await runPreviewAnalysis(input);
    console.info(
      `[analysis] mode=${meta.mode} model=${meta.model} prompt=${meta.promptVersion} in=${meta.inputTokens} out=${meta.outputTokens} attempts=${meta.attempts} lines=${input.excerpt.length}`,
    );
    return NextResponse.json({ preview: result, meta: { model: meta.model } });
  } catch (e) {
    if (e instanceof AiAnalysisError) {
      console.warn(`[analysis] preview failed code=${e.code}`);
      return apiError(e.code === "UPSTREAM" ? 502 : 422, e.code, e.message);
    }
    console.error("[analysis] unexpected error", e instanceof Error ? e.name : "unknown");
    return apiError(500, "INTERNAL", "분석 중 문제가 생겼어요.");
  }
}
