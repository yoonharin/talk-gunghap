"use client";

/** 단톡방 미리보기·리포트 전용 화면 조각 */

import { useState } from "react";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { SampleBadge, ScoreReasonDialog, Section } from "@/components/report/ReportParts";
import { memberColor } from "@/components/report/ReportSections";
import { GROUP_SCORE_ITEMS, type GroupScoreKey } from "@/core/analysis/group-chemistry";
import type { ParticipantStats } from "@/core/analysis/statistics";
import type { GroupReportData } from "@/lib/report-data";

/** 멤버 카드 줄 나누기: 4명은 2·2, 5~6명은 3·3(3·2), 3명 이하는 한 줄 */
export function memberGridClass(count: number): string {
  return count === 4 ? "grid-cols-2" : "grid-cols-3";
}

/** 표지: 멤버 동물·역할 + 단톡방 별명 + 총평 */
export function GroupCover({ data }: { data: GroupReportData }) {
  const { members, roles, report } = data;
  return (
    <section className="print-keep rounded-3xl bg-card p-5 text-center shadow-lg shadow-brand/10">
      <p className="text-xs font-bold text-muted">우리 단톡방 한 장 분석</p>
      <div className={`mt-4 grid ${memberGridClass(members.length)} gap-2`}>
        {members.map((p) => {
          const role = roles?.[p.participantId];
          return (
            <div
              key={p.participantId}
              className="flex min-w-0 flex-col items-center rounded-2xl border border-line bg-background px-1 py-3 text-center"
            >
              <CharacterAvatar character={p.character} size="md" />
              <span className="mt-1 h-4 w-full truncate text-[11px] leading-4 text-muted">{p.name}</span>
              {role && (
                <span className="mt-1 line-clamp-2 min-h-[2rem] w-full text-xs font-black leading-4 text-brand-strong">
                  {role.emoji} {role.name}
                </span>
              )}
              <span className="mt-0.5 h-4 w-full truncate text-[11px] leading-4">{p.character.name}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-5 text-xs text-muted">우리 단톡방 별명</p>
      <p className="text-2xl font-black text-brand">“{report.nickname}”</p>
      <p className="mt-4 text-left text-sm leading-relaxed">{report.overview}</p>
      {data.previewIsSample && (
        <div className="mt-3 flex justify-end">
          <SampleBadge />
        </div>
      )}
    </section>
  );
}

/** 단톡방 케미 지수: 총점 + 세부 항목 (누르면 이유) */
export function GroupChemistryScore({ data }: { data: GroupReportData }) {
  const { chemistry } = data;
  const [openKey, setOpenKey] = useState<GroupScoreKey | null>(null);
  const openItem = GROUP_SCORE_ITEMS.find((i) => i.key === openKey) ?? null;

  return (
    <Section title="단톡방 케미 지수" emoji="🔥">
      <div className="text-center">
        <span className="text-5xl font-black text-brand">{chemistry.total}</span>
        <span className="ml-1 text-sm text-muted">/ 100</span>
        <div className="mt-2">
          <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-sm font-black text-brand-strong">
            {chemistry.grade}
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed">{chemistry.headline}</p>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <span className="text-xs font-bold text-muted">세부 항목</span>
        <span className="print-hide text-[10px] text-muted">👆 점수를 누르면 이유가 보여요</span>
      </div>
      <ul className="mt-2 flex flex-col gap-1">
        {GROUP_SCORE_ITEMS.map((item) => {
          const v = chemistry.scores[item.key];
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => setOpenKey(item.key)}
                className="group -mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-1.5 text-left transition hover:bg-brand-soft/60 focus-visible:bg-brand-soft/60"
                aria-label={`${item.label} ${v}점, 이유 보기`}
              >
                <span className="flex justify-between text-xs">
                  <span className="font-bold">
                    {item.label} <span className="font-normal text-muted">({Math.round(item.weight * 100)}%)</span>
                  </span>
                  <span className="font-black text-brand-strong underline decoration-brand/50 decoration-2 underline-offset-4">
                    {v}
                  </span>
                </span>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-background">
                  <span
                    className="block h-full rounded-full bg-brand transition group-hover:bg-brand-strong"
                    style={{ width: `${v}%` }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[11px] text-muted">실제 대화에서 센 숫자로 계산한 재미용 지표예요.</p>
      <ScoreReasonDialog
        item={openItem}
        score={openKey ? chemistry.scores[openKey] : null}
        reason={openKey ? chemistry.reasons[openKey] : null}
        onClose={() => setOpenKey(null)}
        note="단톡방 케미 지수는 세부 항목 점수를 비중대로 더한 값이에요. 실제 대화 숫자로 계산한 재미용 지표예요."
      />
    </Section>
  );
}

/** 베스트 케미 조합 TOP 3 */
export function BestDuosSection({ data }: { data: GroupReportData }) {
  const { chemistry, members } = data;
  if (!chemistry.bestDuos.length) return null;
  const byId = new Map(members.map((m) => [m.participantId, m]));
  const medals = ["🥇", "🥈", "🥉"];
  return (
    <Section title="베스트 케미 조합 TOP 3" emoji="👯">
      <ol className="flex flex-col gap-3">
        {chemistry.bestDuos.map((d, i) => {
          const [x, y] = d.ids.map((id) => byId.get(id));
          return (
            <li key={d.ids.join("-")} className="flex items-center gap-3 rounded-2xl bg-background p-3">
              <span className="text-2xl" aria-hidden>
                {medals[i]}
              </span>
              <div className="flex shrink-0 -space-x-2">
                {x && <CharacterAvatar character={x.character} size="sm" />}
                {y && <CharacterAvatar character={y.character} size="sm" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-black">
                  {d.names[0]} <span className="text-brand">↔</span> {d.names[1]}
                </p>
                <p className="text-xs text-muted">
                  서로 이어 말하기 {d.exchanges}번 · 전체 주고받기의 {d.share}%
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-[11px] leading-relaxed text-muted">
        한 사람이 말한 뒤 30분 안에 다른 사람이 이어 말한 횟수를 셌어요. 많이 주고받을수록 대화 박자가 잘 맞는 짝이에요.
      </p>
    </Section>
  );
}

const HABIT_ROWS: { label: string; value: (s: ParticipantStats) => number; unit: string }[] = [
  { label: "보낸 메시지", value: (s) => s.messageCount, unit: "개" },
  { label: "먼저 말 꺼내기", value: (s) => s.conversationStarts, unit: "번" },
  { label: "질문", value: (s) => s.questionCount, unit: "번" },
  { label: "ㅋㅋ·ㅎㅎ 웃음", value: (s) => s.laughCount, unit: "번" },
  { label: "평균 메시지 길이", value: (s) => s.avgTextLength, unit: "자" },
];

/** 대화 습관 비교: 항목마다 멤버별 막대 */
export function GroupHabitsSection({ data }: { data: GroupReportData }) {
  const { members, stats } = data;
  return (
    <Section title="대화 습관 비교" emoji="📊">
      <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1">
        {members.map((m, i) => (
          <span key={m.participantId} className="flex items-center gap-1 text-[11px] font-bold">
            <span className={`inline-block h-2 w-2 rounded-full ${memberColor(i)}`} aria-hidden />
            {m.name}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-4">
        {HABIT_ROWS.map((row) => {
          const values = stats.map(row.value);
          const max = Math.max(...values, 1);
          return (
            <div key={row.label}>
              <p className="text-xs font-bold text-muted">{row.label}</p>
              <ul className="mt-1.5 flex flex-col gap-1">
                {members.map((m, i) => (
                  <li key={m.participantId} className="flex items-center gap-2 text-[11px]">
                    <span className="w-14 shrink-0 truncate">{m.name}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-background">
                      <span
                        className={`block h-full rounded-full ${memberColor(i)}`}
                        style={{ width: `${(values[i] / max) * 100}%` }}
                      />
                    </span>
                    <span className="w-10 shrink-0 text-right font-bold">
                      {values[i]}
                      {row.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[11px] text-muted">실제 대화에서 센 숫자예요. 많고 적음이 사람의 우열을 뜻하지는 않아요.</p>
    </Section>
  );
}
