/**
 * 브라우저에서 AI 분석 API를 호출한다.
 * 실패해도 화면이 멈추지 않도록 상태 값으로 돌려준다.
 */

import type { CharacterAssignment } from "@/core/analysis/character";
import type { RoleAssignment } from "@/core/analysis/roles";
import type { ChatStatistics } from "@/core/analysis/statistics";
import { buildAiInput, SPEAKERS, type AiExcerptLine } from "@/core/ai/input-builder";
import { DISCLAIMER } from "@/core/ai/prompts";
import { personalizeReport, type DeepPart, type PreviewPart } from "@/core/ai/schema";
import type { AiContext, AiPreviewState, DeepState } from "@/lib/chat-store";
import type { ParsedChat, RelationshipType } from "@/types/chat";
import type { ThinkingStyle } from "@/types/report";

const TIMEOUT_MS = 150_000;

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** AI에 보낼 입력을 만든다. 1:1은 2명, 단톡방은 3~6명이 아니면 null */
export async function prepareAiContext(
  chat: ParsedChat,
  relationshipType: RelationshipType,
  statistics: ChatStatistics,
  characters: CharacterAssignment[],
  roles?: RoleAssignment[],
): Promise<AiContext | null> {
  const isGroup = relationshipType === "friend_group";
  if (isGroup ? characters.length < 3 || characters.length > SPEAKERS.length : characters.length !== 2) return null;

  // AI에도 "집안 총무 · 관심 많은 강아지"처럼 역할 유형을 함께 알려 준다
  const withRole = (c: CharacterAssignment): CharacterAssignment => {
    const role = roles?.find((f) => f.participantId === c.participantId)?.role;
    return role ? { ...c, character: { ...c.character, name: `${role.name} · ${c.character.name}` } } : c;
  };
  const statOf = (id: string) => statistics.participants.find((p) => p.participantId === id)!;
  // 메시지가 많은 사람부터 A, B, C…
  const members = [...characters]
    .sort((x, y) => statOf(y.participantId).messageCount - statOf(x.participantId).messageCount)
    .map(withRole);
  const input = buildAiInput(chat, relationshipType, members, {
    people: members.map((m) => statOf(m.participantId)),
    activeDays: statistics.activeDays,
  });
  if (input.excerpt.length < 10) return null;

  const inputJson = JSON.stringify(input);
  return {
    inputJson,
    inputHash: await sha256Hex(inputJson),
    people: Object.fromEntries(members.map((m, i) => [SPEAKERS[i], { id: m.participantId, name: m.name }])),
  };
}

function personalize<T>(value: T, ctx: AiContext): T {
  const labels = Object.keys(ctx.people);
  return personalizeReport(
    value,
    Object.fromEntries(labels.map((l) => [l, ctx.people[l].name])),
    Object.fromEntries(labels.map((l) => [l, ctx.people[l].id])),
  );
}

async function post(url: string, body: unknown): Promise<{ res: Response; json: Record<string, unknown> | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    return { res, json: await res.json().catch(() => null) };
  } finally {
    clearTimeout(timer);
  }
}

const errCode = (json: Record<string, unknown> | null) => (json?.error as { code?: string } | undefined)?.code;
const errMessage = (json: Record<string, unknown> | null, fallback: string) =>
  (json?.error as { message?: string } | undefined)?.message ?? fallback;

/** 무료 미리보기용 AI 분석 (별명·총평) */
export async function requestPreview(ctx: AiContext): Promise<AiPreviewState> {
  try {
    const { res, json } = await post("/api/analysis", { inputJson: ctx.inputJson });
    if (res.status === 503 && errCode(json) === "AI_NOT_CONFIGURED") return { status: "sample" };
    if (!res.ok || !json?.preview) return { status: "failed", message: errMessage(json, "AI 분석에 실패했어요.") };
    const model = String((json.meta as { model?: string } | undefined)?.model ?? "");
    return { status: "done", preview: personalize(json.preview as PreviewPart, ctx), model };
  } catch {
    return { status: "failed", message: "AI 분석 응답이 너무 늦거나 연결이 끊겼어요." };
  }
}

/** 결제 후 심층 리포트 AI 분석 */
export async function requestDeep(ctx: AiContext, receiptToken: string): Promise<DeepState> {
  const labels = Object.keys(ctx.people);
  if (labels.length > 2) return requestGroupDeep(ctx, receiptToken, labels);
  try {
    const { res, json } = await post("/api/analysis/deep", { inputJson: ctx.inputJson, receiptToken });
    if (res.status === 503 && errCode(json) === "AI_NOT_CONFIGURED") return { status: "sample" };
    if (!res.ok || !json?.deep) return { status: "failed", message: errMessage(json, "상세 리포트를 만들지 못했어요.") };
    const model = String((json.meta as { model?: string } | undefined)?.model ?? "");
    const deep = resolveExamples(personalize(json.deep as DeepPart, ctx), ctx);
    return { status: "done", deep, model };
  } catch {
    return { status: "failed", message: "상세 리포트 응답이 너무 늦거나 연결이 끊겼어요." };
  }
}

/**
 * 단톡방 상세 리포트: 한 번에 쓰면 서버 제한(60초)을 넘기므로
 * "멤버 2명씩 사고방식" + "방 전체 분석"으로 나눠 동시에 요청하고 합친다.
 */
async function requestGroupDeep(ctx: AiContext, receiptToken: string, labels: string[]): Promise<DeepState> {
  const chunks: string[][] = [];
  for (let i = 0; i < labels.length; i += 2) chunks.push(labels.slice(i, i + 2));
  try {
    const calls = [
      post("/api/analysis/deep", { inputJson: ctx.inputJson, receiptToken, part: { kind: "group" } }),
      ...chunks.map((c) =>
        post("/api/analysis/deep", { inputJson: ctx.inputJson, receiptToken, part: { kind: "people", labels: c } }),
      ),
    ];
    const [group, ...people] = await Promise.all(calls);
    const all = [group, ...people];
    if (all.some(({ res, json }) => res.status === 503 && errCode(json) === "AI_NOT_CONFIGURED")) return { status: "sample" };
    const bad = all.find(({ res, json }) => !res.ok || !json);
    if (bad) return { status: "failed", message: errMessage(bad.json, "상세 리포트를 만들지 못했어요.") };
    if (!group.json?.dynamics || people.some((p) => !Array.isArray(p.json?.thinkingStyles))) {
      return { status: "failed", message: "상세 리포트를 만들지 못했어요." };
    }
    const deep: DeepPart = {
      thinkingStyles: people.flatMap((p) => p.json!.thinkingStyles as ThinkingStyle[]),
      ...(group.json.dynamics as Omit<DeepPart, "thinkingStyles" | "disclaimer">),
      disclaimer: DISCLAIMER,
    };
    const model = String((group.json.meta as { model?: string } | undefined)?.model ?? "");
    return { status: "done", deep: resolveExamples(personalize(deep, ctx), ctx), model };
  } catch {
    return { status: "failed", message: "상세 리포트 응답이 너무 늦거나 연결이 끊겼어요." };
  }
}

/**
 * AI가 고른 줄 번호를 실제 대화(가린 발췌)로 바꾼다.
 * AI가 문장을 지어내지 못하도록, 화면에는 언제나 서버로 보냈던 실제 줄만 보여 준다.
 */
export function resolveExamples(deep: DeepPart, ctx: AiContext): DeepPart {
  let excerpt: AiExcerptLine[] = [];
  try {
    excerpt = (JSON.parse(ctx.inputJson) as { excerpt: AiExcerptLine[] }).excerpt ?? [];
  } catch {
    return deep;
  }
  const idOf = (who: string) => ctx.people[who]?.id ?? who;
  return {
    ...deep,
    thinkingStyles: deep.thinkingStyles.map((t) => ({
      ...t,
      examples: (t.examples ?? [])
        .map((e) => ({
          point: e.point,
          lines: (e.lineRefs ?? [])
            .map((n) => excerpt[n])
            .filter(Boolean)
            .map((l) => ({ t: l.t, who: idOf(l.who), text: l.text })),
        }))
        .filter((e) => e.lines.length > 0),
    })),
  };
}
