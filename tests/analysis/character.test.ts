import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assignCharacters, CHARACTERS } from "@/core/analysis/character";
import type { ParticipantStats } from "@/core/analysis/statistics";

/** 일반적인 카톡 기준값에 가까운 "평범한" 사람 */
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

const idOf = (r: ReturnType<typeof assignCharacters>, name: string) => r.find((x) => x.name === name)!.character.id;

describe("동물 캐릭터 목록", () => {
  it("28종이고 이미지 파일이 모두 있다", () => {
    const list = Object.values(CHARACTERS);
    expect(list.length).toBe(28);
    for (const ch of list) {
      expect(existsSync(join(__dirname, "..", "..", "public", ch.image))).toBe(true);
    }
  });
});

describe("동물 캐릭터 지정", () => {
  it("질문이 유독 많으면 강아지 계열, 웃음이 유독 많으면 토끼 계열", () => {
    const r = assignCharacters([
      person("p0", "민준", { questionCount: 40, laughCount: 10 }),
      person("p1", "서연", { laughCount: 60, questionCount: 5 }),
    ]);
    expect(["puppy", "tiger"]).toContain(idOf(r, "민준"));
    expect(["rabbit", "seal", "fox", "otter"]).toContain(idOf(r, "서연"));
  });

  it("새벽 메시지가 0이면 여우·부엉이가 될 수 없다", () => {
    const r = assignCharacters([
      person("p0", "가", { lateNightCount: 0, laughCount: 60 }),
      person("p1", "나", { lateNightCount: 0, avgTextLength: 40 }),
    ]);
    for (const x of r) expect(["fox", "owl"]).not.toContain(x.character.id);
  });

  it("두 사람에게 같은 캐릭터를 주지 않는다", () => {
    const r = assignCharacters([
      person("p0", "가", { questionCount: 40 }),
      person("p1", "나", { questionCount: 40 }),
    ]);
    expect(r[0].character.id).not.toBe(r[1].character.id);
  });

  it("메시지 수가 10배여도 비율이 같으면 캐릭터가 같다", () => {
    const small = person("p0", "가", { questionCount: 40 });
    const big = person("p0", "가", {
      messageCount: 1000, textCount: 1000, questionCount: 400, laughCount: 200, cryCount: 50,
      exclaimCount: 80, heartCount: 20, shortReplyCount: 250, conversationStarts: 30,
      lateNightCount: 50, morningCount: 80, mediaCount: 30, emoticonCount: 30,
    });
    const other = person("p1", "나");
    expect(assignCharacters([big, other])[0].character.id).toBe(assignCharacters([small, other])[0].character.id);
  });

  it("두드러진 특징이 없으면 균형 잡힌 돌고래", () => {
    const r = assignCharacters([person("p0", "가"), person("p1", "나")]);
    expect(r.map((x) => x.character.id)).toContain("dolphin");
  });

  it("근거 문장에는 실제 수치가 들어간다", () => {
    const r = assignCharacters([person("p0", "가", { questionCount: 40 }), person("p1", "나")]);
    const reasons = r.find((x) => x.name === "가")!.reasons;
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons.some((x) => x.evidence.includes("40"))).toBe(true);
  });

  it("단체방 20명도 모두 서로 다른 캐릭터", () => {
    const people = Array.from({ length: 20 }, (_, i) =>
      person(`p${i}`, `사람${i}`, { questionCount: i * 2, laughCount: 40 - i * 2, avgBurst: 1 + i / 10 }),
    );
    const ids = assignCharacters(people).map((x) => x.character.id);
    expect(new Set(ids).size).toBe(20);
  });
});
