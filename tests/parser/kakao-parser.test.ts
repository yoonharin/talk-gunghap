import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodeChatFile, EncodingError } from "@/core/parser/encoding";
import { classifyContent, parseKakaoChat } from "@/core/parser/kakao-parser";
import { filterChat } from "@/core/parser/filter";

const fixture = (name: string) => new Uint8Array(readFileSync(join(__dirname, "..", "fixtures", name)));
const parseFixture = (name: string) => parseKakaoChat(decodeChatFile(fixture(name)).text);

describe("인코딩 처리", () => {
  it("UTF-8 BOM을 제거한다", () => {
    const body = new TextEncoder().encode("[가] [오전 1:00] 안녕");
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...body]);
    const r = decodeChatFile(withBom);
    expect(r.encoding).toBe("utf-8");
    expect(r.text.startsWith("[가]")).toBe(true);
  });

  it("CP949 파일을 디코딩한다", () => {
    const r = decodeChatFile(fixture("cp949-pc.txt"));
    expect(r.encoding).toBe("cp949");
    const chat = parseKakaoChat(r.text);
    expect(chat.roomTitle).toBe("지우");
    expect(chat.messages.map((m) => m.sender)).toEqual(["지우", "은호"]);
    expect(chat.messages[0].content).toBe("안녕 인코딩 테스트");
  });

  it("해석할 수 없는 바이트는 EncodingError", () => {
    expect(() => decodeChatFile(new Uint8Array([0xff, 0xff, 0xff, 0x80, 0x81]))).toThrow(EncodingError);
  });
});

describe("PC 형식 (연인 1:1)", () => {
  const chat = parseFixture("couple-pc.txt");

  it("형식과 방 이름을 인식한다", () => {
    expect(chat.format).toBe("pc");
    expect(chat.roomTitle).toBe("민준");
    expect(chat.unparsedLineCount).toBe(0);
  });

  it("참여자 두 명과 발화량을 집계한다", () => {
    expect(chat.participants.map((p) => p.originalName).sort()).toEqual(["민준", "서연"]);
    const total = chat.participants.reduce((s, p) => s + p.messageCount, 0);
    expect(total).toBe(chat.totalMessages);
    expect(chat.totalMessages).toBe(44);
  });

  it("오전/오후와 날짜 변경을 타임스탬프로 변환한다", () => {
    expect(chat.messages[0].timestamp).toBe("2026-11-08T09:02:00");
    const midnight = chat.messages.find((m) => m.content === "자?");
    expect(midnight?.timestamp).toBe("2026-11-09T00:05:00");
    const noon = chat.messages.find((m) => m.content === "점심 먹었어?");
    expect(noon?.timestamp).toBe("2026-11-09T12:00:00");
    expect(chat.startDate).toBe("2026-11-08T09:02:00");
    expect(chat.endDate).toBe("2026-11-09T19:31:00");
  });

  it("여러 줄 메시지를 하나로 합친다", () => {
    const m = chat.messages.find((x) => x.content.startsWith("날씨 좋으니까"));
    expect(m?.content).toBe("날씨 좋으니까\n그래도 국밥이지\n뜨끈한 거");
    expect(m?.sender).toBe("서연");
  });

  it("사진·파일·이모티콘·삭제 메시지를 분류한다", () => {
    const types = chat.messages.map((m) => m.messageType);
    expect(types.filter((t) => t === "image")).toHaveLength(2);
    expect(types.filter((t) => t === "file")).toHaveLength(1);
    expect(types.filter((t) => t === "emoticon")).toHaveLength(1);
    expect(types.filter((t) => t === "deleted")).toHaveLength(1);
  });
});

describe("모바일 형식 (단체방)", () => {
  const chat = parseFixture("group-mobile.txt");

  it("형식을 인식하고 시스템 메시지를 분리한다", () => {
    expect(chat.format).toBe("mobile");
    expect(chat.roomTitle).toBe("주말 등산 모임");
    const system = chat.messages.filter((m) => m.messageType === "system");
    expect(system.map((m) => m.content)).toEqual([
      "지호님이 하윤님을 초대했습니다.",
      "서준님이 들어왔습니다.",
      "도윤님이 나갔습니다.",
    ]);
    expect(system.every((m) => m.sender === "")).toBe(true);
  });

  it("대괄호가 들어간 이름도 처리한다", () => {
    expect(chat.participants.map((p) => p.originalName)).toContain("[유나]");
    expect(chat.participants).toHaveLength(5);
  });

  it("시스템 메시지는 참여자 집계에서 제외한다", () => {
    const total = chat.participants.reduce((s, p) => s + p.messageCount, 0);
    expect(total).toBe(chat.totalMessages);
    expect(chat.participants[0].originalName).toBe("하윤");
  });

  it("모바일 형식 여러 줄 메시지", () => {
    const m = chat.messages.find((x) => x.content.startsWith("물이랑 간식"));
    expect(m?.content).toBe("물이랑 간식\n그리고 따뜻한 겉옷\n산 위는 추워요");
  });

  it("동영상을 분류한다", () => {
    expect(chat.messages.filter((m) => m.messageType === "video")).toHaveLength(1);
  });
});

describe("기타 형식과 예외", () => {
  it("구버전 iOS 형식과 24시간제", () => {
    const chat = parseKakaoChat(
      [
        "2026년 3월 2일 오후 11:59, 가람 : 마지막 인사",
        "2026. 3. 3. 0:01, 나래 : 자정 넘음",
        "2026. 3. 3. 오전 12:30, 가람 : 오전 12시는 0시",
      ].join("\n"),
    );
    expect(chat.format).toBe("mobile");
    expect(chat.messages.map((m) => m.timestamp)).toEqual([
      "2026-03-02T23:59:00",
      "2026-03-03T00:01:00",
      "2026-03-03T00:30:00",
    ]);
  });

  it("이름에 특수문자·공백이 있어도 처리한다", () => {
    const chat = parseKakaoChat(
      [
        "--------------- 2026년 1월 1일 목요일 ---------------",
        "[★별 빛☆ (회사)] [오후 1:00] 새해 복 많이",
        "[Kim_J.] [오후 1:01] 너도!",
      ].join("\r\n"),
    );
    expect(chat.participants.map((p) => p.originalName).sort()).toEqual(["Kim_J.", "★별 빛☆ (회사)"]);
  });

  it("메시지 안에 '이름 : ' 같은 문자열이 있어도 첫 구분자 기준으로 자른다", () => {
    const chat = parseKakaoChat("2026. 1. 1. 오후 1:00, 가람 : 비율은 3 : 2 로 하자");
    expect(chat.messages[0].sender).toBe("가람");
    expect(chat.messages[0].content).toBe("비율은 3 : 2 로 하자");
  });

  it("빈 파일", () => {
    const chat = parseKakaoChat("");
    expect(chat.format).toBe("unknown");
    expect(chat.messages).toHaveLength(0);
    expect(chat.startDate).toBeNull();
  });

  it("카카오톡 형식이 아닌 텍스트", () => {
    const chat = parseKakaoChat("그냥 메모장\n아무 내용\n");
    expect(chat.format).toBe("unknown");
    expect(chat.unparsedLineCount).toBe(2);
  });

  it("대용량 파일(10만 줄)도 빠르게 처리한다", () => {
    const lines = ["--------------- 2026년 1월 1일 목요일 ---------------"];
    for (let i = 0; i < 100_000; i++) lines.push(`[사람${i % 7}] [오후 ${(i % 12) + 1}:${String(i % 60).padStart(2, "0")}] 메시지 ${i}`);
    const t0 = performance.now();
    const chat = parseKakaoChat(lines.join("\n"));
    const ms = performance.now() - t0;
    expect(chat.totalMessages).toBe(100_000);
    expect(chat.participants).toHaveLength(7);
    expect(ms).toBeLessThan(3000);
  });

  it("classifyContent", () => {
    expect(classifyContent("사진 12장")).toBe("image");
    expect(classifyContent("사진 찍자")).toBe("text");
    expect(classifyContent("파일: a.zip")).toBe("file");
  });
});

describe("기간·참여자 필터", () => {
  const chat = parseFixture("couple-pc.txt");

  it("기간으로 자른다", () => {
    const f = filterChat(chat, { from: "2026-11-09", to: "2026-11-09" });
    expect(f.startDate).toBe("2026-11-09T00:05:00");
    expect(f.messages.every((m) => m.timestamp === null || m.timestamp.startsWith("2026-11-09"))).toBe(true);
    expect(f.participants.reduce((s, p) => s + p.messageCount, 0)).toBe(f.totalMessages);
  });

  it("참여자로 자른다", () => {
    const seoyeon = chat.participants.find((p) => p.originalName === "서연")!;
    const f = filterChat(chat, { participantIds: [seoyeon.id] });
    expect(f.participants).toHaveLength(1);
    expect(f.messages.every((m) => m.sender === "서연" || m.messageType === "system")).toBe(true);
  });
});
