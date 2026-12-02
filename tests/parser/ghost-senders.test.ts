import { describe, expect, it } from "vitest";
import { parseKakaoChat } from "@/core/parser/kakao-parser";

/** 두 사람이 많이 대화하고, 중간에 다른 대화를 복사해 붙여 넣은 상황 */
function chatWithPaste(mainCount: number) {
  const lines = ["--------------- 2026년 1월 1일 목요일 ---------------"];
  for (let i = 0; i < mainCount; i++) {
    lines.push(`[윤하린] [오후 1:00] 메시지 ${i}`);
    lines.push(`[:D] [오후 1:01] 답장 ${i}`);
  }
  // 윤하린이 다른 단톡방 대화를 붙여 넣음 → 그 안의 줄이 메시지처럼 보인다
  lines.push("[윤하린] [오후 2:00] 이거 봐 회사 단톡 ㅋㅋ");
  lines.push("[정지훈 파트장님] [오전 9:00] 오늘 회의 10시입니다");
  lines.push("[인턴 윤동건] [오전 9:01] 넵!");
  lines.push("[:D] [오후 2:01] ㅋㅋㅋ");
  return parseKakaoChat(lines.join("\n"));
}

describe("붙여 넣은 대화 속 가짜 참여자", () => {
  it("대화가 많을 때 극히 적게 나온 이름은 참여자에서 뺀다", () => {
    const chat = chatWithPaste(2000);
    expect(chat.participants.map((p) => p.originalName).sort()).toEqual([":D", "윤하린"]);
    expect(chat.ignoredSenderCount).toBe(2);
  });

  it("붙여 넣은 다른 대화방 사람의 이름·말은 어디에도 남지 않는다 (AI 전송 방지)", () => {
    const chat = chatWithPaste(2000);
    const all = JSON.stringify(chat.messages);
    expect(all).not.toContain("정지훈");
    expect(all).not.toContain("오늘 회의 10시입니다");
    expect(chat.messages.find((m) => m.content.startsWith("이거 봐 회사 단톡"))?.sender).toBe("윤하린");
  });

  it("메시지 합계가 참여자 합계와 맞는다", () => {
    const chat = chatWithPaste(2000);
    expect(chat.participants.reduce((s, p) => s + p.messageCount, 0)).toBe(chat.totalMessages);
  });

  it("대화가 적으면 아무도 빼지 않는다 (한두 마디 한 진짜 참여자 보호)", () => {
    const chat = chatWithPaste(20);
    expect(chat.participants).toHaveLength(4);
    expect(chat.ignoredSenderCount).toBe(0);
  });

  it("단체방의 조용한 멤버는 기준을 넘으면 남는다", () => {
    const lines = ["--------------- 2026년 1월 1일 목요일 ---------------"];
    for (let i = 0; i < 300; i++) lines.push(`[가] [오후 1:00] ${i}`, `[나] [오후 1:00] ${i}`);
    lines.push("[다] [오후 1:00] 안녕", "[다] [오후 1:00] 나도 있어");
    const chat = parseKakaoChat(lines.join("\n"));
    expect(chat.participants.map((p) => p.originalName)).toContain("다");
  });
});
