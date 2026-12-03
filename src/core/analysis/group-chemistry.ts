/**
 * 단톡방 전용 지표 (AI 없이, 실제 대화 통계로 계산).
 *
 *  - 단톡방 케미 지수: 1:1의 "궁합 점수" 대신 "이 단톡방이 얼마나 잘 굴러가는지"를 0~100으로 보여 준다.
 *    세부 항목 5개를 실제 숫자로 계산하고, 누르면 이유(실제 숫자)를 보여 준다.
 *  - 베스트 케미 조합: 누가 말한 바로 뒤에 누가 이어 말했는지 세서, 가장 잘 주고받는 짝을 뽑는다.
 */

import type { ParsedChat } from "@/types/chat";
import type { ParticipantStats } from "./statistics";

export type GroupScoreKey = "tikitaka" | "balance" | "reaction" | "care" | "vitality";

export const GROUP_SCORE_ITEMS: { key: GroupScoreKey; label: string; weight: number }[] = [
  { key: "tikitaka", label: "티키타카", weight: 0.25 },
  { key: "balance", label: "참여 균형", weight: 0.2 },
  { key: "reaction", label: "리액션 온도", weight: 0.2 },
  { key: "care", label: "관심 지수", weight: 0.2 },
  { key: "vitality", label: "단톡방 활기", weight: 0.15 },
];

export interface GroupScoreReason {
  measures: string;
  facts: string[];
  summary: string;
}

export interface GroupDuo {
  /** 두 사람의 participantId */
  ids: [string, string];
  names: [string, string];
  /** 서로 이어 말한 횟수 (A 다음 B + B 다음 A) */
  exchanges: number;
  /** 두 사람의 전체 이어 말하기 중 차지하는 비율 (0~100) */
  share: number;
}

export interface GroupChemistry {
  total: number;
  grade: string;
  headline: string;
  scores: Record<GroupScoreKey, number>;
  reasons: Record<GroupScoreKey, GroupScoreReason>;
  /** 서로 가장 잘 주고받는 짝 TOP 3 */
  bestDuos: GroupDuo[];
}

/** 이 시간 안에 다른 사람이 이어 말하면 "주고받았다"로 본다 */
export const REPLY_WINDOW_MINUTES = 30;

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const per100 = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

function minutesOf(ts: string): number {
  const [d, t] = ts.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [h, min] = t.split(":").map(Number);
  return Date.UTC(y, m - 1, day, h, min) / 60000;
}

/** 0~1: 값들이 얼마나 고르게 나뉘었는지 (정규화 엔트로피). 한 명이면 1 */
function evenness(values: number[]): number {
  const total = values.reduce((s, v) => s + v, 0);
  if (values.length <= 1 || total === 0) return 1;
  const h = values.reduce((s, v) => (v > 0 ? s - (v / total) * Math.log(v / total) : s), 0);
  return h / Math.log(values.length);
}

/** 누가 말한 뒤 다른 사람이 이어 말한 횟수 (짝별, 방향 없음) */
export function countExchanges(chat: ParsedChat, memberIds: string[]): Map<string, number> {
  const idOf = new Map(chat.participants.map((p) => [p.originalName, p.id]));
  const members = new Set(memberIds);
  const pairs = new Map<string, number>();
  let prev: { id: string; minute: number | null } | null = null;
  for (const m of chat.messages) {
    if (m.messageType === "system") continue;
    const id = idOf.get(m.sender);
    if (!id || !members.has(id)) continue;
    const minute = m.timestamp ? minutesOf(m.timestamp) : null;
    if (
      prev &&
      prev.id !== id &&
      (minute === null || prev.minute === null || minute - prev.minute <= REPLY_WINDOW_MINUTES)
    ) {
      const key = [prev.id, id].sort().join("|");
      pairs.set(key, (pairs.get(key) ?? 0) + 1);
    }
    prev = { id, minute };
  }
  return pairs;
}

const GRADES: [number, string, string][] = [
  [85, "매일이 축제 단톡방", "알림이 쉴 틈 없이 울리고, 누가 말해도 바로 받아 주는 방이에요."],
  [75, "티키타카 맛집 단톡방", "주고받는 박자가 잘 맞아서 대화가 끊기지 않고 이어지는 방이에요."],
  [65, "편안한 아지트 단톡방", "무리해서 떠들지 않아도 필요할 때 모이는 편안한 방이에요."],
  [55, "조용하지만 끈끈한 단톡방", "말수는 적어도 할 말은 하고, 서로를 챙기는 방이에요."],
  [0, "가끔 깨어나는 휴화산 단톡방", "평소엔 조용하다가 이야깃거리가 생기면 한 번에 터지는 방이에요."],
];

export function computeGroupChemistry(
  chat: ParsedChat,
  members: ParticipantStats[],
  activeDays: number,
): GroupChemistry {
  const ids = members.map((m) => m.participantId);
  const nameOf = new Map(members.map((m) => [m.participantId, m.name]));
  const totalMsgs = members.reduce((s, m) => s + m.messageCount, 0);
  const sum = (f: (m: ParticipantStats) => number) => members.reduce((s, m) => s + f(m), 0);
  const rate = (n: number) => (totalMsgs > 0 ? n / totalMsgs : 0);

  // 티키타카: 한 사람이 몰아서 보내기보다 여러 사람이 번갈아 말할수록 높게
  const burst = totalMsgs > 0 ? sum((m) => m.avgBurst * m.messageCount) / totalMsgs : 1;
  const tikitakaSig = clamp(100 - (burst - 1) * 45);

  // 참여 균형: 메시지가 멤버들에게 고르게 나뉘었는지
  const balanceEven = evenness(members.map((m) => m.messageCount));
  const balanceSig = clamp(balanceEven * 100);

  // 리액션 온도: ㅋㅋ·느낌표·이모티콘·하트·ㅠㅠ 반응의 양
  const reactionCount = sum((m) => m.laughCount + m.exclaimCount + m.emoticonCount + m.heartCount + m.cryCount);
  const reactionSig = clamp((rate(reactionCount) / 0.45) * 100);

  // 관심 지수: 질문하고 사진·파일로 근황을 나누는 정도
  const careCount = sum((m) => m.questionCount + m.mediaCount);
  const careSig = clamp((rate(careCount) / 0.3) * 100);

  // 단톡방 활기: 하루 평균 대화량 + 먼저 말을 꺼내는 사람이 다양한지
  const perDay = activeDays > 0 ? totalMsgs / activeDays : 0;
  const starterEven = evenness(members.map((m) => m.conversationStarts));
  const vitalitySig = clamp(60 * Math.min(1, perDay / 40) + 40 * starterEven);

  const signals: Record<GroupScoreKey, number> = {
    tikitaka: tikitakaSig,
    balance: balanceSig,
    reaction: reactionSig,
    care: careSig,
    vitality: vitalitySig,
  };
  // 신호(0~100)를 점수(45~97)로: 아주 조용한 방도 "나쁜 방"처럼 보이지 않게 바닥을 둔다
  const toScore = (sig: number) => Math.round(45 + sig * 0.52);
  const scores = Object.fromEntries(
    Object.entries(signals).map(([k, v]) => [k, toScore(v)]),
  ) as Record<GroupScoreKey, number>;
  const total = Math.round(GROUP_SCORE_ITEMS.reduce((s, i) => s + scores[i.key] * i.weight, 0));
  const [, grade, headline] = GRADES.find(([min]) => total >= min)!;

  // 가장 많이/적게 한 사람
  const byMsgs = [...members].sort((a, b) => b.messageCount - a.messageCount);
  const top = byMsgs[0];
  const starters = [...members].sort((a, b) => b.conversationStarts - a.conversationStarts);
  const tier = (sig: number, high: string, mid: string, low: string) => (sig >= 65 ? high : sig >= 40 ? mid : low);

  const reasons: Record<GroupScoreKey, GroupScoreReason> = {
    tikitaka: {
      measures: "한 사람이 몰아서 보내기보다 여러 사람이 번갈아 주고받을수록 높아요.",
      facts: [
        `한 번 말할 때 평균 ${Math.round(burst * 10) / 10}개씩 보내요`,
        ...[...members]
          .sort((a, b) => a.avgBurst - b.avgBurst)
          .slice(0, 1)
          .map((m) => `가장 짧게 끊어 주고받는 사람: ${m.name}님 (평균 ${m.avgBurst}개)`),
      ],
      summary: tier(
        tikitakaSig,
        "말이 나오면 바로 다른 사람이 받아서, 대화가 핑퐁처럼 빠르게 오가요.",
        "주고받는 흐름은 무난한 편이에요. 가끔 한 사람이 몇 개씩 이어서 보내요.",
        "한 사람이 길게 몰아서 말하고 나머지가 듣는 장면이 많은 편이에요.",
      ),
    },
    balance: {
      measures: "보낸 메시지가 멤버들에게 얼마나 고르게 나뉘었는지를 봐요.",
      facts: byMsgs.slice(0, 3).map((m) => `${m.name}님: 전체의 ${per100(m.messageCount, totalMsgs)}%`),
      summary: tier(
        balanceSig,
        "모두가 비슷하게 말해서, 누구 하나 소외되지 않는 방이에요.",
        `대체로 고르지만 ${top?.name ?? "한 사람"}님이 조금 더 대화를 이끌어요.`,
        `${top?.name ?? "한 사람"}님이 대화의 중심이고, 나머지는 주로 듣는 편이에요.`,
      ),
    },
    reaction: {
      measures: "ㅋㅋ·느낌표·이모티콘·하트·ㅠㅠ 같은 반응이 얼마나 오가는지를 봐요.",
      facts: [
        `메시지 100개 중 ${per100(reactionCount, totalMsgs)}개에 반응 표현`,
        `웃음 ${sum((m) => m.laughCount)}번 · 이모티콘 ${sum((m) => m.emoticonCount)}번`,
      ],
      summary: tier(
        reactionSig,
        "누가 무슨 말을 해도 리액션이 쏟아지는 따뜻한 방이에요.",
        "반응은 적당히 오가요. 웃긴 얘기가 나오면 확실히 터져요.",
        "반응 표현은 담백한 편이에요. 말보다 행동으로 챙기는 방일 수 있어요.",
      ),
    },
    care: {
      measures: "서로에게 질문하고 사진·파일로 근황을 나누는 정도를 봐요.",
      facts: [
        `질문 ${sum((m) => m.questionCount)}번 · 사진·파일 ${sum((m) => m.mediaCount)}번`,
        `메시지 100개 중 ${per100(careCount, totalMsgs)}개가 질문이나 공유`,
      ],
      summary: tier(
        careSig,
        "서로의 근황을 묻고 일상을 자주 나누는 다정한 방이에요.",
        "관심은 적당히 오가요. 필요한 순간엔 서로 챙겨요.",
        "질문이나 공유는 적은 편이에요. 각자의 이야기를 툭툭 던지는 방이에요.",
      ),
    },
    vitality: {
      measures: "대화한 날 하루 평균 대화량과, 먼저 말을 꺼내는 사람이 다양한지를 봐요.",
      facts: [
        `대화한 날 하루 평균 메시지 ${Math.round(perDay)}개`,
        `먼저 말 꺼내기: ${starters
          .slice(0, 3)
          .map((m) => `${m.name}님 ${m.conversationStarts}번`)
          .join(" · ")}`,
      ],
      summary: tier(
        vitalitySig,
        "여러 사람이 돌아가며 말을 꺼내서 방이 늘 살아 있어요.",
        `대화량은 적당하고, 주로 ${starters[0]?.name ?? "한 사람"}님이 말을 꺼내요.`,
        `조용한 날이 많고, 말을 꺼내는 사람이 ${starters[0]?.name ?? "한 사람"}님에게 몰려 있어요.`,
      ),
    },
  };

  const exchanges = countExchanges(chat, ids);
  const allEx = [...exchanges.values()].reduce((s, v) => s + v, 0);
  const bestDuos: GroupDuo[] = [...exchanges.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([key, n]) => {
      const [x, y] = key.split("|");
      return {
        ids: [x, y],
        names: [nameOf.get(x) ?? "", nameOf.get(y) ?? ""],
        exchanges: n,
        share: per100(n, allEx),
      };
    });

  return { total, grade, headline, scores, reasons, bestDuos };
}
