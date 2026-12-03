import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { computeGroupChemistry, countExchanges, GROUP_SCORE_ITEMS } from "@/core/analysis/group-chemistry";
import { computeStatistics } from "@/core/analysis/statistics";
import { normalizeGroupDynamics, personalizeReport } from "@/core/ai/schema";
import { decodeChatFile } from "@/core/parser/encoding";
import { parseKakaoChat } from "@/core/parser/kakao-parser";
import { defaultSelection, validateSelection } from "@/core/parser/validator";

const chat = parseKakaoChat(
  decodeChatFile(new Uint8Array(readFileSync(join(__dirname, "..", "fixtures", "group-mobile.txt")))).text,
);
const stats = computeStatistics(chat);

describe("단톡방 케미 지수", () => {
  const g = computeGroupChemistry(chat, stats.participants, stats.activeDays);

  it("총점과 세부 항목은 0~100, 총점은 세부 항목의 가중 평균", () => {
    const weighted = GROUP_SCORE_ITEMS.reduce((s, i) => s + g.scores[i.key] * i.weight, 0);
    expect(Math.abs(weighted - g.total)).toBeLessThanOrEqual(1);
    for (const v of [g.total, ...Object.values(g.scores)]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(g.grade).toBeTruthy();
  });

  it("세부 항목마다 실제 숫자가 들어간 이유가 있다", () => {
    for (const i of GROUP_SCORE_ITEMS) {
      expect(g.reasons[i.key].facts.length).toBeGreaterThan(0);
      expect(g.reasons[i.key].summary).toBeTruthy();
    }
  });

  it("참여 균형·먼저 말 꺼내기 이유에는 모든 멤버가 나온다", () => {
    expect(g.reasons.balance.facts).toHaveLength(stats.participants.length);
    const starters = g.reasons.vitality.facts.find((f) => f.startsWith("먼저 말 꺼내기"))!;
    for (const p of stats.participants) {
      expect(g.reasons.balance.facts.some((f) => f.startsWith(`${p.name}님`))).toBe(true);
      expect(starters).toContain(`${p.name}님`);
    }
  });

  it("베스트 케미 조합은 최대 3쌍, 많이 주고받은 순서", () => {
    expect(g.bestDuos.length).toBeGreaterThan(0);
    expect(g.bestDuos.length).toBeLessThanOrEqual(3);
    for (let i = 1; i < g.bestDuos.length; i++) {
      expect(g.bestDuos[i - 1].exchanges).toBeGreaterThanOrEqual(g.bestDuos[i].exchanges);
    }
    const ids = new Set(stats.participants.map((p) => p.participantId));
    for (const d of g.bestDuos) for (const id of d.ids) expect(ids.has(id)).toBe(true);
  });

  it("선택하지 않은 멤버는 조합에 들어가지 않는다", () => {
    const two = stats.participants.slice(0, 2).map((p) => p.participantId);
    for (const key of countExchanges(chat, two).keys()) {
      for (const id of key.split("|")) expect(two).toContain(id);
    }
  });
});

describe("단톡방 인원 제한", () => {
  it("기본 선택과 검사 모두 최대 6명", () => {
    const many = { ...chat, participants: Array.from({ length: 8 }, (_, i) => ({ ...chat.participants[0], id: `p${i}`, messageCount: 10 })) };
    expect(defaultSelection(many, "friend_group")).toHaveLength(6);
    expect(validateSelection(many, "friend_group", many.participants.slice(0, 7).map((p) => p.id)).ok).toBe(false);
  });
});

describe("단톡방 AI 결과 정리", () => {
  it("없는 멤버에게 쓴 조언은 모두에게로 돌린다", () => {
    const r = normalizeGroupDynamics(
      {
        goodMatch: [{ title: "a", detail: "b" }],
        misunderstandings: [{ title: "c", detail: "d" }],
        tips: [
          { to: "C", title: "t1", detail: "d1", tryThis: "" },
          { to: "F", title: "t2", detail: "d2", tryThis: "x" },
          { to: "all", title: "t3", detail: "d3", tryThis: "" },
        ],
        insufficientData: false,
      },
      ["A", "B", "C"],
    );
    expect(r.tips.map((t) => t.to)).toEqual(["C", null, null]);
  });

  it("C~F 표기도 실제 이름·id로 바뀐다", () => {
    const r = personalizeReport(
      { text: "{C}님과 E님이 잘 맞아요", participantId: "C", to: "E" },
      { A: "가", B: "나", C: "다", D: "라", E: "마" },
      { A: "p0", B: "p1", C: "p2", D: "p3", E: "p4" },
    );
    expect(r).toEqual({ text: "다님과 마님이 잘 맞아요", participantId: "p2", to: "p4" });
  });
});
