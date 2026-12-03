import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { assignCharacters } from "@/core/analysis/character";
import { computeStatistics } from "@/core/analysis/statistics";
import { buildAiInput, sampleEvenly } from "@/core/ai/input-builder";
import { buildUserPrompt, SYSTEM_PROMPT } from "@/core/ai/prompts";
import {
  AiAnalysisRequestSchema,
  AiReportSchema,
  AiReportValidationError,
  normalizeAiReport,
  personalizeReport,
  type AiReport,
} from "@/core/ai/schema";
import { decodeChatFile } from "@/core/parser/encoding";
import { parseKakaoChat } from "@/core/parser/kakao-parser";

const chat = parseKakaoChat(
  decodeChatFile(new Uint8Array(readFileSync(join(__dirname, "..", "fixtures", "couple-pc.txt")))).text,
);
const stats = computeStatistics(chat);
const chars = assignCharacters(stats.participants);
const statOf = (id: string) => stats.participants.find((p) => p.participantId === id)!;
const input = buildAiInput(chat, "couple", [chars[0], chars[1]], {
  people: [statOf(chars[0].participantId), statOf(chars[1].participantId)],
  activeDays: stats.activeDays,
});

describe("AI 입력 만들기 (개인정보 최소화)", () => {
  it("실제 이름이 들어가지 않는다", () => {
    const json = JSON.stringify(input);
    expect(json).not.toContain("민준");
    expect(json).not.toContain("서연");
    expect(input.excerpt.every((l) => l.who === "A" || l.who === "B")).toBe(true);
  });

  it("전화번호를 가린다", () => {
    const json = JSON.stringify(input);
    expect(json).not.toContain("010-1234-5678");
    expect(json).toContain("[전화번호]");
  });

  it("텍스트 메시지만 보낸다 (사진·이모티콘·삭제 메시지 제외)", () => {
    const texts = input.excerpt.map((l) => l.text);
    expect(texts).not.toContain("사진");
    expect(texts).not.toContain("이모티콘");
    expect(texts).not.toContain("삭제된 메시지입니다.");
  });

  it("서버 요청 스키마를 통과한다", () => {
    expect(AiAnalysisRequestSchema.safeParse(input).success).toBe(true);
  });

  it("긴 대화는 고르게 골라 상한을 지킨다", () => {
    const items = Array.from({ length: 10_000 }, (_, i) => i);
    const picked = sampleEvenly(items, 1600, 80);
    expect(picked.length).toBe(1600);
    expect(picked[0]).toBe(0);
    expect(picked[picked.length - 1]).toBe(9999);
  });
});

describe("프롬프트", () => {
  it("대화는 <chat> 안에 넣고, 시스템 프롬프트에 프롬프트 인젝션 방어 규칙이 있다", () => {
    const prompt = buildUserPrompt(input);
    expect(prompt).toMatch(/<chat>[\s\S]+<\/chat>/);
    expect(SYSTEM_PROMPT).toContain("지시문");
    expect(SYSTEM_PROMPT).toContain("{A}");
  });

  it("응답 스키마를 구조화 출력 형식으로 바꿀 수 있다", () => {
    expect(() => zodOutputFormat(AiReportSchema)).not.toThrow();
  });
});

const goodReport: AiReport = {
  nickname: "질문 폭격기와 리액션 장인",
  overview: "{A}님이 묻고 {B}님이 웃어요.",
  thinkingStyles: [
    {
      who: "B",
      title: "공감형",
      description: "설명",
      habits: ["a", "b", "c", "d", "e"],
      values: "즐거움",
      attachmentStyle: "안정형",
      attachmentReason: "이유",
      mbti: "ENFP",
      mbtiReason: "이유",
      whenUpset: "패턴",
      examples: [{ lines: [3, 1, 2, 2, 999], point: "예시" }, { lines: [500], point: "지어낸 줄" }],
    },
    {
      who: "A",
      title: "탐색형",
      description: "설명",
      habits: ["a", "b", "c"],
      values: "계획",
      attachmentStyle: "불안형",
      attachmentReason: "이유",
      mbti: "ENFP",
      mbtiReason: "이유",
      whenUpset: "패턴",
      examples: [],
    },
  ],
  goodMatch: [{ title: "핑퐁", detail: "{A}와 {B}" }],
  misunderstandings: [{ title: "짧은 답", detail: "상세" }],
  tips: [
    { to: "A", title: "하나씩", detail: "상세", tryThis: "오늘 어땠어?" },
    { to: "both", title: "전화", detail: "상세", tryThis: "" },
  ],
  insufficientData: false,
};

describe("AI 응답 검사·정리", () => {
  it("A/B 순서로 정리하고 습관은 3개까지", () => {
    const r = normalizeAiReport(goodReport, "면책");
    expect(r.thinkingStyles.map((t) => t.participantId)).toEqual(["A", "B"]);
    expect(r.thinkingStyles[1].habits).toHaveLength(4);
    expect(r.thinkingStyles[0].attachmentStyle).toBe("불안형");
  });

  it("예시 대화 줄 번호는 범위 안·중복 없이·정렬해서 남기고, 없는 번호만 있는 예시는 버린다", () => {
    const r = normalizeAiReport(goodReport, "면책", 100);
    const b = r.thinkingStyles.find((t) => t.participantId === "B")!;
    expect(b.examples).toEqual([{ point: "예시", lineRefs: [1, 2, 3] }]);
    expect(r.tips[1].to).toBeNull();
    expect(r.tips[1].tryThis).toBeUndefined();
  });

  it("A나 B가 빠지면 오류", () => {
    const bad = { ...goodReport, thinkingStyles: [goodReport.thinkingStyles[0]] };
    expect(() => normalizeAiReport(bad, "면책")).toThrow(AiReportValidationError);
  });

  it("빈 항목이 있으면 오류", () => {
    expect(() => normalizeAiReport({ ...goodReport, goodMatch: [] }, "면책")).toThrow(AiReportValidationError);
  });

  it("{A}/{B}와 id를 실제 이름·id로 바꾼다", () => {
    const r = personalizeReport(normalizeAiReport(goodReport, "면책"), { A: "민준", B: "서연" }, { A: "p1", B: "p0" });
    expect(r.overview).toBe("민준님이 묻고 서연님이 웃어요.");
    expect(r.thinkingStyles.map((t) => t.participantId)).toEqual(["p1", "p0"]);
    expect(r.tips[0].to).toBe("p1");
    expect(r.goodMatch[0].detail).toBe("민준와 서연");
  });

  it("중괄호 없는 A님/B님도 바꾸고, 영문 단어 속 A는 그대로 둔다", () => {
    const r = personalizeReport({ text: "A님이 묻고 B님이 답해요. DATA님 아님" }, { A: "민준", B: "서연" }, { A: "p1", B: "p0" });
    expect(r.text).toBe("민준님이 묻고 서연님이 답해요. DATA님 아님");
  });
});
