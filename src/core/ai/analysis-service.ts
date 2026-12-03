/**
 * Claude로 리포트를 만든다 (서버 전용).
 *  - preview: 무료 미리보기용 별명·총평
 *  - deep:    결제 후 심층 리포트 (사고방식·잘 맞는 점·엇갈리는 점·대화법)
 *
 * 모델은 환경변수로 바꿀 수 있다.
 *   ANTHROPIC_MODEL  기본 claude-haiku-5-5 (나중에 claude-sonnet-5-5 로 변경 가능)
 *   ANTHROPIC_EFFORT 기본 medium (low | medium | high)
 */

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { buildUserPrompt, DISCLAIMER, PROMPT_VERSION, SYSTEM_PROMPT, type AnalysisMode } from "./prompts";
import {
  AiDeepSchema,
  AiGroupDynamicsSchema,
  AiGroupPeopleSchema,
  AiPreviewSchema,
  AiReportValidationError,
  normalizeDeep,
  normalizeGroupDynamics,
  normalizePreview,
  normalizeThinkingStyles,
  type AiAnalysisRequest,
  type DeepPart,
  type PreviewPart,
} from "./schema";
import type { ThinkingStyle } from "@/types/report";

export const DEFAULT_MODEL = "claude-haiku-5-5";
const MAX_ATTEMPTS = 2; // 형식 오류 시 1번만 다시 시도

type Effort = "low" | "medium" | "high";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY가 설정되지 않았습니다");
    this.name = "AiNotConfiguredError";
  }
}

export class AiAnalysisError extends Error {
  constructor(
    message: string,
    readonly code: "REFUSED" | "TRUNCATED" | "INVALID_OUTPUT" | "UPSTREAM",
  ) {
    super(message);
    this.name = "AiAnalysisError";
  }
}

export interface AiRunMeta {
  model: string;
  promptVersion: string;
  mode: AnalysisMode;
  inputTokens: number;
  outputTokens: number;
  attempts: number;
}

export function isAiConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

function effortFromEnv(mode: AnalysisMode): Effort {
  // 심층 리포트는 응답이 길어서(약 1만 토큰) medium 이면 서버 제한(60초)을 넘기기 쉽다 → 기본 low
  const e = mode === "preview" ? process.env.ANTHROPIC_EFFORT : (process.env.ANTHROPIC_DEEP_EFFORT ?? "low");
  return e === "low" || e === "high" ? e : "medium";
}

type AnySchema = typeof AiPreviewSchema | typeof AiDeepSchema | typeof AiGroupPeopleSchema | typeof AiGroupDynamicsSchema;

async function run<S extends AnySchema, R>(
  input: AiAnalysisRequest,
  mode: AnalysisMode,
  schema: S,
  normalize: (parsed: z.infer<S>) => R,
  labels: readonly string[] = [],
): Promise<{ result: R; meta: AiRunMeta }> {
  if (!isAiConfigured()) throw new AiNotConfiguredError();

  // ANTHROPIC_API_KEY 를 환경변수에서 읽는다.
  // 서버 함수 제한(60초) 안에 오류 응답까지 돌려줄 수 있게 요청 시간을 짧게 잡는다.
  const client = new Anthropic({ timeout: 50_000, maxRetries: 1 });
  const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  const userPrompt = buildUserPrompt(input, mode, labels);

  let inputTokens = 0;
  let outputTokens = 0;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let response;
    try {
      response = await client.messages.parse({
        model,
        max_tokens: 16000, // 생각(thinking) 토큰 포함. 부족하면 결과가 잘린다
        system: SYSTEM_PROMPT,
        output_config: { effort: effortFromEnv(mode), format: zodOutputFormat(schema) },
        messages: [{ role: "user", content: userPrompt }],
      });
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new AiAnalysisError("API 키가 올바르지 않아요", "UPSTREAM");
      if (e instanceof Anthropic.APIError) throw new AiAnalysisError(`AI 서버 오류 (${e.status})`, "UPSTREAM");
      throw e;
    }

    inputTokens += response.usage.input_tokens;
    outputTokens += response.usage.output_tokens;

    if (response.stop_reason === "refusal") {
      throw new AiAnalysisError("AI가 이 대화의 분석을 거절했어요", "REFUSED");
    }
    if (response.stop_reason === "max_tokens") {
      lastError = new AiAnalysisError("AI 응답이 길이 제한으로 잘렸어요", "TRUNCATED");
      continue;
    }
    if (!response.parsed_output) {
      lastError = new AiAnalysisError("AI 응답 형식이 올바르지 않아요", "INVALID_OUTPUT");
      continue;
    }
    try {
      // 제네릭 스키마라 SDK가 타입을 좁히지 못해 명시한다 (값은 SDK가 스키마로 이미 검증함)
      const result = normalize(response.parsed_output as z.infer<S>);
      return {
        result,
        meta: { model, promptVersion: PROMPT_VERSION, mode, inputTokens, outputTokens, attempts: attempt },
      };
    } catch (e) {
      if (!(e instanceof AiReportValidationError)) throw e;
      lastError = new AiAnalysisError(e.message, "INVALID_OUTPUT");
    }
  }

  throw lastError ?? new AiAnalysisError("AI 분석에 실패했어요", "INVALID_OUTPUT");
}

export function runPreviewAnalysis(input: AiAnalysisRequest): Promise<{ result: PreviewPart; meta: AiRunMeta }> {
  return run(input, "preview", AiPreviewSchema, (p) => normalizePreview(p));
}

export function runDeepAnalysis(input: AiAnalysisRequest): Promise<{ result: DeepPart; meta: AiRunMeta }> {
  return run(input, "deep", AiDeepSchema, (p) => normalizeDeep(p, DISCLAIMER, input.excerpt.length));
}

/** 단톡방 ①: 멤버 몇 명(labels)의 사고방식 */
export function runGroupPeopleAnalysis(
  input: AiAnalysisRequest,
  labels: readonly string[],
): Promise<{ result: ThinkingStyle[]; meta: AiRunMeta }> {
  return run(
    input,
    "group-people",
    AiGroupPeopleSchema,
    (p) => normalizeThinkingStyles(p.thinkingStyles, labels, input.excerpt.length),
    labels,
  );
}

/** 단톡방 ②: 방 전체의 잘 맞는 점·엇갈리는 점·대화법 */
export function runGroupDynamicsAnalysis(
  input: AiAnalysisRequest,
): Promise<{ result: Omit<DeepPart, "thinkingStyles" | "disclaimer">; meta: AiRunMeta }> {
  const labels = input.people.map((p) => p.label);
  return run(input, "group-dynamics", AiGroupDynamicsSchema, (p) => normalizeGroupDynamics(p, labels));
}
