/**
 * 브라우저가 보낸 AI 분석 입력(JSON 문자열)을 검사하고 한 번 더 개인정보를 가린다 (서버 전용).
 * 입력을 문자열로 받는 이유: 결제 영수증에 묶인 해시와 정확히 같은 바이트로 비교하기 위해서.
 */

import { maskPII } from "@/core/privacy/masking";
import { AiAnalysisRequestSchema, type AiAnalysisRequest } from "./schema";

export const MAX_INPUT_CHARS = 600_000;

export function parseAnalysisInput(inputJson: unknown): AiAnalysisRequest | null {
  if (typeof inputJson !== "string" || inputJson.length > MAX_INPUT_CHARS) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(inputJson);
  } catch {
    return null;
  }
  const parsed = AiAnalysisRequestSchema.safeParse(raw);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    excerpt: parsed.data.excerpt.map((l) => ({ ...l, text: maskPII(l.text).text })),
  };
}
