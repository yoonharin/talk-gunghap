import { describe, expect, it } from "vitest";
import { CHARACTERS } from "@/core/analysis/character";
import { allCharacterPairs, computePairCompatibility, TEMPERAMENTS } from "@/core/analysis/compatibility";

describe("동물 조합 궁합", () => {
  it("28종 모두 기질이 정해져 있다", () => {
    for (const id of Object.keys(CHARACTERS)) expect(TEMPERAMENTS[id as keyof typeof TEMPERAMENTS]).toBeDefined();
  });

  it("378개 조합 모두 55~98점, 잘 맞는 이유와 안 맞는 이유가 있다", () => {
    const pairs = allCharacterPairs();
    expect(pairs.length).toBe(378);
    for (const [a, b] of pairs) {
      const r = computePairCompatibility(a, b);
      expect(r.score).toBeGreaterThanOrEqual(55);
      expect(r.score).toBeLessThanOrEqual(98);
      expect(r.good.length).toBeGreaterThan(0);
      expect(r.bad.length).toBeGreaterThan(0);
    }
  });

  it("같은 조합은 순서가 바뀌어도 같은 점수", () => {
    const { puppy, cat } = CHARACTERS;
    expect(computePairCompatibility(puppy, cat).score).toBe(computePairCompatibility(cat, puppy).score);
    expect(computePairCompatibility(puppy, cat).good).toEqual(computePairCompatibility(cat, puppy).good);
  });

  it("점수가 한쪽에 몰리지 않고 고르게 퍼져 있다", () => {
    const scores = allCharacterPairs().map(([a, b]) => computePairCompatibility(a, b).score);
    const grades = new Set(allCharacterPairs().map(([a, b]) => computePairCompatibility(a, b).grade));
    expect(Math.max(...scores) - Math.min(...scores)).toBeGreaterThanOrEqual(25);
    expect(grades.size).toBeGreaterThanOrEqual(4);
  });

  it("헤드라인 조사(와/과)가 맞다", () => {
    const r = computePairCompatibility(CHARACTERS.polar_bear, CHARACTERS.cat);
    expect(r.headline).toMatch(/북극곰과 |고양이와 /);
  });
});
