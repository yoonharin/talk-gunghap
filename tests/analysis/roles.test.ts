import { describe, expect, it } from "vitest";
import { assignRoles, COUPLE_ROLES, FRIEND_ROLES, rolesFor } from "@/core/analysis/roles";
import type { ParticipantStats } from "@/core/analysis/statistics";

function person(id: string, over: Partial<ParticipantStats> = {}): ParticipantStats {
  return {
    participantId: id,
    name: id,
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

describe("관계별 역할 유형", () => {
  it("연인·친구 각 15종, id가 겹치지 않는다", () => {
    expect(COUPLE_ROLES).toHaveLength(15);
    expect(FRIEND_ROLES).toHaveLength(15);
    for (const list of [COUPLE_ROLES, FRIEND_ROLES]) expect(new Set(list.map((r) => r.id)).size).toBe(15);
  });

  it("관계 유형에 맞는 목록을 쓴다", () => {
    expect(rolesFor("couple")).toBe(COUPLE_ROLES);
    expect(rolesFor("friend_1on1")).toBe(FRIEND_ROLES);
    expect(rolesFor("friend_group")).toBe(FRIEND_ROLES);
    expect(rolesFor("family_1on1").map((r) => r.name)).toContain("집안 총무");
  });

  it("연인: 먼저 연락 많고 하트 많으면 직진 연애러, 먼저 연락 적으면 밀당 고수", () => {
    const r = assignRoles(
      [person("a", { conversationStarts: 12, heartCount: 8 }), person("b", { conversationStarts: 1, shortReplyCount: 40 })],
      "couple",
    );
    expect(r[0].role.name).toBe("직진 연애러");
    expect(r[1].role.name).toBe("밀당 고수");
  });

  it("친구: 두 사람에게 다른 유형, 특징 없으면 든든한 베프", () => {
    const r = assignRoles([person("a"), person("b")], "friend_1on1");
    expect(r[0].role.id).not.toBe(r[1].role.id);
    expect(r.map((x) => x.role.name)).toContain("든든한 베프");
  });
});
