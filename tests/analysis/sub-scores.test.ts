import { describe, expect, it } from "vitest";
import type { ParticipantStats } from "@/core/analysis/statistics";
import { computeSubScores, SUB_SCORE_ITEMS } from "@/core/analysis/sub-scores";

function person(over: Partial<ParticipantStats> = {}): ParticipantStats {
  return {
    participantId: "p",
    name: "p",
    messageCount: 100,
    textCount: 90,
    mediaCount: 5,
    emoticonCount: 5,
    questionCount: 15,
    laughCount: 20,
    cryCount: 3,
    exclaimCount: 10,
    heartCount: 2,
    shortReplyCount: 20,
    avgTextLength: 10,
    conversationStarts: 10,
    lateNightCount: 0,
    morningCount: 0,
    avgBurst: 1.5,
    ...over,
  };
}

const weighted = (s: Record<string, number>) => SUB_SCORE_ITEMS.reduce((sum, i) => sum + s[i.key] * i.weight, 0);

describe("궁합 세부 항목 점수", () => {
  it("가중 평균은 총점(동물 조합 점수)과 거의 같다", () => {
    for (const total of [35, 62, 87, 99]) {
      const r = computeSubScores(total, person(), person({ laughCount: 2, avgBurst: 3 }));
      expect(Math.abs(weighted(r.scores) - total)).toBeLessThanOrEqual(2);
      for (const v of Object.values(r.scores)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
  });

  it("실제 대화 숫자가 이유에 그대로 들어간다", () => {
    const r = computeSubScores(80, person({ avgBurst: 1.2 }), person({ avgBurst: 2.4 }), ["민준", "서연"]);
    expect(r.reasons.chemistry.facts).toEqual(["민준님: 한 번 말할 때 평균 1.2개씩 보내요", "서연님: 한 번 말할 때 평균 2.4개씩 보내요"]);
    expect(r.reasons.balance.facts[0]).toBe("메시지 비율: 민준님 50% · 서연님 50%");
  });

  it("둘 다 잘 웃으면 유머가, 한쪽만 웃으면 유머가 상대적으로 낮다", () => {
    const both = computeSubScores(80, person({ laughCount: 30 }), person({ laughCount: 30 }));
    const one = computeSubScores(80, person({ laughCount: 30 }), person({ laughCount: 0 }));
    expect(both.scores.humor - both.total).toBeGreaterThan(one.scores.humor - one.total);
    expect(one.reasons.humor.versusTotal).toContain("낮아요");
  });

  it("메시지가 0개여도 오류 없이 계산", () => {
    const r = computeSubScores(70, person({ messageCount: 0, avgBurst: 0 }), person());
    expect(Number.isFinite(r.scores.expression)).toBe(true);
  });
});
