/**
 * POST /api/analysis/deep — 결제 후 심층 리포트 AI 분석.
 * 본문: { inputJson: string, receiptToken: string, part?: DeepRequestPart }
 *
 * 단톡방은 한 번에 쓰면 서버 제한(60초)을 넘기므로 브라우저가 나눠서 동시에 요청한다.
 *  - part = { kind: "people", labels: ["A","B"] } → 그 멤버들의 사고방식 (최대 2명)
 *  - part = { kind: "group" }                     → 방 전체의 잘 맞는 점·엇갈리는 점·대화법
 *
 * 결제 영수증 토큰의 서명·만료를 확인하고, 영수증에 묶인 대화 해시와
 * 지금 보낸 대화가 같은지 확인한 뒤에만 AI를 호출한다 (다른 대화에 재사용 불가).
 */

import { NextResponse } from "next/server";
import {
  AiAnalysisError,
  isAiConfigured,
  runDeepAnalysis,
  runGroupDynamicsAnalysis,
  runGroupPeopleAnalysis,
} from "@/core/ai/analysis-service";
import { MAX_INPUT_CHARS, parseAnalysisInput } from "@/core/ai/request";
import { sha256Hex, verifyReceipt } from "@/core/payment/tokens";
import { apiError, guardJsonRequest } from "@/lib/api-guard";
import { TokenConfigError } from "@/lib/signed-token";

export const maxDuration = 60; // Vercel Hobby 요금제 한도에 맞춤 (AI 분석은 보통 10~25초)

export async function POST(req: Request) {
  // 단톡방은 한 번에 4개까지 동시에 요청한다 (재시도 포함 여유)
  const guard = await guardJsonRequest(req, { bucket: "deep", limit: 12, windowMs: 60_000, maxBytes: MAX_INPUT_CHARS + 3000 });
  if (!guard.ok) return guard.response;
  const body = guard.json as { inputJson?: unknown; receiptToken?: unknown; part?: unknown };

  let receipt;
  try {
    receipt = typeof body?.receiptToken === "string" ? verifyReceipt(body.receiptToken) : null;
  } catch (e) {
    if (e instanceof TokenConfigError) return apiError(503, "PAYMENT_NOT_CONFIGURED", "결제 설정이 완료되지 않았어요.");
    throw e;
  }
  if (!receipt) return apiError(402, "PAYMENT_REQUIRED", "결제 확인이 필요해요.");
  if (typeof body.inputJson !== "string" || sha256Hex(body.inputJson) !== receipt.inputHash) {
    return apiError(403, "RECEIPT_MISMATCH", "결제한 대화와 다른 대화예요.");
  }

  const input = parseAnalysisInput(body.inputJson);
  if (!input) return apiError(400, "BAD_REQUEST", "요청 형식이 올바르지 않아요.");
  if (!isAiConfigured()) return apiError(503, "AI_NOT_CONFIGURED", "AI 분석이 아직 설정되지 않았어요.");

  const isGroup = input.relationshipType === "friend_group";
  const part = isGroup ? parsePart(body.part, input.people.map((p) => p.label)) : null;
  if (isGroup && !part) return apiError(400, "BAD_REQUEST", "요청 형식이 올바르지 않아요.");

  try {
    const started = Date.now();
    const log = (meta: { mode: string; model: string; inputTokens: number; outputTokens: number; attempts: number }) =>
      console.info(
        `[analysis] mode=${meta.mode} order=${receipt.orderId} model=${meta.model} in=${meta.inputTokens} out=${meta.outputTokens} attempts=${meta.attempts} ms=${Date.now() - started}`,
      );
    if (part?.kind === "people") {
      const { result, meta } = await runGroupPeopleAnalysis(input, part.labels);
      log(meta);
      return NextResponse.json({ thinkingStyles: result, meta: { model: meta.model } });
    }
    if (part?.kind === "group") {
      const { result, meta } = await runGroupDynamicsAnalysis(input);
      log(meta);
      return NextResponse.json({ dynamics: result, meta: { model: meta.model } });
    }
    const { result, meta } = await runDeepAnalysis(input);
    log(meta);
    return NextResponse.json({ deep: result, meta: { model: meta.model } });
  } catch (e) {
    if (e instanceof AiAnalysisError) {
      console.warn(`[analysis] deep failed order=${receipt.orderId} code=${e.code}`);
      return apiError(e.code === "UPSTREAM" ? 502 : 422, e.code, e.message);
    }
    console.error("[analysis] unexpected error", e instanceof Error ? e.name : "unknown");
    return apiError(500, "INTERNAL", "분석 중 문제가 생겼어요.");
  }
}

type DeepRequestPart = { kind: "people"; labels: string[] } | { kind: "group" };

/** 단톡방 요청 조각 검사: 사고방식은 실제 멤버 1~2명씩만 */
function parsePart(raw: unknown, labels: string[]): DeepRequestPart | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as { kind?: unknown; labels?: unknown };
  if (p.kind === "group") return { kind: "group" };
  if (p.kind !== "people" || !Array.isArray(p.labels)) return null;
  const picked = [...new Set(p.labels)].filter((l): l is string => typeof l === "string" && labels.includes(l));
  if (picked.length < 1 || picked.length > 2 || picked.length !== p.labels.length) return null;
  return { kind: "people", labels: picked };
}
