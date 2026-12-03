import { describe, expect, it } from "vitest";
import { CHARACTERS } from "@/core/analysis/character";
import type { LocalAnalysisResult } from "@/lib/chat-store";
import { decodeShare, encodeShare } from "@/lib/share-link";

const stat = (id: string, name: string) =>
  ({ participantId: id, name, messageCount: 10, questionCount: 1 }) as unknown as LocalAnalysisResult["statistics"]["participants"][number];

const result = {
  relationshipType: "couple",
  statistics: { totalMessages: 20, activeDays: 2, conversationCount: 2, participants: [stat("p1", "민준"), stat("p2", "서연")] },
  maskStats: { phone: 1 },
  preparedMessageCount: 20,
  characters: [
    { participantId: "p1", name: "민준", character: CHARACTERS.cat, reasons: [] },
    { participantId: "p2", name: "서연", character: CHARACTERS.bear, reasons: [] },
  ],
  ai: { status: "sample" },
  aiContext: { inputJson: "비밀 발췌", inputHash: "h", people: {} },
  payment: { orderId: "o", receiptToken: "secret-token" },
  deep: {
    status: "done",
    model: "m",
    deep: {
      thinkingStyles: [
        { participantId: "p1", title: "t", description: "d", habits: [], values: "v", examples: [{ lines: [{ who: "p1", text: "실제 대화" }], note: "n" }] },
      ],
      goodMatch: [],
      misunderstandings: [],
      tips: [],
    },
  },
} as unknown as LocalAnalysisResult;

describe("공유 링크", () => {
  const encoded = encodeShare(result);

  it("주소에 쓸 수 있는 글자만 쓰고, 풀면 리포트에 필요한 값이 그대로 나온다", () => {
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = decodeShare(encoded)!;
    expect(back.characters.map((c) => c.character)).toEqual([CHARACTERS.cat, CHARACTERS.bear]);
    expect(back.statistics.participants.map((p) => p.name)).toEqual(["민준", "서연"]);
    expect(back.deep.status).toBe("done");
  });

  it("실제 대화(예시 대화)·AI 발췌·결제 정보는 담지 않는다", () => {
    const back = decodeShare(encoded) as unknown as Record<string, unknown>;
    expect(back.aiContext).toBeUndefined();
    expect(back.payment).toBeUndefined();
    const json = JSON.stringify(back);
    expect(json).not.toContain("실제 대화");
    expect(json).not.toContain("비밀 발췌");
    expect(json).not.toContain("secret-token");
  });

  it("잘리거나 이상한 링크는 null", () => {
    expect(decodeShare("")).toBeNull();
    expect(decodeShare(encoded.slice(0, 40))).toBeNull();
    expect(decodeShare("not base64!!")).toBeNull();
  });
});
