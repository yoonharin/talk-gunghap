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

/** CSV 첫 줄: Date,User,Message (Mac 카카오톡 내보내기) */
const CSV_HEADER = /^\s*"?Date"?\s*,\s*"?User"?\s*,\s*"?Message"?\s*$/i;
/** CSV 날짜: "2024-05-01 15:15:00" 또는 "2024. 5. 1. 오후 3:15" 형태 */
const CSV_DATE_ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/;
const CSV_DATE_KO = new RegExp(`^(\\d{4})(?:\\.|년)\\s?(\\d{1,2})(?:\\.|월)\\s?(\\d{1,2})(?:\\.|일)\\s${AMPM}`);

/** 따옴표("")·줄바꿈이 들어간 칸까지 처리하는 CSV 행 분리 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function csvTimestamp(raw: string): string | null {
  const v = raw.trim();
  let m = CSV_DATE_ISO.exec(v);
  if (m) return toTimestamp(toDate(m[1], m[2], m[3]), undefined, m[4], m[5]);
  m = CSV_DATE_KO.exec(v);
  if (m) return toTimestamp(toDate(m[1], m[2], m[3]), m[4], m[5], m[6]);
  return null;
}

function parseKakaoCsv(text: string): ParsedChat {
  const rows = parseCsvRows(text).filter((r) => r.some((c) => c.trim() !== ""));
  const drafts: Draft[] = [];
  let unparsed = 0;
  for (const r of rows.slice(1)) {
    if (r.length < 3) {
      unparsed++;
      continue;
    }
    const [date, user, ...rest] = r;
    const message = rest.join(",");
    const sender = user.trim();
    const system = !sender || isSystemLine(message);
    drafts.push({ timestamp: csvTimestamp(date), sender: system ? "" : sender, lines: [message], system });
  }
  return buildParsedChat(drafts, null, drafts.length ? "csv" : "unknown", unparsed);
}

export function parseKakaoChat(text: string): ParsedChat {
  const cleaned = text.replace(/^﻿/, "");
  const firstLine = cleaned.split(/\r\n|\r|\n/).find((l) => l.trim() !== "") ?? "";
  if (CSV_HEADER.test(firstLine)) return parseKakaoCsv(cleaned);

  const lines = cleaned.split(/\r\n|\r|\n/);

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

  return buildParsedChat(drafts, roomTitle, format, unparsedLineCount);
}

/** 가장 많이 말한 사람의 이 비율 이하로만 말한 이름은 "붙여 넣은 대화 속 이름"으로 본다 */
export const GHOST_SENDER_RATIO = 0.001;

/**
 * 대화 중에 다른 카톡 대화를 복사해 붙여 넣으면, 그 안의 "[이름] [오후 3:15] 내용" 줄이
 * 진짜 메시지와 똑같이 보여 가짜 참여자가 생긴다.
 * 최다 발화자에 비해 극히 적게 말한 이름은 참여자에서 빼고, 그 줄도 버린다.
 * (다른 대화방 사람의 이름·말이라 AI 분석 발췌에 섞이지 않게 한다 — 개인정보 최소화)
 * 대화가 적으면 기준값이 1보다 작아져 아무도 빠지지 않는다. 최소 2명은 항상 남긴다.
 */
function mergeGhostSenders(drafts: Draft[]): { drafts: Draft[]; ghosts: string[] } {
  const counts = new Map<string, number>();
  for (const d of drafts) if (!d.system) counts.set(d.sender, (counts.get(d.sender) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length <= 2) return { drafts, ghosts: [] };

  const threshold = ranked[0][1] * GHOST_SENDER_RATIO;
  const ghosts = new Set(ranked.slice(2).filter(([, n]) => n <= threshold).map(([name]) => name));
  if (ghosts.size === 0) return { drafts, ghosts: [] };

  const out = drafts.filter((d) => d.system || !ghosts.has(d.sender));
  return { drafts: out, ghosts: [...ghosts] };
}

function buildParsedChat(
  rawDrafts: Draft[],
  roomTitle: string | null,
  format: ExportFormat,
  unparsedLineCount: number,
): ParsedChat {
  const { drafts, ghosts } = mergeGhostSenders(rawDrafts);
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
    ignoredSenderCount: ghosts.length,
  };
}
