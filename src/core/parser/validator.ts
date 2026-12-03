/**
 * 업로드 파일 / 파싱 결과 / 참여자 선택 유효성 검사.
 */

import type { ParsedChat, RelationshipType } from "@/types/chat";

export type UploadTier = "free" | "paid";

/** 무료 20MB, 유료 50MB */
export const MAX_FILE_BYTES: Record<UploadTier, number> = {
  free: 20 * 1024 * 1024,
  paid: 50 * 1024 * 1024,
};
export const MIN_USER_MESSAGES = 30;
export const MIN_MESSAGES_PER_PARTICIPANT = 5;
export const GROUP_MIN_PARTICIPANTS = 3;
export const GROUP_MAX_PARTICIPANTS = 6;

export type ValidationCode =
  | "FILE_EMPTY"
  | "FILE_TOO_LARGE"
  | "FILE_NEEDS_PAID"
  | "FILE_NOT_TXT"
  | "NOT_KAKAO_FORMAT"
  | "TOO_FEW_MESSAGES"
  | "TOO_FEW_PARTICIPANTS"
  | "INVALID_SELECTION"
  | "LOW_PARTICIPANT_DATA";

export interface ValidationIssue {
  code: ValidationCode;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

function result(errors: ValidationIssue[], warnings: ValidationIssue[] = []): ValidationResult {
  return { ok: errors.length === 0, errors, warnings };
}

const ALLOWED_MIME = new Set([
  "text/plain",
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel", // 일부 Windows 에서 csv 를 이렇게 표시
  "application/zip",
  "application/x-zip-compressed",
  "application/octet-stream", // 일부 휴대폰 파일 앱
]);

export function validateUploadFile(
  file: { name: string; size: number; type?: string },
  tier: UploadTier = "free",
): ValidationResult {
  const errors: ValidationIssue[] = [];
  if (file.size === 0) {
    errors.push({ code: "FILE_EMPTY", message: "빈 파일이에요. 대화 내보내기 파일을 다시 확인해 주세요." });
  }
  if (file.size > MAX_FILE_BYTES.paid) {
    errors.push({ code: "FILE_TOO_LARGE", message: "파일이 너무 커요. 50MB 이하 파일만 올릴 수 있어요." });
  } else if (tier === "free" && file.size > MAX_FILE_BYTES.free) {
    errors.push({
      code: "FILE_NEEDS_PAID",
      message: "무료 분석은 20MB까지예요. 20MB~50MB 파일은 유료 분석에서 올릴 수 있어요.",
    });
  }
  // TXT·CSV·ZIP 허용 (iOS 내보내기는 압축 파일로 나오기도 하고, Mac 은 CSV 로 나온다)
  const okName = /\.(txt|csv|zip)$/i.test(file.name);
  const okMime = !file.type || ALLOWED_MIME.has(file.type);
  if (!okName || !okMime) {
    errors.push({
      code: "FILE_NOT_TXT",
      message: "카카오톡 '대화 내보내기'로 저장한 TXT·ZIP·CSV 파일을 올려 주세요.",
    });
  }
  return result(errors);
}

export function validateParsedChat(chat: ParsedChat): ValidationResult {
  const errors: ValidationIssue[] = [];
  if (chat.format === "unknown") {
    errors.push({
      code: "NOT_KAKAO_FORMAT",
      message: "카카오톡 대화 형식을 찾지 못했어요. 내보내기한 TXT 원본 파일인지 확인해 주세요.",
    });
    return result(errors);
  }
  if (chat.participants.length < 2) {
    errors.push({ code: "TOO_FEW_PARTICIPANTS", message: "대화한 사람이 2명 이상이어야 분석할 수 있어요." });
  }
  if (chat.totalMessages < MIN_USER_MESSAGES) {
    errors.push({
      code: "TOO_FEW_MESSAGES",
      message: `대화가 너무 적어요. 최소 ${MIN_USER_MESSAGES}개 이상의 메시지가 필요해요.`,
    });
  }
  return result(errors);
}

/**
 * 관계 유형에 맞게 분석 대상을 골랐는지 검사한다.
 * - 1:1(연인/친구): 정확히 2명
 * - 단체방: 3~6명 (AI 상세 분석 비용·시간 때문에 최대 6명)
 */
export function validateSelection(
  chat: ParsedChat,
  relationshipType: RelationshipType,
  selectedIds: string[],
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const unique = [...new Set(selectedIds)];
  const known = new Map(chat.participants.map((p) => [p.id, p]));

  if (unique.some((id) => !known.has(id))) {
    errors.push({ code: "INVALID_SELECTION", message: "존재하지 않는 참여자가 선택되었어요." });
    return result(errors);
  }

  if (relationshipType === "friend_group") {
    if (unique.length < GROUP_MIN_PARTICIPANTS || unique.length > GROUP_MAX_PARTICIPANTS) {
      errors.push({
        code: "INVALID_SELECTION",
        message: `단체방 분석은 ${GROUP_MIN_PARTICIPANTS}명~${GROUP_MAX_PARTICIPANTS}명까지 선택할 수 있어요.`,
      });
    }
  } else if (unique.length !== 2) {
    errors.push({ code: "INVALID_SELECTION", message: "1:1 분석은 두 사람을 선택해 주세요." });
  }

  for (const id of unique) {
    const p = known.get(id)!;
    if (p.messageCount < MIN_MESSAGES_PER_PARTICIPANT) {
      warnings.push({
        code: "LOW_PARTICIPANT_DATA",
        message: `${p.displayName}님의 메시지가 적어 분석 신뢰도가 낮을 수 있어요.`,
      });
    }
  }
  return result(errors, warnings);
}

/** 1:1 관계는 메시지가 많은 두 명을 기본 선택한다. 단체방은 메시지가 많은 순서로 최대 6명. */
export function defaultSelection(chat: ParsedChat, relationshipType: RelationshipType): string[] {
  const limit = relationshipType === "friend_group" ? GROUP_MAX_PARTICIPANTS : 2;
  return chat.participants.slice(0, limit).map((p) => p.id);
}
