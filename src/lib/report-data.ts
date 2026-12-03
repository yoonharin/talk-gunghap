/**
 * 미리보기와 990원 리포트가 같은 데이터를 쓰도록 모아 주는 곳.
 * AI 결과가 있으면 그것을, 없으면 예시 내용을 쓴다.
 */

import type { CharacterAssignment } from "@/core/analysis/character";
import { computePairCompatibility, type PairCompatibility } from "@/core/analysis/compatibility";
import type { RoleItem } from "@/core/analysis/roles";
import type { ParticipantStats } from "@/core/analysis/statistics";
import { computeSubScores, type SubScoreKey, type SubScoreReason } from "@/core/analysis/sub-scores";
import type { LocalAnalysisResult } from "@/lib/chat-store";
import { buildSampleReport } from "@/lib/sample-report";
import type { DeepReport } from "@/types/report";

export interface PairReportData {
  a: CharacterAssignment;
  b: CharacterAssignment;
  sa: ParticipantStats;
  sb: ParticipantStats;
  pair: PairCompatibility;
  report: DeepReport;
  /** 참여자 ID → 역할 유형 (직진 연애러, 칼답 요정, K-장녀 …) */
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
export function buildPairReportData(result: LocalAnalysisResult): PairReportData | null {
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
