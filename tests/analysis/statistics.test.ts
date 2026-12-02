import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { computeStatistics } from "@/core/analysis/statistics";
import { decodeChatFile } from "@/core/parser/encoding";
import { parseKakaoChat } from "@/core/parser/kakao-parser";

const chat = parseKakaoChat(
  decodeChatFile(new Uint8Array(readFileSync(join(__dirname, "..", "fixtures", "couple-pc.txt")))).text,
);

describe("기본 대화 통계", () => {
  const stats = computeStatistics(chat);
  const of = (name: string) => stats.participants.find((p) => p.name === name)!;

  it("전체 메시지와 사람별 합계가 맞는다", () => {
    expect(stats.totalMessages).toBe(44);
    expect(stats.participants.reduce((s, p) => s + p.messageCount, 0)).toBe(44);
    expect(stats.activeDays).toBe(2);
  });

  it("질문·웃음·미디어·이모티콘을 센다", () => {
    expect(of("민준").questionCount).toBe(6);
    expect(of("서연").questionCount).toBe(6);
    expect(of("서연").mediaCount).toBe(2); // 사진 1, 파일 1
    expect(of("민준").mediaCount).toBe(1); // 사진 3장
    expect(of("서연").emoticonCount).toBe(1);
    expect(of("서연").laughCount).toBeGreaterThan(0);
  });

  it("3시간 이상 끊긴 뒤 먼저 말 건 횟수를 센다", () => {
    // 11/8 09:02 민준, 11:05 민준(2h3m 공백 → 아님), 18:45 서연, 11/9 00:05 서연, 12:00 민준, 19:30 서연
    expect(of("민준").conversationStarts).toBe(2);
    expect(of("서연").conversationStarts).toBe(3);
    expect(stats.conversationCount).toBe(5);
  });

  it("새벽 메시지를 센다", () => {
    expect(of("서연").lateNightCount + of("민준").lateNightCount).toBe(7);
  });
});

describe("가장 많이 한 메시지 TOP 5", () => {
  it("짧은 말만 세고, ㅋ 길이 차이는 묶고, 두 번 이상만 남긴다", async () => {
    const { normalizeForTop } = await import("@/core/analysis/statistics");
    expect(normalizeForTop("ㅋㅋㅋㅋㅋㅋ")).toBe("ㅋㅋㅋ");
    expect(normalizeForTop("ㅋㅋㅋ")).toBe("ㅋㅋㅋ");
    expect(normalizeForTop("이건 열다섯 글자를 훌쩍 넘는 아주 긴 메시지예요")).toBeNull();
    const stats = computeStatistics(chat);
    for (const p of stats.participants) {
      expect(p.topMessages!.length).toBeLessThanOrEqual(5);
      for (const m of p.topMessages!) expect(m.count).toBeGreaterThanOrEqual(2);
      const counts = p.topMessages!.map((m) => m.count);
      expect(counts).toEqual([...counts].sort((x, y) => y - x));
    }
  });
});
