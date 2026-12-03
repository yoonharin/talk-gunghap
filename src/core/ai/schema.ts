/**
 * AI 요청/응답 스키마. 서버에서 반드시 검증한다 (기획서 14장).
 * 응답 스키마는 구조화 출력(JSON Schema)으로도 쓰이므로 단순한 타입만 사용하고,
 * 길이·개수 제한은 normalizeAiReport()에서 따로 확인한다.
 */

import { z } from "zod";
import { ATTACHMENT_STYLES, MBTI_TYPES, type DeepReport, type ThinkingStyle } from "@/types/report";

// ── 요청 (브라우저 → 서버) ──
/** 사람 표기. 1:1은 A·B, 단톡방은 최대 6명(A~F) */
export const SPEAKER_LABELS = ["A", "B", "C", "D", "E", "F"] as const;
export type SpeakerLabel = (typeof SPEAKER_LABELS)[number];
const speaker = z.enum(SPEAKER_LABELS);

const statsSchema = z.object({
  messageCount: z.number().int().min(0),
  questionCount: z.number().int().min(0),
  laughCount: z.number().int().min(0),
  cryCount: z.number().int().min(0),
  exclaimCount: z.number().int().min(0),
  heartCount: z.number().int().min(0),
  shortReplyCount: z.number().int().min(0),
  avgTextLength: z.number().min(0),
  conversationStarts: z.number().int().min(0),
  lateNightCount: z.number().int().min(0),
  morningCount: z.number().int().min(0),
  avgBurst: z.number().min(0),
  mediaCount: z.number().int().min(0),
  emoticonCount: z.number().int().min(0),
});

export const AiAnalysisRequestSchema = z.object({
  relationshipType: z.enum(["couple", "friend_1on1", "family_1on1", "friend_group"]),
  period: z.object({
    from: z.string().max(10).nullable(),
    to: z.string().max(10).nullable(),
    activeDays: z.number().int().min(0),
  }),
  people: z
    .array(z.object({ label: speaker, character: z.string().max(40), stats: statsSchema }))
    .min(2)
    .max(SPEAKER_LABELS.length),
  excerpt: z
    .array(z.object({ who: speaker, t: z.string().max(16), text: z.string().max(220) }))
    .min(10)
    .max(2000),
  coverage: z.number().min(0).max(1),
});

export type AiAnalysisRequest = z.infer<typeof AiAnalysisRequestSchema>;

// ── 응답 (AI → 서버) ──
// 무료 미리보기: 별명과 총평만
export const AiPreviewSchema = z.object({
  nickname: z.string().describe("두 사람 사이(단체방이면 이 단톡방)의 재미있는 별명. 15자 안팎"),
  overview: z.string().describe("관계 총평 3~4문장. 사람은 {A}님, {B}님 같은 표기로 지칭"),
  insufficientData: z.boolean().describe("근거가 부족해 분석 신뢰도가 낮으면 true"),
});

/** 한 사람의 대화 사고방식 (1:1·단톡방 공통) */
const ThinkingStyleItem = z.object({
  who: speaker,
  title: z.string().describe("대화 사고방식 유형 이름. 예: 결론부터 말하는 해결형"),
  description: z
    .string()
    .describe(
      "4~6문장의 자세한 설명: 대화를 시작·이어가는 방식, 관심과 감정을 표현하는 방식, 상대 말에 반응하는 방식, 대화에서 보이는 생각의 흐름",
    ),
  habits: z.array(z.string()).describe("대화에서 관찰된 습관 정확히 4개, 각 25자 안팎"),
  values: z.string().describe("이 사람이 대화에서 중요하게 여기는 것, 한 구절"),
  attachmentStyle: z
    .enum(ATTACHMENT_STYLES)
    .describe("대화 습관으로 본 애착 성향 (재미용 해석): 안정형 / 불안형 / 회피형 / 불안·회피 혼합형"),
  attachmentReason: z.string().describe("그 애착 성향으로 본 이유 2~3문장. 대화에서 보인 행동 근거로 설명"),
  mbti: z
    .enum(MBTI_TYPES)
    .describe("대화 습관으로 본 MBTI (재미용 해석). E/I·S/N·T/F·J/P 네 축을 대화 행동으로 판단"),
  mbtiReason: z
    .string()
    .describe("그 MBTI로 본 이유 2~3문장. 네 축 중 눈에 띄는 축을 대화에서 보인 행동 근거로 설명"),
  whenUpset: z.string().describe("서운하거나 대화가 엇갈릴 때 보이는 대화 패턴 1~2문장"),
  examples: z
    .array(
      z.object({
        lines: z.array(z.number().int()).describe("<chat>의 줄 번호(#N의 N). 이 사람이 다른 사람과 주고받은 연속된 2~5줄"),
        point: z.string().describe("이 장면에서 보이는 사고방식 한 문장. 사람은 {A}님 같은 표기로 지칭"),
      }),
    )
    .describe("이 사람의 사고방식이 잘 드러나는 실제 대화 장면 3개, 서로 다른 날짜에서"),
});

// 결제 후 심층 리포트 (1:1)
export const AiDeepSchema = z.object({
  thinkingStyles: z.array(ThinkingStyleItem).describe("A와 B 각각 1개씩, 총 2개"),
  goodMatch: z
    .array(z.object({ title: z.string(), detail: z.string() }))
    .describe("잘 맞는 점 3개"),
  misunderstandings: z
    .array(z.object({ title: z.string(), detail: z.string() }))
    .describe("엇갈리기 쉬운 점 2개"),
  tips: z
    .array(
      z.object({
        to: z.enum(["A", "B", "both"]),
        title: z.string(),
        detail: z.string(),
        tryThis: z.string().describe("이렇게 말해 보기 예시 한 문장. 없으면 빈 문자열"),
      }),
    )
    .describe("대화법 조언 3~4개: A에게 1개 이상, B에게 1개 이상, both 1개"),
  insufficientData: z.boolean().describe("근거가 부족해 분석 신뢰도가 낮으면 true"),
});

// 결제 후 심층 리포트 (단톡방). 6명을 한 번에 쓰면 서버 제한(60초)을 넘기므로 나눠서 동시에 요청한다
/** 단톡방 ① 멤버 몇 명의 사고방식 */
export const AiGroupPeopleSchema = z.object({
  thinkingStyles: z.array(ThinkingStyleItem).describe("요청한 멤버 각각 1개씩"),
  insufficientData: z.boolean().describe("근거가 부족해 분석 신뢰도가 낮으면 true"),
});

/** 단톡방 ② 방 전체의 잘 맞는 점·엇갈리는 점·대화법 */
export const AiGroupDynamicsSchema = z.object({
  goodMatch: z
    .array(z.object({ title: z.string(), detail: z.string() }))
    .describe("이 단톡방이 잘 굴러가는 이유 3개"),
  misunderstandings: z
    .array(z.object({ title: z.string(), detail: z.string() }))
    .describe("단톡방에서 엇갈리기 쉬운 점 2개"),
  tips: z
    .array(
      z.object({
        to: z.enum([...SPEAKER_LABELS, "all"]).describe("조언을 받는 멤버 표기, 모두에게면 all"),
        title: z.string(),
        detail: z.string(),
        tryThis: z.string().describe("단톡방에 바로 보낼 수 있는 한 문장. 없으면 빈 문자열"),
      }),
    )
    .describe("더 즐거운 단톡방을 위한 대화법 3~4개: 서로 다른 멤버에게 2~3개, all 1개"),
  insufficientData: z.boolean().describe("근거가 부족해 분석 신뢰도가 낮으면 true"),
});

/** 두 응답을 합친 전체 리포트 (테스트·호환용) */
export const AiReportSchema = AiPreviewSchema.extend(AiDeepSchema.shape);

export type AiPreview = z.infer<typeof AiPreviewSchema>;
export type AiDeep = z.infer<typeof AiDeepSchema>;
export type AiReport = z.infer<typeof AiReportSchema>;
export type AiGroupPeople = z.infer<typeof AiGroupPeopleSchema>;
export type AiGroupDynamics = z.infer<typeof AiGroupDynamicsSchema>;
type AiThinkingStyle = z.infer<typeof ThinkingStyleItem>;

export type PreviewPart = Pick<DeepReport, "nickname" | "overview">;
export type DeepPart = Omit<DeepReport, "nickname" | "overview" | "compatibility">;

export class AiReportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiReportValidationError";
  }
}

const clip = (s: string, n: number) => {
  const chars = [...s.trim()];
  return chars.length <= n ? chars.join("") : `${chars.slice(0, n - 1).join("")}…`;
};

/**
 * AI 응답을 검사·정리한다.
 * 사람 표기는 {A}/{B}, participantId는 "A"/"B"로 남겨 두고 화면에서 실제 이름으로 바꾼다.
 */
export function normalizePreview(r: AiPreview): PreviewPart {
  if (!r.nickname.trim() || !r.overview.trim()) throw new AiReportValidationError("nickname / overview가 비어 있습니다");
  return { nickname: clip(r.nickname, 25), overview: clip(r.overview, 400) };
}

/** AI가 고른 줄 번호를 검사한다: 정수, 범위 안, 중복 제거, 순서 정렬, 최대 5줄 */
function cleanLineRefs(refs: number[], lineCount: number): number[] {
  const ok = [...new Set(refs.filter((n) => Number.isInteger(n) && n >= 0 && n < lineCount))].sort((a, b) => a - b);
  return ok.slice(0, 5);
}

function normalizeThinkingStyle(s: AiThinkingStyle, lineCount: number): ThinkingStyle {
  return {
    participantId: s.who,
    title: clip(s.title, 30),
    description: clip(s.description, 700),
    habits: s.habits.slice(0, 4).map((h) => clip(h, 45)),
    values: clip(s.values, 60),
    attachmentStyle: s.attachmentStyle,
    attachmentReason: clip(s.attachmentReason, 300),
    mbti: s.mbti,
    mbtiReason: clip(s.mbtiReason, 300),
    whenUpset: clip(s.whenUpset, 200),
    // 없는 줄 번호(지어낸 대화)는 버린다
    examples: (s.examples ?? [])
      .map((e) => ({ point: clip(e.point, 150), lineRefs: cleanLineRefs(e.lines, lineCount) }))
      .filter((e) => e.lineRefs.length > 0)
      .slice(0, 3),
  };
}

const cleanPoints = (list: { title: string; detail: string }[], n: number) =>
  list.slice(0, n).map((g) => ({ title: clip(g.title, 40), detail: clip(g.detail, 250) }));

/** 요청한 사람(labels) 모두의 사고방식이 있는지 확인하고 그 순서대로 정리한다 */
export function normalizeThinkingStyles(
  list: AiThinkingStyle[],
  labels: readonly string[],
  lineCount = Number.MAX_SAFE_INTEGER,
): ThinkingStyle[] {
  const styles = labels.map((who) => list.find((t) => t.who === who));
  if (styles.some((s) => !s)) {
    throw new AiReportValidationError(`thinkingStyles에 ${labels.join("·")}가 모두 있어야 합니다`);
  }
  return styles.map((s) => normalizeThinkingStyle(s!, lineCount));
}

export function normalizeDeep(r: AiDeep, disclaimer: string, lineCount = Number.MAX_SAFE_INTEGER): DeepPart {
  const thinkingStyles = normalizeThinkingStyles(r.thinkingStyles, ["A", "B"], lineCount);
  if (r.goodMatch.length === 0 || r.misunderstandings.length === 0 || r.tips.length === 0) {
    throw new AiReportValidationError("goodMatch / misunderstandings / tips가 비어 있습니다");
  }
  return {
    thinkingStyles,
    goodMatch: cleanPoints(r.goodMatch, 3),
    misunderstandings: cleanPoints(r.misunderstandings, 2),
    tips: r.tips.slice(0, 4).map((t) => ({
      to: t.to === "both" ? null : t.to,
      title: clip(t.title, 40),
      detail: clip(t.detail, 250),
      tryThis: t.tryThis.trim() ? clip(t.tryThis, 80) : undefined,
    })),
    disclaimer,
  };
}

/** 단톡방 ② 결과 정리 */
export function normalizeGroupDynamics(
  r: AiGroupDynamics,
  labels: readonly string[],
): Pick<DeepPart, "goodMatch" | "misunderstandings" | "tips"> {
  if (r.goodMatch.length === 0 || r.misunderstandings.length === 0 || r.tips.length === 0) {
    throw new AiReportValidationError("goodMatch / misunderstandings / tips가 비어 있습니다");
  }
  return {
    goodMatch: cleanPoints(r.goodMatch, 3),
    misunderstandings: cleanPoints(r.misunderstandings, 2),
    tips: r.tips.slice(0, 4).map((t) => ({
      // 없는 멤버에게 쓴 조언은 "모두에게"로 돌린다
      to: t.to !== "all" && labels.includes(t.to) ? t.to : null,
      title: clip(t.title, 40),
      detail: clip(t.detail, 250),
      tryThis: t.tryThis.trim() ? clip(t.tryThis, 80) : undefined,
    })),
  };
}

/** 전체 리포트 정리 (테스트·호환용) */
export function normalizeAiReport(r: AiReport, disclaimer: string, lineCount?: number): Omit<DeepReport, "compatibility"> {
  return { ...normalizePreview(r), ...normalizeDeep(r, disclaimer, lineCount) };
}

/** {A}/{B}… 표기와 "A"/"B"… id를 실제 이름·id로 바꾼다 (브라우저에서 실행) */
export function personalizeReport<T>(value: T, names: Record<string, string>, ids: Record<string, string>): T {
  const labels = Object.keys(names);
  const swapText = (s: string) => {
    let out = s;
    for (const l of labels) {
      out = out
        .replaceAll(`{${l}}`, names[l])
        // AI가 중괄호 없이 "A님"으로 쓰는 경우도 바꾼다 (영문·숫자에 붙은 A/B는 제외)
        .replace(new RegExp(`(?<![A-Za-z0-9])${l}님`, "g"), `${names[l]}님`);
    }
    return out;
  };
  const walk = (v: unknown, key?: string): unknown => {
    if (typeof v === "string") {
      if ((key === "participantId" || key === "to") && Object.hasOwn(ids, v)) return ids[v];
      return swapText(v);
    }
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (v && typeof v === "object") {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    }
    return v;
  };
  return walk(value) as T;
}
