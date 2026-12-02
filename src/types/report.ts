/**
 * 990원 심층 리포트 데이터 구조.
 * 나중에 AI가 이 형태의 JSON을 돌려주고, 서버에서 스키마 검증 후 화면에 쓴다.
 * 대화 원문 인용은 넣지 않는다 (관찰한 패턴만 서술).
 */

export interface ThinkingStyle {
  participantId: string;
  /** 예: "결론부터 말하는 해결형" */
  title: string;
  /** 2~3문장 설명 */
  description: string;
  /** 대화에서 관찰된 습관 3개 */
  habits: string[];
  /** 이 사람이 대화에서 중요하게 여기는 것 */
  values: string;
}

export interface ChemistryPoint {
  title: string;
  detail: string;
}

export interface ImprovementTip {
  /** 누구에게 하는 조언인지 (participantId). 둘 다면 null */
  to: string | null;
  title: string;
  detail: string;
  /** 이렇게 말해 보기 예시 */
  tryThis?: string;
}

export interface DeepReport {
  /** 관계 별명. 예: "질문 폭격기와 리액션 장인" */
  nickname: string;
  /** 3~4문장 총평 */
  overview: string;
  /** 0~100. 근거가 부족하면 null */
  compatibility: {
    total: number | null;
    chemistry: number | null;
    expression: number | null;
    interests: number | null;
    humor: number | null;
    balance: number | null;
  };
  thinkingStyles: ThinkingStyle[];
  goodMatch: ChemistryPoint[];
  misunderstandings: ChemistryPoint[];
  tips: ImprovementTip[];
  disclaimer: string;
}
