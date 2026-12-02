/**
 * 분석 대상(참여자)과 기간으로 파싱 결과를 좁힌다.
 */

import type { ParsedChat } from "@/types/chat";

export interface ChatFilter {
  /** 분석 대상 참여자 ID. 비우면 전체 */
  participantIds?: string[];
  /** "YYYY-MM-DD" (포함) */
  from?: string;
  /** "YYYY-MM-DD" (포함) */
  to?: string;
}

export function filterChat(chat: ParsedChat, filter: ChatFilter): ParsedChat {
  const selected = filter.participantIds?.length
    ? chat.participants.filter((p) => filter.participantIds!.includes(p.id))
    : chat.participants;
  const names = new Set(selected.map((p) => p.originalName));

  const inRange = (ts: string | null) => {
    if (!filter.from && !filter.to) return true;
    if (ts === null) return false;
    const day = ts.slice(0, 10);
    if (filter.from && day < filter.from) return false;
    if (filter.to && day > filter.to) return false;
    return true;
  };

  // 시스템 메시지는 기간 조건만 적용하고 남겨 둔다 (흐름 파악용)
  const messages = chat.messages.filter((m) =>
    m.messageType === "system" ? inRange(m.timestamp) || m.timestamp === null : names.has(m.sender) && inRange(m.timestamp),
  );

  const counts = new Map<string, number>();
  for (const m of messages) {
    if (m.messageType !== "system") counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1);
  }

  const participants = selected
    .map((p) => ({ ...p, messageCount: counts.get(p.originalName) ?? 0 }))
    .sort((a, b) => b.messageCount - a.messageCount);

  const user = messages.filter((m) => m.messageType !== "system" && m.timestamp !== null);

  return {
    ...chat,
    participants,
    messages,
    startDate: user[0]?.timestamp ?? null,
    endDate: user[user.length - 1]?.timestamp ?? null,
    totalMessages: messages.filter((m) => m.messageType !== "system").length,
  };
}
