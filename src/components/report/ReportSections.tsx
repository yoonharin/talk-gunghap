"use client";

/**
 * 1:1 리포트와 단톡방 리포트가 함께 쓰는 상세 섹션들
 * (대화 사고방식 · 잘 맞는 점 · 엇갈리는 점 · 대화법 · 자주 한 메시지).
 */

import CharacterAvatar from "@/components/character/CharacterAvatar";
import ExampleChats from "@/components/report/ExampleChats";
import { Section } from "@/components/report/ReportParts";
import type { CharacterAssignment } from "@/core/analysis/character";
import type { ParticipantStats } from "@/core/analysis/statistics";
import type { DeepReport } from "@/types/report";

type Person = Pick<CharacterAssignment, "participantId" | "name" | "character">;

/** 각자의 대화 사고방식 (애착 성향 · MBTI · 예시 대화 포함) */
export function ThinkingStylesSection({
  report,
  people,
  sample,
}: {
  report: DeepReport;
  people: Person[];
  sample?: boolean;
}) {
  const byId = new Map(people.map((p) => [p.participantId, p]));
  const names = Object.fromEntries(people.map((p) => [p.participantId, p.name]));
  return (
    <Section title="각자의 대화 사고방식" emoji="🧠" sample={sample} long>
      <div className="flex flex-col gap-4">
        {report.thinkingStyles.map((t) => {
          const p = byId.get(t.participantId);
          if (!p) return null;
          return (
            <article key={t.participantId} className="rounded-2xl bg-background p-4">
              <div className="flex items-center gap-3">
                <CharacterAvatar character={p.character} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs text-muted">{p.name}</p>
                  <p className="font-black leading-tight">{t.title}</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed">{t.description}</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {t.habits.map((h) => (
                  <li key={h} className="rounded-full bg-card px-2.5 py-1 text-[11px]">
                    {h}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">
                대화에서 중요하게 여기는 것 · <b className="text-foreground">{t.values}</b>
              </p>

              {t.attachmentStyle && (
                <div className="mt-4 rounded-xl border border-line bg-card p-3">
                  <p className="flex items-center gap-2 text-xs text-muted">
                    대화로 본 애착 성향
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-sm font-black text-brand-strong">
                      {t.attachmentStyle}
                    </span>
                  </p>
                  {t.attachmentReason && <p className="mt-2 text-sm leading-relaxed">{t.attachmentReason}</p>}
                </div>
              )}

              {t.mbti && (
                <div className="mt-3 rounded-xl border border-line bg-card p-3">
                  <p className="flex items-center gap-2 text-xs text-muted">
                    대화로 본 MBTI
                    <span className="rounded-full bg-kakao px-2.5 py-0.5 text-sm font-black tracking-wider text-foreground">
                      {t.mbti}
                    </span>
                  </p>
                  {t.mbtiReason && <p className="mt-2 text-sm leading-relaxed">{t.mbtiReason}</p>}
                </div>
              )}

              {t.whenUpset && (
                <p className="mt-3 text-sm leading-relaxed">
                  <b className="text-brand-strong">서운할 때는</b> {t.whenUpset}
                </p>
              )}

              {t.examples && <ExampleChats examples={t.examples} ownerId={t.participantId} names={names} />}
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-muted">
        애착 성향과 MBTI는 대화 습관(먼저 연락하는 빈도, 답장 길이, 감정 표현 방식 등)으로 본 재미용 해석이에요. 심리 검사나
        진단이 아니에요. 예시 대화는 실제 대화(전화번호 등은 가린 상태)라서, 캡처나 PDF를 다른 사람과 나눌 때는 주의해
        주세요.
      </p>
    </Section>
  );
}

/** 잘 맞는 점 + 엇갈리기 쉬운 점 (섹션 2개) */
export function MatchSections({
  report,
  sample,
  goodTitle = "이런 점이 잘 맞아요",
}: {
  report: DeepReport;
  sample?: boolean;
  goodTitle?: string;
}) {
  return (
    <>
      <Section title={goodTitle} emoji="💞" sample={sample}>
        <ul className="flex flex-col gap-3">
          {report.goodMatch.map((g) => (
            <li key={g.title}>
              <p className="text-sm font-bold">✔ {g.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{g.detail}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="이럴 때 엇갈리기 쉬워요" emoji="⚡" sample={sample}>
        <ul className="flex flex-col gap-3">
          {report.misunderstandings.map((m) => (
            <li key={m.title}>
              <p className="text-sm font-bold">! {m.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{m.detail}</p>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

/** 대화법 조언 */
export function TipsSection({
  report,
  people,
  sample,
  title = "사이가 더 좋아지는 대화법",
  everyone = "두 사람 모두에게",
}: {
  report: DeepReport;
  people: Person[];
  sample?: boolean;
  title?: string;
  everyone?: string;
}) {
  const byId = new Map(people.map((p) => [p.participantId, p]));
  return (
    <Section title={title} emoji="🌱" sample={sample} long>
      <ul className="flex flex-col gap-4">
        {report.tips.map((tip) => {
          const p = tip.to ? byId.get(tip.to) : null;
          return (
            <li key={tip.title} className="rounded-2xl bg-background p-4">
              <p className="text-[11px] font-bold text-brand">{p ? `${p.name}님에게` : everyone}</p>
              <p className="mt-0.5 font-black">{tip.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{tip.detail}</p>
              {tip.tryThis && (
                <div className="mt-3 flex items-end gap-2">
                  <span className="shrink-0 text-[11px] text-muted">이렇게 말해 보기</span>
                  <p className="rounded-2xl rounded-bl-sm bg-kakao px-3 py-2 text-sm">{tip.tryThis}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

const DOT_COLORS = ["bg-brand", "bg-kakao", "bg-sky-400", "bg-emerald-400", "bg-violet-400", "bg-orange-400"];
export const memberColor = (i: number) => DOT_COLORS[i % DOT_COLORS.length];

/** 사람별 가장 많이 한 짧은 메시지 TOP 5 (2열 카드) */
export function TopMessagesSection({ people, stats }: { people: Person[]; stats: ParticipantStats[] }) {
  if (!stats.some((s) => s.topMessages?.length)) return null;
  return (
    <Section title="가장 많이 한 메시지 TOP 5" emoji="🏆">
      <div className="grid grid-cols-2 gap-3">
        {people.map((p, i) => {
          const s = stats[i];
          return (
            <div key={p.participantId} className="min-w-0 rounded-2xl bg-background p-3">
              <p className="flex items-center gap-1.5 truncate text-xs font-bold">
                <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${memberColor(i)}`} aria-hidden />
                {p.name}
              </p>
              {s?.topMessages?.length ? (
                <ol className="mt-2 flex flex-col gap-1.5">
                  {s.topMessages.map((m, j) => (
                    <li key={m.text} className="flex items-center gap-2 text-sm">
                      <span className="w-4 shrink-0 text-xs font-black text-brand-strong">{j + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-bold">{m.text}</span>
                      <span className="shrink-0 text-[11px] text-muted">{m.count}번</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 text-xs text-muted">두 번 넘게 반복한 짧은 말이 없어요.</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[11px] text-muted">
        15자 이하의 짧은 메시지만 셌어요. ㅋㅋㅋ·ㅋㅋㅋㅋ처럼 길이만 다른 말은 하나로 묶었어요.
      </p>
    </Section>
  );
}
