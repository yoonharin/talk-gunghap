import { describe, expect, it } from "vitest";
import { CHARACTERS } from "@/core/analysis/character";
import { allCharacterPairs, computePairCompatibility } from "@/core/analysis/compatibility";
import { assignFamilyRoles, FAMILY_ROLES } from "@/core/analysis/family-role";
import type { ParticipantStats } from "@/core/analysis/statistics";
import { parseKakaoChat } from "@/core/parser/kakao-parser";
import { validateSelection } from "@/core/parser/validator";

function person(id: string, name: string, over: Partial<ParticipantStats> = {}): ParticipantStats {
  return {
    participantId: id,
    name,
    messageCount: 100,
    textCount: 100,
    mediaCount: 3,
    emoticonCount: 3,
    questionCount: 10,
    laughCount: 20,
    cryCount: 5,
    exclaimCount: 8,
    heartCount: 2,
    shortReplyCount: 25,
    avgTextLength: 12,
    conversationStarts: 3,
    lateNightCount: 5,
    morningCount: 8,
    avgBurst: 1.8,
    ...over,
  };
}

describe("가족 역할", () => {
  it("15종이고 집안 총무가 있다", () => {
    expect(Object.keys(FAMILY_ROLES)).toHaveLength(15);
    expect(Object.values(FAMILY_ROLES).map((r) => r.name)).toContain("집안 총무");
  });

  it("먼저 챙기고 질문이 많으면 집안 총무, 웃음이 많으면 분위기 메이커", () => {
    const r = assignFamilyRoles([
      person("p0", "딸", { conversationStarts: 12, questionCount: 25, avgTextLength: 18, laughCount: 5 }),
      person("p1", "엄마", { laughCount: 60, emoticonCount: 5 }),
    ]);
    expect(r.find((x) => x.name === "딸")!.role.id).toBe("k_eldest_daughter");
    expect(r.find((x) => x.name === "엄마")!.role.id).toBe("maknae_on_top");
  });

  it("두 사람에게 같은 역할을 주지 않고, 근거 문장이 있다", () => {
    const r = assignFamilyRoles([person("p0", "가", { questionCount: 40 }), person("p1", "나", { questionCount: 40 })]);
    expect(r[0].role.id).not.toBe(r[1].role.id);
    expect(r.every((x) => x.reasons.length > 0)).toBe(true);
  });

  it("두드러진 특징이 없으면 균형 잡힌 중간다리", () => {
    const r = assignFamilyRoles([person("p0", "가"), person("p1", "나")]);
    expect(r.map((x) => x.role.id)).toContain("middle_bridge");
  });
});

describe("가족 궁합 표현", () => {
  it("점수는 같고 등급·한 줄 풀이만 가족용으로 바뀐다", () => {
    const { puppy, cat } = CHARACTERS;
    const normal = computePairCompatibility(puppy, cat);
    const family = computePairCompatibility(puppy, cat, { tone: "family", names: ["집안 총무", "츤데레 식구"] });
    expect(family.score).toBe(normal.score);
    expect(["찐 가족 케미", "든든한 한 팀", "알고 보면 닮은꼴", "티격태격 식구", "츤데레 가족"]).toContain(family.grade);
    expect(family.headline).toMatch(/^집안 총무와 츤데레 식구, /);
  });

  it("모든 동물 조합에 가족 등급이 붙는다", () => {
    for (const [a, b] of allCharacterPairs()) {
      expect(computePairCompatibility(a, b, { tone: "family" }).grade).toBeTruthy();
    }
  });
});

describe("가족 1:1 참여자 선택", () => {
  it("두 사람만 고를 수 있다", () => {
    const lines = ["--------------- 2026년 1월 1일 목요일 ---------------"];
    for (let i = 0; i < 10; i++) for (const p of ["엄마", "아빠", "나"]) lines.push(`[${p}] [오후 1:00] 안녕 ${i}`);
    const chat = parseKakaoChat(lines.join("\n"));
    expect(validateSelection(chat, "family_1on1", ["p0", "p1"]).ok).toBe(true);
    expect(validateSelection(chat, "family_1on1", ["p0", "p1", "p2"]).ok).toBe(false);
  });
});

describe("가족 역할 이름", () => {
  it("출생 순서·성별·부모 자식을 뜻하는 말을 쓰지 않는다", () => {
    for (const r of Object.values(FAMILY_ROLES)) {
      expect(r.name).not.toMatch(/장녀|장남|막내|효녀|효자|엄마|아빠|딸|아들/);
    }
  });
});
