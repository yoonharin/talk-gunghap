import { describe, expect, it } from "vitest";
import { parseKakaoChat } from "@/core/parser/kakao-parser";
import {
  defaultSelection,
  MAX_FILE_BYTES,
  validateParsedChat,
  validateSelection,
  validateUploadFile,
} from "@/core/parser/validator";
import { maskPII } from "@/core/privacy/masking";

function makeChat(people: string[], perPerson: number) {
  const lines = ["--------------- 2026년 1월 1일 목요일 ---------------"];
  for (let i = 0; i < perPerson; i++) for (const p of people) lines.push(`[${p}] [오후 1:00] 안녕 ${i}`);
  return parseKakaoChat(lines.join("\n"));
}

describe("업로드 파일 검사", () => {
  it("정상 TXT", () => {
    expect(validateUploadFile({ name: "talk.txt", size: 1000, type: "text/plain" }).ok).toBe(true);
  });
  it("빈 파일 / 용량 초과 / 확장자", () => {
    expect(validateUploadFile({ name: "a.txt", size: 0 }).errors[0].code).toBe("FILE_EMPTY");
    expect(validateUploadFile({ name: "a.pdf", size: 10 }).errors[0].code).toBe("FILE_NOT_TXT");
  });
  it("무료 20MB · 유료 50MB", () => {
    const mb = 1024 * 1024;
    expect(validateUploadFile({ name: "a.txt", size: MAX_FILE_BYTES.free }).ok).toBe(true);
    expect(validateUploadFile({ name: "a.txt", size: 30 * mb }).errors[0].code).toBe("FILE_NEEDS_PAID");
    expect(validateUploadFile({ name: "a.txt", size: 30 * mb }, "paid").ok).toBe(true);
    expect(validateUploadFile({ name: "a.txt", size: MAX_FILE_BYTES.paid }, "paid").ok).toBe(true);
    expect(validateUploadFile({ name: "a.txt", size: MAX_FILE_BYTES.paid + 1 }, "paid").errors[0].code).toBe("FILE_TOO_LARGE");
    expect(validateUploadFile({ name: "a.txt", size: MAX_FILE_BYTES.paid + 1 }).errors[0].code).toBe("FILE_TOO_LARGE");
  });
  it("확장자·형식", () => {
    expect(validateUploadFile({ name: "a.pdf", size: 10 }).errors[0].code).toBe("FILE_NOT_TXT");
    expect(validateUploadFile({ name: "a.txt", size: 10, type: "application/pdf" }).ok).toBe(false);
  });
});

describe("파싱 결과 검사", () => {
  it("메시지가 적으면 분석 불가", () => {
    const r = validateParsedChat(makeChat(["가", "나"], 5));
    expect(r.ok).toBe(false);
    expect(r.errors.map((e) => e.code)).toContain("TOO_FEW_MESSAGES");
  });
  it("한 사람만 대화한 경우", () => {
    const r = validateParsedChat(makeChat(["가"], 50));
    expect(r.errors.map((e) => e.code)).toContain("TOO_FEW_PARTICIPANTS");
  });
  it("형식이 아니면 NOT_KAKAO_FORMAT", () => {
    expect(validateParsedChat(parseKakaoChat("hello")).errors[0].code).toBe("NOT_KAKAO_FORMAT");
  });
  it("정상", () => {
    expect(validateParsedChat(makeChat(["가", "나"], 20)).ok).toBe(true);
  });
});

describe("참여자 선택 검사", () => {
  const group = makeChat(["가", "나", "다", "라"], 10);
  it("1:1은 두 명", () => {
    const ids = defaultSelection(group, "couple");
    expect(ids).toHaveLength(2);
    expect(validateSelection(group, "couple", ids).ok).toBe(true);
    expect(validateSelection(group, "friend_1on1", ids.slice(0, 1)).ok).toBe(false);
  });
  it("단체방은 3명 이상", () => {
    expect(validateSelection(group, "friend_group", defaultSelection(group, "friend_group")).ok).toBe(true);
    expect(validateSelection(group, "friend_group", ["p0", "p1"]).ok).toBe(false);
  });
  it("없는 ID", () => {
    expect(validateSelection(group, "couple", ["p0", "zzz"]).errors[0].code).toBe("INVALID_SELECTION");
  });
  it("발화량이 적은 참여자는 경고", () => {
    const lopsided = parseKakaoChat(
      ["[가] [오후 1:00] a", ...Array.from({ length: 40 }, () => "[나] [오후 1:00] b")].join("\n"),
    );
    const r = validateSelection(lopsided, "couple", ["p0", "p1"]);
    expect(r.ok).toBe(true);
    expect(r.warnings[0].code).toBe("LOW_PARTICIPANT_DATA");
  });
});

describe("개인정보 마스킹", () => {
  it("전화번호·이메일·주민번호·카드·계좌·링크", () => {
    const { text, stats } = maskPII(
      "연락처 010-1234-5678, 01098765432, 02-123-4567 / mail a.b@test.co.kr / 900101-1234567 / 1234-5678-9012-3456 / 110-123-456789 / https://example.com/x",
    );
    expect(text).not.toMatch(/\d{3,}/);
    expect(stats).toEqual({ phone: 3, email: 1, rrn: 1, card: 1, account: 1, url: 1 });
  });
  it("날짜·시간·일반 숫자는 건드리지 않는다", () => {
    const src = "2026-11-17 오후 3:15에 3명이서 12000원";
    expect(maskPII(src).text).toBe(src);
  });
});
