/**
 * AI 연결 전, 990원 리포트 화면을 채우는 예시 내용.
 * 실제 분석 결과가 아니며 화면에 "예시" 표시를 함께 보여 준다.
 */

import type { DeepReport } from "@/types/report";

export interface SamplePerson {
  id: string;
  name: string;
}

const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * 세부 항목 점수: 아직 근거 계산이 없어 총점(동물 조합 점수) 기준으로 흩뿌린 값.
 * 가중 평균이 총점과 거의 같다.
 */
export function sampleSubScores(total: number): DeepReport["compatibility"] {
  return {
    total,
    chemistry: clampScore(total + 6),
    expression: clampScore(total - 8),
    interests: clampScore(total - 2),
    humor: clampScore(total + 8),
    balance: clampScore(total - 11),
  };
}

/**
 * @param total 동물 조합으로 미리 정해진 궁합 점수.
 *   세부 항목은 아직 예시값이라, 가중 평균이 총점과 거의 같도록 총점 기준으로 흩뿌린다.
 */
export function buildSampleReport(a: SamplePerson, b: SamplePerson, total: number): DeepReport {
  return {
    nickname: "질문 폭격기와 리액션 장인",
    overview: `${a.name}님이 질문으로 대화를 열면 ${b.name}님이 웃음과 짧은 리액션으로 받아 주는 흐름이 자주 보여요. 대화가 끊겨도 다시 이어지는 속도가 빨라서, 서로의 일상을 실시간으로 공유하는 사이예요. 다만 진지한 이야기에서는 대화 속도가 달라지는 순간이 있어요.`,
    compatibility: sampleSubScores(total),
    thinkingStyles: [
      {
        participantId: a.id,
        title: "궁금하면 바로 묻는 탐색형",
        description: `${a.name}님은 상대의 하루와 계획을 구체적으로 알고 싶어 하는 편이에요. 질문으로 대화를 이어 가며, 정보가 모이면 바로 다음 행동(약속, 메뉴)을 제안해요.`,
        habits: ["대화를 질문으로 시작해요", "약속을 먼저 제안해요", "한 번에 여러 메시지를 이어서 보내요", "답이 짧으면 한 번 더 물어봐요"],
        values: "함께 무엇을 할지 정하는 것",
        attachmentStyle: "불안형",
        mbti: "ENFJ",
        mbtiReason: "먼저 말을 걸고 질문으로 대화를 넓히는 모습이 외향형에 가까워요. 약속과 메뉴를 먼저 정하려는 점에서 계획형 성향이 보여요.",
        attachmentReason: "대화가 끊기면 먼저 질문을 보내 흐름을 다시 잇는 편이에요. 답이 짧게 오면 한 번 더 확인하는 질문을 덧붙이는 모습이 보여요.",
        whenUpset: "서운하면 질문이 늘고 메시지를 연달아 보내며 상대의 마음을 확인하려는 편이에요.",
      },
      {
        participantId: b.id,
        title: "분위기로 답하는 공감형",
        description: `${b.name}님은 정보보다 분위기로 반응하는 편이에요. 긴 설명보다는 웃음, 이모티콘, 짧은 답으로 마음을 표현해요.`,
        habits: ["ㅋㅋ로 대화의 온도를 올려요", "짧고 빠르게 답해요", "사진으로 순간을 공유해요", "선택은 상대에게 맡기는 편이에요"],
        values: "대화가 즐거운 것 자체",
        attachmentStyle: "안정형",
        mbti: "ISFP",
        mbtiReason: "먼저 길게 말하기보다 짧은 반응으로 분위기를 맞추는 편이에요. 선택을 상대에게 맡기고 그때그때 감정으로 반응하는 모습이 보여요.",
        attachmentReason: "연락 간격이 일정하고, 짧은 답에도 웃음과 감정 표현을 꾸준히 섞어요. 상대가 질문을 몰아 보내도 흔들리지 않고 자기 속도로 답해요.",
        whenUpset: "서운할 때도 말을 줄이기보다 ㅋㅋ와 짧은 답으로 분위기를 가볍게 돌리는 편이에요.",
      },
    ],
    goodMatch: [
      { title: "질문과 리액션의 핑퐁", detail: `${a.name}님의 질문에 ${b.name}님의 빠른 리액션이 붙으면서 대화가 오래 이어져요.` },
      { title: "웃음 코드가 비슷해요", detail: "농담이 나오면 둘 다 웃음으로 받아 주는 비율이 높아요." },
      { title: "약속이 빨리 정해져요", detail: "한 명이 제안하면 다른 한 명이 바로 수락하는 패턴이 자주 보여요." },
    ],
    misunderstandings: [
      {
        title: "짧은 답이 무심하게 느껴질 수 있어요",
        detail: `${b.name}님의 "ㅇㅇ", "응" 같은 짧은 답은 편해서 나오는 말이지만, 질문을 많이 하는 ${a.name}님에게는 대화를 끝내고 싶다는 신호로 읽힐 수 있어요.`,
      },
      {
        title: "질문이 몰리면 부담이 될 수 있어요",
        detail: `${a.name}님이 연달아 질문을 보내면, ${b.name}님은 하나씩 답하기 전에 다음 질문이 와서 놓치는 경우가 생겨요.`,
      },
    ],
    tips: [
      {
        to: a.id,
        title: "질문은 한 번에 하나씩",
        detail: "궁금한 게 여러 개라면 하나를 묻고 답을 기다려 보세요. 대화가 더 깊어져요.",
        tryThis: "오늘 제일 재밌었던 일 하나만 말해 줘!",
      },
      {
        to: b.id,
        title: "짧은 답에 한 마디만 더",
        detail: "\"응\" 뒤에 이유나 감정 한 마디를 붙이면 상대가 훨씬 안심해요.",
        tryThis: "응 좋아! 나도 그거 먹고 싶었어 ㅋㅋ",
      },
      {
        to: null,
        title: "진지한 대화는 전화나 만나서",
        detail: "고민 이야기처럼 길어지는 주제는 텍스트보다 목소리로 나누면 오해가 줄어들어요.",
      },
    ],
    disclaimer:
      "이 리포트는 대화 패턴을 바탕으로 한 재미용 분석이에요. 실제 성격·마음·관계의 미래를 판단하지 않아요.",
  };
}
