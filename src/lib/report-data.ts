/**
 * 미리보기와 990원 리포트가 같은 데이터를 쓰도록 모아 주는 곳.
 * AI 결과가 있으면 그것을, 없으면 예시 내용을 쓴다.
 */

import type { CharacterAssignment } from "@/core/analysis/character";
import { computePairCompatibility, type PairCompatibility } from "@/core/analysis/compatibility";
import type { GroupChemistry } from "@/core/analysis/group-chemistry";
import type { RoleItem } from "@/core/analysis/roles";
import type { ParticipantStats } from "@/core/analysis/statistics";
import { computeSubScores, type SubScoreKey, type SubScoreReason } from "@/core/analysis/sub-scores";
import type { LocalAnalysisResult } from "@/lib/chat-store";
import { buildSampleReport } from "@/lib/sample-report";
import type { DeepReport } from "@/types/report";

/** 리포트를 그리는 데 필요한 결과 부분 (공유 링크로 받은 결과도 이것만 있으면 된다) */
export type ReportSource = Pick<
  LocalAnalysisResult,
  "relationshipType" | "statistics" | "characters" | "roles" | "group" | "ai" | "deep"
>;

export interface PairReportData {
  a: CharacterAssignment;
  b: CharacterAssignment;
  sa: ParticipantStats;
  sb: ParticipantStats;
  pair: PairCompatibility;
  report: DeepReport;
  /** 참여자 ID → 역할 유형 (직진 연애러, 칼답 요정, 집안 총무 …) */
  roles: Record<string, RoleItem> | null;
  /** 가족 1:1 이면 true (표지 문구용) */
  isFamily: boolean;
  /** 표지(별명·총평)가 예시 내용이면 true */
  previewIsSample: boolean;
  /** 심층 리포트 내용이 예시 내용이면 true */
  deepIsSample: boolean;
  /** 궁합 세부 항목별 점수 이유 (실제 대화 통계 기반) */
  scoreReasons: Record<SubScoreKey, SubScoreReason>;
}

/** 1:1 결과일 때만 만든다. 단체방이면 null */
export function buildPairReportData(result: ReportSource): PairReportData | null {
  if (result.characters.length !== 2) return null;
  const statOf = (id: string) => result.statistics.participants.find((p) => p.participantId === id)!;
  // 예시 문장이 실제 데이터와 어긋나지 않도록, 질문을 더 많이 한 사람을 "질문하는 쪽"(a)으로 둔다
  const [a, b] = [...result.characters].sort(
    (x, y) => statOf(y.participantId).questionCount - statOf(x.participantId).questionCount,
  );

  const roles = result.roles?.length ? Object.fromEntries(result.roles.map((f) => [f.participantId, f.role])) : null;

  const pair = computePairCompatibility(a.character, b.character, {
    tone: result.relationshipType === "family_1on1" ? "family" : "default",
    names: roles
      ? [roles[a.participantId]?.name ?? a.character.name, roles[b.participantId]?.name ?? b.character.name]
      : undefined,
  });

  const sample = buildSampleReport({ id: a.participantId, name: a.name }, { id: b.participantId, name: b.name }, pair.score);
  const preview = result.ai.status === "done" ? result.ai.preview : null;
  const deep = result.deep?.status === "done" ? result.deep.deep : null;

  const sa = statOf(a.participantId);
  const sb = statOf(b.participantId);
  const sub = computeSubScores(pair.score, sa, sb, [a.name, b.name]);

  const report: DeepReport = {
    ...sample,
    ...(preview ?? {}),
    ...(deep ?? {}),
    compatibility: { total: pair.score, ...sub.scores },
  };

  return {
    a,
    b,
    sa,
    sb,
    pair,
    report,
    roles,
    isFamily: result.relationshipType === "family_1on1",
    previewIsSample: !preview,
    deepIsSample: !deep,
    scoreReasons: sub.reasons,
  };
}

// ── 단톡방 ──

export interface GroupReportData {
  /** 메시지가 많은 순서의 멤버 */
  members: CharacterAssignment[];
  /** members 와 같은 순서의 통계 */
  stats: ParticipantStats[];
  roles: Record<string, RoleItem> | null;
  chemistry: GroupChemistry;
  /** 별명·총평·상세 (compatibility 는 쓰지 않음) */
  report: DeepReport;
  previewIsSample: boolean;
  deepIsSample: boolean;
}

/** AI 결과가 없을 때 보여 줄 예시 내용 */
function buildGroupSample(members: CharacterAssignment[], roles: Record<string, RoleItem> | null): DeepReport {
  const roleName = (m: CharacterAssignment) => roles?.[m.participantId]?.name ?? m.character.name;
  return {
    nickname: "말 많고 정 많은 단톡방",
    overview: `${members[0].name}님이 말을 꺼내면 다른 멤버들이 바로 받아 주는 방이에요. 웃음과 리액션이 자주 오가고, 약속 이야기가 나오면 금방 정리돼요. 각자 맡은 역할이 뚜렷해서 대화가 끊기지 않고 이어지는 편이에요.`,
    compatibility: { total: null, chemistry: null, expression: null, interests: null, humor: null, balance: null },
    thinkingStyles: members.map((m) => ({
      participantId: m.participantId,
      title: `방을 굴리는 ${roleName(m)}`,
      description: `${m.name}님은 단톡방에서 ${roleName(m)} 역할을 맡는 편이에요. 대화의 흐름을 보고 필요한 순간에 말을 보태요. AI 분석이 연결되면 이 부분에 실제 대화를 바탕으로 한 자세한 해석이 들어가요.`,
      habits: ["필요할 때 대화에 합류", "리액션으로 분위기 맞추기", "약속 이야기에 의견 보태기", "짧고 빠른 답장"],
      values: "함께하는 분위기",
    })),
    goodMatch: [
      { title: "말을 꺼내면 받아 주는 사람이 있어요", detail: "누가 말을 꺼내도 금방 반응이 붙어서 대화가 이어져요." },
      { title: "역할이 자연스럽게 나뉘어요", detail: "분위기를 띄우는 사람, 정리하는 사람이 따로 있어 대화가 편해요." },
      { title: "웃음 포인트가 비슷해요", detail: "같은 이야기에 함께 웃는 장면이 자주 보여요." },
    ],
    misunderstandings: [
      { title: "조용한 멤버가 묻힐 수 있어요", detail: "대화가 빠르게 지나가면 말수가 적은 멤버의 말이 놓치기 쉬워요." },
      { title: "약속이 흐지부지될 수 있어요", detail: "여러 의견이 오가다 결정 없이 끝나는 경우가 있어요." },
    ],
    tips: [
      { to: null, title: "결정은 투표로 빠르게", detail: "의견이 갈리면 단톡방 투표를 올려 보세요.", tryThis: "투표 올릴게! 오늘 밤까지 찍어 줘" },
    ],
    disclaimer: "이 리포트는 대화 패턴을 바탕으로 한 재미용 분석이에요. 실제 성격·마음·관계의 미래를 판단하지 않아요.",
  };
}

/** 단톡방 결과일 때만 만든다 */
export function buildGroupReportData(result: ReportSource): GroupReportData | null {
  if (result.relationshipType !== "friend_group" || !result.group || result.characters.length < 3) return null;
  const statOf = (id: string) => result.statistics.participants.find((p) => p.participantId === id)!;
  const members = [...result.characters].sort(
    (x, y) => statOf(y.participantId).messageCount - statOf(x.participantId).messageCount,
  );
  const roles = result.roles?.length ? Object.fromEntries(result.roles.map((f) => [f.participantId, f.role])) : null;
  const preview = result.ai.status === "done" ? result.ai.preview : null;
  const deep = result.deep?.status === "done" ? result.deep.deep : null;
  return {
    members,
    stats: members.map((m) => statOf(m.participantId)),
    roles,
    chemistry: result.group,
    report: { ...buildGroupSample(members, roles), ...(preview ?? {}), ...(deep ?? {}) },
    previewIsSample: !preview,
    deepIsSample: !deep,
  };
}
