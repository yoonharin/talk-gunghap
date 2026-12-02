/**
 * 카카오톡 대화 파싱 결과에 쓰이는 공통 타입.
 * (기획서 12장 "내부 데이터 구조" 기준)
 */

export type MessageType =
  | "text"
  | "image"
  | "video"
  | "file"
  | "emoticon"
  | "deleted"
  | "system"
  | "unknown";

export interface ChatMessage {
  /** 파일 내 순서 기반 ID (m0, m1, ...) — AI 근거 참조용 */
  id: string;
  /** 로컬(KST) 기준 "YYYY-MM-DDTHH:mm:00". 시각을 알 수 없으면 null */
  timestamp: string | null;
  /** 발화자 원본 이름. 시스템 메시지는 빈 문자열 */
  sender: string;
  content: string;
  messageType: MessageType;
}

export interface ChatParticipant {
  id: string;
  originalName: string;
  displayName: string;
  messageCount: number;
}

/** 내보내기 파일이 만들어진 환경 */
export type ExportFormat = "pc" | "mobile" | "csv" | "unknown";

export interface ParsedChat {
  participants: ChatParticipant[];
  messages: ChatMessage[];
  startDate: string | null;
  endDate: string | null;
  /** 시스템 메시지를 제외한 사용자 메시지 수 */
  totalMessages: number;
  /** 첫 줄에서 추출한 대화방 이름 (없으면 null) */
  roomTitle: string | null;
  format: ExportFormat;
  /** 형식을 해석하지 못해 이전 메시지에 붙이지도 못한 줄 수 */
  unparsedLineCount: number;
  /** 붙여 넣은 대화 속 이름으로 보고 참여자에서 뺀 이름 수 */
  ignoredSenderCount?: number;
}

export type RelationshipType = "couple" | "friend_1on1" | "family_1on1" | "friend_group";
