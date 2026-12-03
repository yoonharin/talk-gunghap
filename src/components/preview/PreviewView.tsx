"use client";

import Link from "next/link";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { CompatibilityScore, ReportCover } from "@/components/report/ReportParts";
import RedirectHome from "@/components/common/RedirectHome";
import PayButton from "@/components/preview/PayButton";
import { useAnalysisResult } from "@/lib/use-analysis-result";
import { RELATIONSHIP_LABEL } from "@/lib/relationship";
import { GroupChemistryScore, GroupCover, memberGridClass } from "@/components/report/GroupParts";
import { buildGroupReportData, buildPairReportData } from "@/lib/report-data";

/** 990원 리포트에서만 볼 수 있는 섹션 (잠금 표시) */
const LOCKED = [
  { emoji: "📊", title: "대화 습관 비교", desc: "누가 먼저 말을 걸고, 누가 더 웃을까?" },
  { emoji: "🧠", title: "각자의 대화 사고방식", desc: "어떤 생각으로 대화하는지" },
  { emoji: "💞", title: "이런 점이 잘 맞아요", desc: "우리가 잘 통하는 이유" },
  { emoji: "⚡", title: "이럴 때 엇갈리기 쉬워요", desc: "오해가 생기는 순간" },
  { emoji: "🌱", title: "사이가 더 좋아지는 대화법", desc: "바로 써먹는 한마디까지" },
];

/** 단톡방 990원 리포트에서만 볼 수 있는 섹션 */
const GROUP_LOCKED = [
  { emoji: "👯", title: "베스트 케미 조합 TOP 3", desc: "누가 누구랑 제일 잘 주고받을까?" },
  { emoji: "📊", title: "멤버별 대화 습관 비교", desc: "말 꺼내기, 질문, 웃음까지" },
  { emoji: "🧠", title: "멤버별 대화 사고방식", desc: "애착 성향과 MBTI까지" },
  { emoji: "💞", title: "우리 방이 잘 굴러가는 이유", desc: "이 방만의 케미 포인트" },
  { emoji: "🌱", title: "더 즐거운 단톡방 대화법", desc: "멤버별 바로 써먹는 한마디" },
];

export default function PreviewView() {
  const result = useAnalysisResult();

  if (result === undefined) return <p className="mt-10 text-center text-sm text-muted">불러오는 중...</p>;
  if (!result) return <RedirectHome />;

  const label = RELATIONSHIP_LABEL[result.relationshipType];
  const data = buildPairReportData(result);
  const group = data ? null : buildGroupReportData(result);

  return (
    <div className="flex flex-col gap-5 pt-2">
      <div className="text-center">
        <p className="inline-block rounded-full bg-kakao px-3 py-1 text-xs font-bold">
          <span aria-hidden>{label.emoji}</span> {label.title} 미리보기
        </p>
      </div>

      {data ? (
        <>
          <ReportCover data={data} />
          <CompatibilityScore data={data} />

          {/* 990원 유도: 잠긴 섹션 목록 */}
          <section className="rounded-3xl border-2 border-brand bg-card p-5">
            <p className="text-center text-lg font-black">
              왜 {data.pair.score}점일까?
              <br />
              <span className="text-brand">더 자세한 이야기</span>가 남아 있어요
            </p>
            <ul className="mt-4 flex flex-col gap-2">
              {LOCKED.map((l) => (
                <li key={l.title} className="flex items-center gap-3 rounded-2xl bg-background px-4 py-3">
                  <span className="text-xl" aria-hidden>
                    {l.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{l.title}</p>
                    <p className="text-xs text-muted">{l.desc}</p>
                  </div>
                  <span className="text-lg" aria-label="잠김">
                    🔒
                  </span>
                </li>
              ))}
            </ul>
            <PayButton result={result} />
          </section>
        </>
      ) : group ? (
        <>
          <GroupCover data={group} />
          <GroupChemistryScore data={group} />

          {/* 990원 유도: 잠긴 섹션 목록 */}
          <section className="rounded-3xl border-2 border-brand bg-card p-5">
            <p className="text-center text-lg font-black">
              우리 단톡방은 왜 {group.chemistry.total}점일까?
              <br />
              <span className="text-brand">멤버별 이야기</span>가 남아 있어요
            </p>
            <ul className="mt-4 flex flex-col gap-2">
              {GROUP_LOCKED.map((l) => (
                <li key={l.title} className="flex items-center gap-3 rounded-2xl bg-background px-4 py-3">
                  <span className="text-xl" aria-hidden>
                    {l.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{l.title}</p>
                    <p className="text-xs text-muted">{l.desc}</p>
                  </div>
                  <span className="text-lg" aria-label="잠김">
                    🔒
                  </span>
                </li>
              ))}
            </ul>
            <PayButton result={result} />
          </section>
        </>
      ) : (
        // 예전 형식의 단체방 결과: 동물만 보여 준다
        <section className="rounded-3xl border border-line bg-card p-5 shadow-lg shadow-brand/10">
          <h1 className="mb-4 text-center text-xl font-black">우리 단톡방을 동물로 표현하면?</h1>
          <div className={`grid ${memberGridClass(result.characters.length)} gap-2`}>
            {result.characters.map((p) => {
              const role = result.roles?.find((r) => r.participantId === p.participantId)?.role;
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
        </section>
      )}

      <p className="text-center text-[11px] leading-relaxed text-muted">
        {group ? "동물과 케미 지수" : "동물과 궁합 점수"}는 대화 속 표현 습관으로 정한 재미용 결과예요.
        <br />
        실제 성격이나 마음을 판단하지 않아요.
      </p>

      <Link href="/" className="text-center text-sm text-muted underline">
        처음으로
      </Link>
    </div>
  );
}
