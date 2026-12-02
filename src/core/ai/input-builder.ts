/**
 * AI에 보낼 입력을 만든다 (브라우저에서 실행).
 *
 * 개인정보 최소화 원칙 (기획서 13·17장)
 * - 실제 이름 대신 "A", "B"로 바꿔 보낸다. 결과의 {A}/{B}는 화면에서 다시 이름으로 바꾼다.
 * - 텍스트 메시지만 보내고, 전화번호·이메일 등은 가린다.
 * - 대화가 길면 전체를 보내지 않고 기간 전체에서 고르게 구간을 골라 보낸다.
 */

import type { CharacterAssignment } from "@/core/analysis/character";
import type { ParticipantStats } from "@/core/analysis/statistics";
import { maskPII } from "@/core/privacy/masking";
import type { ChatMessage, ParsedChat, RelationshipType } from "@/types/chat";

/** 보낼 메시지 수 상한 (한국어 기준 약 2~3만 토큰) */
export const MAX_EXCERPT_MESSAGES = 1600;
/** 한 번에 이어서 보내는 구간 길이 */
export const CHUNK_SIZE = 80;
/** 메시지 1개 최대 글자 수 */
export const MAX_MESSAGE_CHARS = 200;

export type Speaker = "A" | "B";

export interface AiExcerptLine {
  who: Speaker;
  /** "YYYY-MM-DD HH:mm" (초 제외) — 예시 대화에 날짜를 보여 주려고 연도까지 둔다 */
  t: string;
  text: string;
}

export interface AiPersonInput {
  label: Speaker;
  character: string;
  stats: {
    messageCount: number;
    questionCount: number;
    laughCount: number;
    cryCount: number;
    exclaimCount: number;
    heartCount: number;
    shortReplyCount: number;
    avgTextLength: number;
    conversationStarts: number;
    lateNightCount: number;
    morningCount: number;
    avgBurst: number;
    mediaCount: number;
    emoticonCount: number;
  };
}

export interface AiAnalysisInput {
  relationshipType: RelationshipType;
  period: { from: string | null; to: string | null; activeDays: number };
  people: [AiPersonInput, AiPersonInput];
  excerpt: AiExcerptLine[];
  /** 전체 텍스트 메시지 중 보낸 비율 (0~1) */
  coverage: number;
}

function shortTime(ts: string | null): string {
  return ts ? `${ts.slice(0, 10)} ${ts.slice(11, 16)}` : "";
}

/** 전체에서 고르게 퍼진 구간들을 고른다 */
export function sampleEvenly<T>(items: T[], max: number, chunk: number): T[] {
  if (items.length <= max) return items;
  const chunks = Math.max(1, Math.floor(max / chunk));
  const stride = (items.length - chunk) / Math.max(1, chunks - 1);
  const out: T[] = [];
  for (let i = 0; i < chunks; i++) {
    const start = Math.round(i * stride);
    out.push(...items.slice(start, start + chunk));
  }
  return out;
}

function toPersonInput(label: Speaker, c: CharacterAssignment, s: ParticipantStats): AiPersonInput {
  return {
    label,
    character: c.character.name,
    stats: {
      messageCount: s.messageCount,
      questionCount: s.questionCount,
      laughCount: s.laughCount,
      cryCount: s.cryCount,
      exclaimCount: s.exclaimCount,
      heartCount: s.heartCount,
      shortReplyCount: s.shortReplyCount,
      avgTextLength: s.avgTextLength,
      conversationStarts: s.conversationStarts,
      lateNightCount: s.lateNightCount,
      morningCount: s.morningCount,
      avgBurst: s.avgBurst,
      mediaCount: s.mediaCount,
      emoticonCount: s.emoticonCount,
    },
  };
}

/**
 * @param chat 참여자·기간 필터가 끝난 대화
 * @param pair [A, B] 순서의 캐릭터 지정 결과
 */
export function buildAiInput(
  chat: ParsedChat,
  relationshipType: RelationshipType,
  pair: [CharacterAssignment, CharacterAssignment],
  stats: { a: ParticipantStats; b: ParticipantStats; activeDays: number },
): AiAnalysisInput {
  const nameOf = new Map<string, Speaker>();
  for (const p of chat.participants) {
    if (p.id === pair[0].participantId) nameOf.set(p.originalName, "A");
    if (p.id === pair[1].participantId) nameOf.set(p.originalName, "B");
  }

  const texts = chat.messages.filter((m: ChatMessage) => m.messageType === "text" && nameOf.has(m.sender));
  const picked = sampleEvenly(texts, MAX_EXCERPT_MESSAGES, CHUNK_SIZE);

  const excerpt: AiExcerptLine[] = picked.map((m) => {
    let text = maskPII(m.content).text.replace(/\s+/g, " ").trim();
    // 대화 속 실제 이름도 A/B로 바꾼다
    for (const [name, label] of nameOf) if (name.length >= 2) text = text.split(name).join(label);
    if ([...text].length > MAX_MESSAGE_CHARS) text = `${[...text].slice(0, MAX_MESSAGE_CHARS).join("")}…`;
    return { who: nameOf.get(m.sender)!, t: shortTime(m.timestamp), text };
  });

  return {
    relationshipType,
    period: { from: chat.startDate?.slice(0, 10) ?? null, to: chat.endDate?.slice(0, 10) ?? null, activeDays: stats.activeDays },
    people: [toPersonInput("A", pair[0], stats.a), toPersonInput("B", pair[1], stats.b)],
    excerpt,
    coverage: texts.length ? Math.round((picked.length / texts.length) * 100) / 100 : 0,
  };
}
