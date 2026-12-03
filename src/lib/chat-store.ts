/**
 * 브라우저 안에서만 쓰는 저장소.
 *
 * - 업로드한 원본 대화(UploadedChat)는 메모리에만 두고, 새로고침하면 사라진다. 어디에도 저장하지 않는다.
 * - 분석 결과(LocalAnalysisResult)는 결제창으로 이동했다 돌아와도 이어지도록 이 탭의 sessionStorage에도 둔다.
 *   (탭·창을 닫으면 브라우저가 지운다. 원본 대화는 들어 있지 않고, 가린 발췌만 들어 있다.)
 */

import type { CharacterAssignment } from "@/core/analysis/character";
import type { GroupChemistry } from "@/core/analysis/group-chemistry";
import type { RoleAssignment } from "@/core/analysis/roles";
import type { ChatStatistics } from "@/core/analysis/statistics";
import type { DeepPart, PreviewPart } from "@/core/ai/schema";
import type { MaskStats } from "@/core/privacy/masking";
import type { ParsedChat, RelationshipType } from "@/types/chat";

/**
 * 무료 미리보기 AI 결과 (별명·총평)
 * - done: 실제 AI 결과 / sample: AI 미설정 / failed: 호출 실패 / skipped: 단체방 등 대상 아님
 */
export type AiPreviewState =
  | { status: "done"; preview: PreviewPart; model: string }
  | { status: "sample" }
  | { status: "failed"; message: string }
  | { status: "skipped" };

/** 결제 후 심층 리포트 AI 결과 */
export type DeepState =
  | { status: "none" }
  | { status: "done"; deep: DeepPart; model: string }
  | { status: "sample" }
  | { status: "failed"; message: string };

/** 결제 완료 증표 (서버가 서명한 영수증 토큰) */
export interface PaymentState {
  orderId: string;
  receiptToken: string;
  /** 결제 없이 연 경우: dev = 개발 환경(결제 설정 없음), beta = 베타 테스터 */
  free?: "dev" | "beta";
}

/** AI에 보낸 입력과, 결과의 A/B를 실제 사람으로 되돌리는 정보 */
export interface AiContext {
  /** 가린 대화 발췌 JSON (서버로 보낸 바이트 그대로) */
  inputJson: string;
  /** inputJson 의 SHA-256 (결제 영수증에 묶인다) */
  inputHash: string;
  /** "A", "B", "C"… → 실제 참여자 (1:1은 A·B, 단톡방은 최대 F) */
  people: Record<string, { id: string; name: string }>;
}

export interface UploadedChat {
  fileName: string;
  relationshipType: RelationshipType;
  chat: ParsedChat;
}

/** 참여자 확인 화면에서 고른 분석 조건 */
export interface AnalysisSelection {
  participantIds: string[];
  /** 참여자 ID → 결과에 보일 이름 */
  displayNames: Record<string, string>;
  from: string;
  to: string;
  consentedAt: string;
}

/** 분석 결과 */
export interface LocalAnalysisResult {
  relationshipType: RelationshipType;
  statistics: ChatStatistics;
  maskStats: MaskStats;
  /** AI용으로 가린 메시지 수 */
  preparedMessageCount: number;
  characters: CharacterAssignment[];
  /** 역할 유형 (연인: 직진 연애러, 친구: 칼답 요정, 가족: 집안 총무 …) */
  roles?: RoleAssignment[];
  /** 단톡방 케미 지수·베스트 조합 (단톡방일 때만) */
  group?: GroupChemistry;
  ai: AiPreviewState;
  aiContext?: AiContext;
  payment?: PaymentState;
  deep: DeepState;
}

/** 결제창으로 떠나기 전에 남겨 두는 주문 정보 */
export interface PendingOrder {
  orderId: string;
  orderToken: string;
  amount: number;
}

const RESULT_KEY = "tg:result";
const ORDER_KEY = "tg:order";

function save(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 시크릿 모드·저장 공간 부족 등: 메모리에만 둔다
  }
}

function load<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

let result: LocalAnalysisResult | null = null;
const listeners = new Set<() => void>();

/** 결과가 바뀌면 알림을 받는다 (useAnalysisResult 훅용) */
export function subscribeAnalysisResult(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setAnalysisResult(value: LocalAnalysisResult | null) {
  result = value;
  save(RESULT_KEY, value);
  listeners.forEach((l) => l());
}

export function getAnalysisResult(): LocalAnalysisResult | null {
  if (!result && typeof window !== "undefined") result = load<LocalAnalysisResult>(RESULT_KEY);
  return result;
}

export function updateAnalysisResult(patch: Partial<LocalAnalysisResult>): LocalAnalysisResult | null {
  const current = getAnalysisResult();
  if (!current) return null;
  const next = { ...current, ...patch };
  setAnalysisResult(next);
  return next;
}

export function setPendingOrder(value: PendingOrder | null) {
  save(ORDER_KEY, value);
}

export function getPendingOrder(): PendingOrder | null {
  return typeof window === "undefined" ? null : load<PendingOrder>(ORDER_KEY);
}

let current: UploadedChat | null = null;
let selection: AnalysisSelection | null = null;

/**
 * 업로드·선택이 바뀔 때마다 올라가는 번호.
 * 한 번 열었던 화면은 상태가 남아 있을 수 있어서(cacheComponents), 이 번호를 key로 써서 새 파일이면 화면을 새로 만든다.
 */
let uploadVersion = 0;
let selectionVersion = 0;
const inputListeners = new Set<() => void>();

export function subscribeInputVersion(listener: () => void): () => void {
  inputListeners.add(listener);
  return () => inputListeners.delete(listener);
}

/** 새 파일을 올릴 때마다 바뀐다 (참여자 선택 화면 key) */
export function getUploadVersion(): number {
  return uploadVersion;
}

/** 파일이나 분석 선택이 바뀔 때마다 바뀐다 (분석 화면 key) */
export function getInputVersion(): number {
  return uploadVersion * 100000 + selectionVersion;
}

function notifyInput() {
  inputListeners.forEach((l) => l());
}

export function setAnalysisSelection(value: AnalysisSelection | null) {
  selection = value;
  selectionVersion += 1;
  notifyInput();
}

export function getAnalysisSelection(): AnalysisSelection | null {
  return selection;
}

export function setUploadedChat(value: UploadedChat | null) {
  current = value;
  uploadVersion += 1;
  notifyInput();
}

export function getUploadedChat(): UploadedChat | null {
  return current;
}
