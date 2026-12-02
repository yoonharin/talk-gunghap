/**
 * AI 없이 계산하는 기본 대화 통계.
 * 점수·캐릭터 판정의 근거 데이터로 쓰고, 그 자체로는 관계의 우열을 판단하지 않는다.
 */

import { maskPII } from "@/core/privacy/masking";
import type { ChatMessage, ParsedChat } from "@/types/chat";

/** 이 시간 이상 대화가 끊겼다가 다시 시작하면 "대화 시작"으로 본다 */
export const CONVERSATION_GAP_MINUTES = 180;

export interface ParticipantStats {
  participantId: string;
  name: string;
  messageCount: number;
  textCount: number;
  mediaCount: number;
  emoticonCount: number;
  questionCount: number;
  laughCount: number;
  /** ㅠㅠ·ㅜㅜ 같은 울음/공감 표현 */
  cryCount: number;
  /** 느낌표가 들어간 메시지 */
  exclaimCount: number;
  /** ♥·❤·😍 같은 하트/애정 기호 */
  heartCount: number;
  /** 3글자 이하 짧은 답 ("응", "ㅇㅇ", "ㄱㄱ") */
  shortReplyCount: number;
  /** 텍스트 메시지 평균 글자 수 */
  avgTextLength: number;
  /** 대화가 끊긴 뒤 먼저 말을 건 횟수 */
  conversationStarts: number;
  /** 0시~5시 메시지 수 */
  lateNightCount: number;
  /** 5시~9시 메시지 수 */
  morningCount: number;
  /** 한 번 말할 때 연달아 보내는 메시지 수 평균 */
  avgBurst: number;
  /** 가장 많이 보낸 짧은 메시지 TOP 5 (브라우저에서만 쓰고 AI 에는 보내지 않는다) */
  topMessages?: { text: string; count: number }[];
}

/** TOP 메시지 집계 대상: 이 글자 수 이하의 짧은 말버릇만 센다 (긴 사적 내용은 제외) */
export const TOP_MESSAGE_MAX_CHARS = 15;

/** ㅋㅋㅋㅋ / ㅋㅋㅋ 처럼 길이만 다른 반복은 한 가지로 센다 */
export function normalizeForTop(text: string): string | null {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t || [...t].length > TOP_MESSAGE_MAX_CHARS) return null;
  return t.replace(/([ㅋㅎㅠㅜ!?.~])\1{2,}/g, "$1$1$1");
}

export interface ChatStatistics {
  totalMessages: number;
  activeDays: number;
  conversationCount: number;
  participants: ParticipantStats[];
}

const LAUGH = /[ㅋㅎ]{2,}|하하|헤헤|크크|키키/;
const CRY = /ㅠㅠ|ㅜㅜ|ㅠㅜ|ㅜㅠ|ㅠ{3,}|ㅜ{3,}/;
const HEART = /[♥♡❤💕💖💗💘💞😍🥰😘]/u;

function minutesOf(ts: string): number {
  // "YYYY-MM-DDTHH:mm:00" 을 로컬 시각 그대로 분 단위로 환산 (타임존 영향 없음)
  const [d, t] = ts.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [h, min] = t.split(":").map(Number);
  return Date.UTC(y, m - 1, day, h, min) / 60000;
}

function emptyStats(id: string, name: string): ParticipantStats {
  return {
    participantId: id,
    name,
    messageCount: 0,
    textCount: 0,
    mediaCount: 0,
    emoticonCount: 0,
    questionCount: 0,
    laughCount: 0,
    cryCount: 0,
    exclaimCount: 0,
    heartCount: 0,
    shortReplyCount: 0,
    avgTextLength: 0,
    conversationStarts: 0,
    lateNightCount: 0,
    morningCount: 0,
    avgBurst: 0,
    topMessages: [],
  };
}

export function computeStatistics(chat: ParsedChat): ChatStatistics {
  const byName = new Map<string, ParticipantStats>();
  for (const p of chat.participants) byName.set(p.originalName, emptyStats(p.id, p.displayName));

  const textLength = new Map<string, number>();
  const bursts = new Map<string, number>();
  const phraseCounts = new Map<string, Map<string, number>>();
  const days = new Set<string>();
  let conversationCount = 0;
  let lastMinute: number | null = null;
  let lastSender: string | null = null;

  const userMessages: ChatMessage[] = chat.messages.filter((m) => m.messageType !== "system");
  for (const m of userMessages) {
    const s = byName.get(m.sender);
    if (!s) continue;
    s.messageCount++;
    if (m.sender !== lastSender) bursts.set(m.sender, (bursts.get(m.sender) ?? 0) + 1);
    lastSender = m.sender;

    switch (m.messageType) {
      case "text": {
        const c = m.content.trim();
        s.textCount++;
        textLength.set(m.sender, (textLength.get(m.sender) ?? 0) + c.length);
        if (/[?？]/.test(c)) s.questionCount++;
        if (LAUGH.test(c)) s.laughCount++;
        if (CRY.test(c)) s.cryCount++;
        if (/[!！]/.test(c)) s.exclaimCount++;
        if (HEART.test(c)) s.heartCount++;
        if ([...c].length <= 3) s.shortReplyCount++;
        const key = normalizeForTop(c);
        if (key) {
          const counter = phraseCounts.get(m.sender) ?? new Map<string, number>();
          counter.set(key, (counter.get(key) ?? 0) + 1);
          phraseCounts.set(m.sender, counter);
        }
        break;
      }
      case "emoticon":
        s.emoticonCount++;
        break;
      case "image":
      case "video":
      case "file":
        s.mediaCount++;
        break;
    }

    if (m.timestamp) {
      days.add(m.timestamp.slice(0, 10));
      const hour = Number(m.timestamp.slice(11, 13));
      if (hour < 5) s.lateNightCount++;
      else if (hour < 9) s.morningCount++;
      const minute = minutesOf(m.timestamp);
      if (lastMinute === null || minute - lastMinute >= CONVERSATION_GAP_MINUTES) {
        s.conversationStarts++;
        conversationCount++;
      }
      lastMinute = minute;
    }
  }

  for (const [name, s] of byName) {
    s.avgTextLength = s.textCount ? Math.round(((textLength.get(name) ?? 0) / s.textCount) * 10) / 10 : 0;
    const runs = bursts.get(name) ?? 0;
    s.avgBurst = runs ? Math.round((s.messageCount / runs) * 10) / 10 : 0;
    s.topMessages = [...(phraseCounts.get(name) ?? new Map()).entries()]
      .filter(([, n]) => n >= 2) // 한 번만 한 말은 "자주 한 말"이 아니다
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([text, count]) => ({ text: maskPII(text).text, count }));
  }

  return {
    totalMessages: userMessages.length,
    activeDays: days.size,
    conversationCount,
    participants: [...byName.values()].sort((a, b) => b.messageCount - a.messageCount),
  };
}
