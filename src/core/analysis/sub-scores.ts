/**
 * 궁합 세부 항목 점수와 그 이유 (AI 없이, 실제 대화 통계로 계산).
 *
 * 총점은 두 동물 조합으로 정해진 값을 그대로 쓴다. 세부 항목은 총점에서 출발해
 * 항목별 대화 습관 신호(0~100)에 따라 위아래로 조정하고, 가중 평균이 총점과 거의 같도록 맞춘다.
 * 그래서 팝업에 "어떤 숫자 때문에 이 점수인지"를 실제 숫자로 보여 줄 수 있다.
 */

import type { ParticipantStats } from "./statistics";

export type SubScoreKey = "chemistry" | "expression" | "interests" | "humor" | "balance";

export const SUB_SCORE_ITEMS: { key: SubScoreKey; label: string; weight: number }[] = [
  { key: "chemistry", label: "대화 케미", weight: 0.3 },
  { key: "expression", label: "표현 궁합", weight: 0.25 },
  { key: "interests", label: "관심사 교집합", weight: 0.2 },
  { key: "humor", label: "유머 궁합", weight: 0.15 },
  { key: "balance", label: "대화 균형", weight: 0.1 },
];

export interface SubScoreReason {
  /** 이 항목이 무엇을 보는지 */
  measures: string;
  /** 두 사람의 실제 숫자 */
  facts: string[];
  /** 대화에서 보인 모습 한 문장 */
  summary: string;
  /** 총점과 비교한 설명 한 문장 */
  versusTotal: string;
  /** 총점(동물 조합 점수) 대비 조정 폭 */
  diff: number;
}

export interface SubScores {
  total: number;
  scores: Record<SubScoreKey, number>;
  reasons: Record<SubScoreKey, SubScoreReason>;
}

/** 신호 1점당 조정 폭: 신호 0 → -12점, 100 → +12점 */
const ADJUST_PER_POINT = 0.24;

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const per100 = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
/** 두 값이 얼마나 비슷한지 (0~1). 둘 다 0이면 1 */
const ratio = (x: number, y: number) => (Math.max(x, y) === 0 ? 1 : Math.min(x, y) / Math.max(x, y));

interface Signal {
  signal: number;
  measures: string;
  facts: string[];
  high: string;
  mid: string;
  low: string;
}

function signals(a: ParticipantStats, b: ParticipantStats, na: string, nb: string): Record<SubScoreKey, Signal> {
  const rate = (s: ParticipantStats, n: number) => (s.messageCount > 0 ? n / s.messageCount : 0);

  // 대화 케미: 한 번에 몰아 보내기보다 주고받는 핑퐁이 많을수록 높게
  const burst = (a.avgBurst + b.avgBurst) / 2;
  const chemistry = clamp(100 - (burst - 1) * 40);

  // 표현 궁합: 감정 표현(하트·느낌표·ㅠㅠ·이모티콘)의 양과 두 사람의 결이 비슷한 정도
  const exprOf = (s: ParticipantStats) => s.heartCount + s.exclaimCount + s.cryCount + s.emoticonCount;
  const ea = rate(a, exprOf(a));
  const eb = rate(b, exprOf(b));
  const expression = clamp(100 * (0.5 * Math.min(1, (ea + eb) / 2 / 0.3) + 0.5 * ratio(ea, eb)));

  // 관심사 교집합: 서로에게 묻고(질문) 일상을 나누는(사진·파일) 정도와 양쪽이 고르게 하는지
  const ia = rate(a, a.questionCount + a.mediaCount);
  const ib = rate(b, b.questionCount + b.mediaCount);
  const interests = clamp(100 * (0.6 * Math.min(1, (ia + ib) / 2 / 0.35) + 0.4 * ratio(ia, ib)));

  // 유머 궁합: ㅋㅋ·ㅎㅎ 웃음의 양과 두 사람이 비슷하게 웃는지
  const la = rate(a, a.laughCount);
  const lb = rate(b, b.laughCount);
  const humor = clamp(100 * (0.6 * Math.min(1, (la + lb) / 2 / 0.3) + 0.4 * ratio(la, lb)));

  // 대화 균형: 보낸 메시지 양과 먼저 말 거는 횟수가 한쪽으로 쏠리지 않았는지
  const total = a.messageCount + b.messageCount;
  const balance = clamp(100 * (0.6 * ratio(a.messageCount, b.messageCount) + 0.4 * ratio(a.conversationStarts, b.conversationStarts)));

  return {
    chemistry: {
      signal: chemistry,
      measures: "말을 주고받는 템포 — 한 사람이 몰아서 보내기보다 번갈아 주고받을수록 높아요.",
      facts: [`${na}님: 한 번 말할 때 평균 ${a.avgBurst}개씩 보내요`, `${nb}님: 한 번 말할 때 평균 ${b.avgBurst}개씩 보내요`],
      high: "두 사람 모두 짧게 주고받는 핑퐁이 많아서 대화 흐름이 잘 이어져요.",
      mid: "주고받는 흐름은 무난한 편이에요. 가끔 한쪽이 몇 개씩 이어서 보내요.",
      low: "한 번에 여러 개를 몰아서 보내는 일이 많아 주고받는 템포는 조금 느슨한 편이에요.",
    },
    expression: {
      signal: expression,
      measures: "감정 표현(하트·느낌표·ㅠㅠ·이모티콘)의 양과, 두 사람의 표현 온도가 비슷한지를 봐요.",
      facts: [
        `${na}님: 메시지 100개 중 ${per100(exprOf(a), a.messageCount)}개에 감정 표현`,
        `${nb}님: 메시지 100개 중 ${per100(exprOf(b), b.messageCount)}개에 감정 표현`,
      ],
      high: "두 사람 모두 감정을 잘 드러내고 표현의 온도도 비슷해요.",
      mid: "표현은 적당한 편이에요. 한 사람이 조금 더 표현하는 쪽이에요.",
      low: "감정 표현이 적거나 두 사람의 표현 온도 차이가 큰 편이에요.",
    },
    interests: {
      signal: interests,
      measures: "서로에게 질문하고 사진·파일로 일상을 나누는 정도, 그리고 양쪽이 고르게 하는지를 봐요.",
      facts: [
        `${na}님: 질문 ${a.questionCount}번 · 사진·파일 ${a.mediaCount}번`,
        `${nb}님: 질문 ${b.questionCount}번 · 사진·파일 ${b.mediaCount}번`,
      ],
      high: "서로 묻고 일상을 나누는 일이 많아서 관심이 잘 맞닿아 있어요.",
      mid: "관심을 주고받는 정도는 보통이에요. 한쪽이 조금 더 묻고 나누는 편이에요.",
      low: "질문이나 일상 공유가 적거나 한쪽에 몰려 있는 편이에요.",
    },
    humor: {
      signal: humor,
      measures: "ㅋㅋ·ㅎㅎ 같은 웃음의 양과, 두 사람이 비슷하게 웃는지를 봐요.",
      facts: [
        `${na}님: 메시지 100개 중 ${per100(a.laughCount, a.messageCount)}개에 웃음`,
        `${nb}님: 메시지 100개 중 ${per100(b.laughCount, b.messageCount)}개에 웃음`,
      ],
      high: "두 사람 모두 잘 웃고 웃음의 박자도 비슷해요.",
      mid: "웃음은 적당히 오가요. 한 사람이 조금 더 잘 웃는 편이에요.",
      low: "웃음 표현이 적거나 한쪽이 훨씬 많이 웃는 편이에요.",
    },
    balance: {
      signal: balance,
      measures: "보낸 메시지 양과 먼저 말을 거는 횟수가 한쪽으로 쏠리지 않았는지를 봐요.",
      facts: [
        `메시지 비율: ${na}님 ${per100(a.messageCount, total)}% · ${nb}님 ${per100(b.messageCount, total)}%`,
        `먼저 말 걸기: ${na}님 ${a.conversationStarts}번 · ${nb}님 ${b.conversationStarts}번`,
      ],
      high: "대화량과 먼저 연락하는 횟수가 고르게 나뉘어 있어요.",
      mid: "대체로 고르지만 한쪽이 조금 더 많이 말하거나 먼저 연락해요.",
      low: "대화량이나 먼저 연락하는 쪽이 한 사람에게 많이 쏠려 있어요.",
    },
  };
}

export function computeSubScores(
  total: number,
  a: ParticipantStats,
  b: ParticipantStats,
  names: [string, string] = [a.name, b.name],
): SubScores {
  const sig = signals(a, b, names[0], names[1]);

  // 1) 총점에서 출발해 신호만큼 조정
  const raw = Object.fromEntries(
    SUB_SCORE_ITEMS.map(({ key }) => [key, total + (sig[key].signal - 50) * ADJUST_PER_POINT]),
  ) as Record<SubScoreKey, number>;
  // 2) 가중 평균이 총점과 같아지도록 전체를 같은 만큼 옮긴다
  const avg = SUB_SCORE_ITEMS.reduce((s, { key, weight }) => s + raw[key] * weight, 0);
  const shift = total - avg;

  const scores = {} as Record<SubScoreKey, number>;
  const reasons = {} as Record<SubScoreKey, SubScoreReason>;
  for (const { key } of SUB_SCORE_ITEMS) {
    const score = Math.round(clamp(raw[key] + shift));
    const s = sig[key];
    scores[key] = score;
    reasons[key] = {
      measures: s.measures,
      facts: s.facts,
      summary: s.signal >= 65 ? s.high : s.signal >= 40 ? s.mid : s.low,
      diff: score - total,
      versusTotal:
        score - total >= 3
          ? `다른 항목보다 이 부분이 잘 맞아서 총점(${total}점)보다 ${score - total}점 높아요.`
          : score - total <= -3
            ? `다른 항목보다 이 부분이 조금 아쉬워서 총점(${total}점)보다 ${total - score}점 낮아요.`
            : `총점(${total}점)과 비슷한 수준이에요.`,
    };
  }
  return { total, scores, reasons };
}
