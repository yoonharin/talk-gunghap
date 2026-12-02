/**
 * 카카오톡 "대화 내보내기" TXT 파서.
 *
 * 지원 형식
 *  - PC(Windows):  "--------------- 2024년 5월 1일 수요일 ---------------"
 *                  "[철수] [오후 3:15] 안녕"
 *  - 모바일(Android/iOS): "2024. 5. 1. 오후 3:15, 철수 : 안녕"
 *                  "2024년 5월 1일 오후 3:15, 철수 : 안녕" (구버전 iOS)
 *  - 오전/오후 없이 24시간제로 표기된 경우도 허용
 *
 * 형식에 맞지 않는 줄은 직전 메시지의 연속(여러 줄 메시지)으로 취급한다.
 */

import type {
  ChatMessage,
  ChatParticipant,
  ExportFormat,
  MessageType,
  ParsedChat,
} from "@/types/chat";

const AMPM = "(?:(오전|오후)\\s)?(\\d{1,2}):(\\d{2})";

/** PC 날짜 구분선: "--------------- 2024년 5월 1일 수요일 ---------------" */
const PC_DATE_LINE = /^-{3,}\s*(\d{4})년 (\d{1,2})월 (\d{1,2})일.*?-{3,}\s*$/;
/** 모바일 날짜 구분 줄: "2024년 5월 1일 수요일" (줄 전체) */
const MOBILE_DATE_LINE = /^(\d{4})년 (\d{1,2})월 (\d{1,2})일 [월화수목금토일]요일$/;
/** PC 메시지: "[이름] [오후 3:15] 내용" */
const PC_MESSAGE = new RegExp(`^\\[(.+?)\\] \\[${AMPM}\\] ?(.*)$`);
/** 모바일 메시지 머리: "2024. 5. 1. 오후 3:15, " 또는 "2024년 5월 1일 오후 3:15, " */
const MOBILE_HEAD = new RegExp(
  `^(\\d{4})(?:\\.|년)\\s?(\\d{1,2})(?:\\.|월)\\s?(\\d{1,2})(?:\\.|일)\\s${AMPM},\\s(.*)$`,
);
/** 모바일 메시지 본문: "이름 : 내용" */
const MOBILE_BODY = /^(.+?) : ?(.*)$/;

const HEADER_TITLE = /^(.*?)\s*(?:님과\s)?카카오톡 대화$/;
const HEADER_SAVED_AT = /^저장한 날짜\s?:/;

/** PC 형식에서 발화자 없이 나오는 시스템 메시지 */
const SYSTEM_PATTERNS: RegExp[] = [
  /님이 들어왔습니다\.?$/,
  /님이 나갔습니다\.?$/,
  /님을 초대했습니다\.?$/,
  /님을 초대하였습니다\.?$/,
  /님을 내보냈습니다\.?$/,
  /님이 방장이 되었습니다\.?$/,
  /^채팅방 관리자가 메시지를 가렸습니다\.?$/,
  /^채팅방 관리자가 .*(변경|설정)했습니다\.?$/,
  /^운영정책을 위반한 메시지로 신고 접수 후 삭제되었습니다\.?$/,
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toDate(y: string, m: string, d: string): string {
  return `${y}-${pad2(Number(m))}-${pad2(Number(d))}`;
}

function to24h(ampm: string | undefined, hour: string): number {
  let h = Number(hour);
  if (ampm === "오전" && h === 12) h = 0;
  else if (ampm === "오후" && h < 12) h += 12;
  return h;
}

function toTimestamp(date: string | null, ampm: string | undefined, hour: string, minute: string): string | null {
  if (!date) return null;
  return `${date}T${pad2(to24h(ampm, hour))}:${minute}:00`;
}

export function classifyContent(content: string): MessageType {
  const c = content.trim();
  if (c === "사진" || /^사진 \d+장$/.test(c)) return "image";
  if (c === "동영상") return "video";
  if (c === "파일" || c.startsWith("파일: ") || c === "음성메시지") return "file";
  if (c === "이모티콘" || c === "(이모티콘)") return "emoticon";
  if (c === "삭제된 메시지입니다.") return "deleted";
  return "text";
}

function isSystemLine(line: string): boolean {
  return SYSTEM_PATTERNS.some((p) => p.test(line.trim()));
}

interface Draft {
  timestamp: string | null;
  sender: string;
  lines: string[];
  system: boolean;
}

export function parseKakaoChat(text: string): ParsedChat {
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);

  const drafts: Draft[] = [];
  let currentDate: string | null = null;
  let roomTitle: string | null = null;
  let pcHits = 0;
  let mobileHits = 0;
  let unparsedLineCount = 0;
  let headerPhase = true;

  const pushDraft = (d: Draft) => drafts.push(d);
  const last = () => drafts[drafts.length - 1];

  for (const raw of lines) {
    const line = raw.replace(/​/g, "");

    if (headerPhase) {
      if (line.trim() === "") continue;
      if (roomTitle === null && drafts.length === 0) {
        const t = HEADER_TITLE.exec(line.trim());
        if (t) {
          roomTitle = t[1].trim() || null;
          continue;
        }
      }
      if (HEADER_SAVED_AT.test(line.trim())) continue;
    }

    let m = PC_DATE_LINE.exec(line);
    if (m) {
      currentDate = toDate(m[1], m[2], m[3]);
      headerPhase = false;
      continue;
    }

    m = MOBILE_DATE_LINE.exec(line.trim());
    if (m) {
      currentDate = toDate(m[1], m[2], m[3]);
      headerPhase = false;
      continue;
    }

    m = PC_MESSAGE.exec(line);
    if (m) {
      pcHits++;
      headerPhase = false;
      pushDraft({
        timestamp: toTimestamp(currentDate, m[2], m[3], m[4]),
        sender: m[1],
        lines: [m[5]],
        system: false,
      });
      continue;
    }

    m = MOBILE_HEAD.exec(line);
    if (m) {
      mobileHits++;
      headerPhase = false;
      const date = toDate(m[1], m[2], m[3]);
      currentDate = date;
      const ts = toTimestamp(date, m[4], m[5], m[6]);
      const rest = m[7];
      const body = MOBILE_BODY.exec(rest);
      if (body && !isSystemLine(rest)) {
        pushDraft({ timestamp: ts, sender: body[1], lines: [body[2]], system: false });
      } else {
        pushDraft({ timestamp: ts, sender: "", lines: [rest], system: true });
      }
      continue;
    }

    // 날짜 구분선이 나온 뒤의 시스템 메시지 (PC 형식)
    if (!headerPhase && isSystemLine(line)) {
      pushDraft({ timestamp: null, sender: "", lines: [line.trim()], system: true });
      continue;
    }

    // 여러 줄 메시지의 연속
    const prev = last();
    if (prev && !prev.system) {
      prev.lines.push(line);
      continue;
    }

    if (line.trim() !== "") unparsedLineCount++;
  }

  const format: ExportFormat =
    pcHits === 0 && mobileHits === 0 ? "unknown" : pcHits >= mobileHits ? "pc" : "mobile";

  const messages: ChatMessage[] = drafts.map((d, i) => {
    // 연속 줄 끝의 빈 줄(메시지 사이 공백)은 제거
    const content = d.lines.join("\n").replace(/\s+$/, "");
    return {
      id: `m${i}`,
      timestamp: d.timestamp,
      sender: d.sender,
      content,
      messageType: d.system ? "system" : classifyContent(content),
    };
  });

  const byName = new Map<string, ChatParticipant>();
  for (const msg of messages) {
    if (msg.messageType === "system") continue;
    let p = byName.get(msg.sender);
    if (!p) {
      p = {
        id: `p${byName.size}`,
        originalName: msg.sender,
        displayName: msg.sender,
        messageCount: 0,
      };
      byName.set(msg.sender, p);
    }
    p.messageCount++;
  }

  const participants = [...byName.values()].sort((a, b) => b.messageCount - a.messageCount);
  const userMessages = messages.filter((m) => m.messageType !== "system");
  const stamped = userMessages.filter((m) => m.timestamp !== null);

  return {
    participants,
    messages,
    startDate: stamped[0]?.timestamp ?? null,
    endDate: stamped[stamped.length - 1]?.timestamp ?? null,
    totalMessages: userMessages.length,
    roomTitle,
    format,
    unparsedLineCount,
  };
}
