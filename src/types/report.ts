/**
 * 990원 심층 리포트 데이터 구조.
 * 나중에 AI가 이 형태의 JSON을 돌려주고, 서버에서 스키마 검증 후 화면에 쓴다.
 * 대화 원문 인용은 넣지 않는다 (관찰한 패턴만 서술).
 */

export interface ThinkingStyle {
  participantId: string;
  /** 예: "결론부터 말하는 해결형" */
  title: string;
  /** 4~6문장 자세한 설명 */
  description: string;
  /** 대화에서 관찰된 습관 4개 */
  habits: string[];
  /** 이 사람이 대화에서 중요하게 여기는 것 */
  values: string;
  /** 대화 습관으로 본 애착 성향 (재미용 해석, 심리 진단 아님) */
  attachmentStyle?: AttachmentStyle;
  /** 그렇게 본 이유 2~3문장 */
  attachmentReason?: string;
  /** 대화 습관으로 본 MBTI (재미용 해석, 검사 결과 아님) */
  mbti?: Mbti;
  /** 그렇게 본 이유 2~3문장 */
  mbtiReason?: string;
  /** 서운하거나 엇갈릴 때 보이는 대화 패턴 1~2문장 */
  whenUpset?: string;
  /** 사고방식이 드러나는 실제 대화 장면 (최대 3개) */
  examples?: ThinkingExample[];
}

/** 예시 대화 한 줄 (AI가 고른 줄 번호를 브라우저에서 실제 대화로 바꾼 것) */
export interface ExampleLine {
  /** "YYYY-MM-DD HH:mm" */
  t: string;
  /** 말한 사람의 participantId */
  who: string;
  /** 개인정보를 가린 실제 대화 */
  text: string;
}

export interface ThinkingExample {
  /** 이 장면에서 보이는 점 한 문장 */
  point: string;
  /** AI가 고른 줄 번호 (서버 → 브라우저 전달용, 화면에 보여 줄 때는 lines 로 바뀜) */
  lineRefs?: number[];
  lines?: ExampleLine[];
}

export const ATTACHMENT_STYLES = ["안정형", "불안형", "회피형", "불안·회피 혼합형"] as const;
export type AttachmentStyle = (typeof ATTACHMENT_STYLES)[number];

export const MBTI_TYPES = [
  "ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ",
] as const;
export type Mbti = (typeof MBTI_TYPES)[number];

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
