"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import InAppBrowserNotice from "@/components/common/InAppBrowserNotice";
import RedirectHome from "@/components/common/RedirectHome";
import ExampleChats from "@/components/report/ExampleChats";
import SavePdfButton from "@/components/report/SavePdfButton";
import { CompatibilityScore, ReportCover, Section } from "@/components/report/ReportParts";
import type { ParticipantStats } from "@/core/analysis/statistics";
import { requestDeep } from "@/lib/ai-client";
import { updateAnalysisResult } from "@/lib/chat-store";
import { buildPairReportData } from "@/lib/report-data";
import { useAnalysisResult } from "@/lib/use-analysis-result";

const HABIT_ROWS: { label: string; value: (s: ParticipantStats) => number; unit: string }[] = [
  { label: "보낸 메시지", value: (s) => s.messageCount, unit: "개" },
  { label: "먼저 말 걸기", value: (s) => s.conversationStarts, unit: "번" },
  { label: "질문", value: (s) => s.questionCount, unit: "번" },
  { label: "ㅋㅋ·ㅎㅎ 웃음", value: (s) => s.laughCount, unit: "번" },
  { label: "평균 메시지 길이", value: (s) => s.avgTextLength, unit: "자" },
  { label: "연달아 보내기", value: (s) => s.avgBurst, unit: "개" },
];

function Notice({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl border border-line bg-card p-6 text-center">
      <div className="text-sm leading-relaxed text-muted">{children}</div>
      {action ?? (
        <Link href="/" className="mt-4 inline-block font-bold text-brand">
          처음으로
        </Link>
      )}
    </div>
  );
}

export default function ReportView() {
  const result = useAnalysisResult();
  const started = useRef(false);

  // 결제가 확인됐고 아직 상세 리포트가 없으면 AI에 요청한다 (결제 영수증을 서버가 검증)
  useEffect(() => {
    if (!result?.payment || !result.aiContext || result.deep.status !== "none" || started.current) return;
    started.current = true;
    const { aiContext, payment } = result;
    requestDeep(aiContext, payment.receiptToken).then((deep) => {
      started.current = false;
      updateAnalysisResult({ deep });
    });
  }, [result]);

  if (result === undefined) return <p className="mt-10 text-center text-sm text-muted">불러오는 중...</p>;
  if (!result) return <RedirectHome />;

  const data = buildPairReportData(result);
  if (!data) return <Notice>990원 상세 리포트는 지금 1:1 대화만 지원해요.</Notice>;

  if (!result.payment) {
    return (
      <Notice
        action={
          <Link href="/preview" className="mt-4 inline-block font-bold text-brand">
            미리보기로 돌아가 결제하기
          </Link>
        }
      >
        <span className="text-3xl" aria-hidden>
          🔒
        </span>
        <br />
        상세 리포트는 결제 후에 볼 수 있어요.
      </Notice>
    );
  }

  if (result.deep.status === "none") {
    return (
      <div className="mt-10 flex flex-col items-center gap-4 text-center">
        <span className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" aria-hidden />
        <p className="text-lg font-black">결제가 완료됐어요!</p>
        <p className="text-sm text-muted">
          AI가 두 사람의 상세 리포트를 쓰고 있어요.
          <br />
          30초~1분 정도 걸려요. 창을 닫지 말아 주세요.
        </p>
      </div>
    );
  }

  if (result.deep.status === "failed") {
    return (
      <Notice
        action={
          <button
            type="button"
            onClick={() => updateAnalysisResult({ deep: { status: "none" } })}
            className="mt-4 inline-block rounded-2xl bg-brand px-5 py-3 font-bold text-white"
          >
            다시 시도하기
          </button>
        }
      >
        {result.deep.message}
        <br />
        결제는 완료되어 있어요. 다시 시도해도 추가 결제는 없어요.
      </Notice>
    );
  }

  return <ReportContent data={data} free={result.payment.free} />;
}

function ReportContent({
  data,
  free,
}: {
  data: NonNullable<ReturnType<typeof buildPairReportData>>;
  free?: "dev" | "beta";
}) {
  const { a, b, sa, sb, report } = data;
  const personOf = (id: string | null) => (id === a.participantId ? a : id === b.participantId ? b : null);
  const today = new Date();
  const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  // 파일 이름에 쓸 수 없는 글자는 뺀다
  const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, "").slice(0, 20) || "이름";
  const pdfName = `톡궁합_리포트_${safe(a.name)}_${safe(b.name)}_${ymd}`;

  return (
    <div className="flex flex-col gap-5 pt-2 print:pt-0">
      <InAppBrowserNotice />
      <SavePdfButton fileName={pdfName} />

      {/* PDF로 저장되는 부분: 이 안의 바로 아래 자식(섹션)마다 그림으로 찍어 A4에 배치한다 */}
      <div data-pdf-root className="flex flex-col gap-5">
      {/* PDF 에만 보이는 리포트 제목 */}
      <div className="pdf-only hidden border-b-2 border-brand pb-3 print:block">
        <p className="text-xs font-black tracking-wide text-brand">톡궁합 상세 리포트</p>
        <p className="mt-1 text-2xl font-black">
          {a.name} <span className="text-brand">×</span> {b.name}
        </p>
        <p className="mt-1 text-xs text-muted">
          {today.getFullYear()}년 {today.getMonth() + 1}월 {today.getDate()}일 생성
        </p>
      </div>

      {free && (
        <div className="print-hide rounded-2xl border border-line bg-card px-4 py-2 text-center text-[11px] font-bold text-muted print:hidden">
          {free === "beta" ? "🧪 베타 테스트 · 결제 없이 열린 리포트예요" : "개발 모드 · 결제 설정이 없어 결제 없이 연 리포트예요"}
        </div>
      )}

      {/* 1~2. 표지와 궁합 점수 (미리보기와 같은 화면) */}
      <ReportCover data={data} />
      <CompatibilityScore data={data} />

      {/* 3. 대화 습관 비교 — 실제 데이터 */}
      <Section title="대화 습관 비교" emoji="📊">
        <div className="mb-3 flex justify-between text-xs font-bold">
          <span className="truncate">{a.name}</span>
          <span className="truncate">{b.name}</span>
        </div>
        <ul className="flex flex-col gap-3">
          {HABIT_ROWS.map((row) => {
            const va = row.value(sa);
            const vb = row.value(sb);
            const total = va + vb || 1;
            return (
              <li key={row.label}>
                <div className="flex justify-between text-xs">
                  <span className="font-bold">
                    {va}
                    {row.unit}
                  </span>
                  <span className="text-muted">{row.label}</span>
                  <span className="font-bold">
                    {vb}
                    {row.unit}
                  </span>
                </div>
                <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-background">
                  <div className="h-full bg-brand" style={{ width: `${(va / total) * 100}%` }} />
                  <div className="h-full bg-kakao" style={{ width: `${(vb / total) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[11px] text-muted">실제 대화에서 센 숫자예요. 많고 적음이 관계의 우열을 뜻하지는 않아요.</p>
      </Section>

      {/* 3-1. 가장 많이 한 메시지 TOP 5 — 실제 데이터 */}
      {(sa.topMessages?.length || sb.topMessages?.length) ? (
        <Section title="가장 많이 한 메시지 TOP 5" emoji="🏆">
          <div className="grid grid-cols-2 gap-3">
            {[
              { p: a, s: sa, color: "bg-brand" },
              { p: b, s: sb, color: "bg-kakao" },
            ].map(({ p, s, color }) => (
              <div key={p.participantId} className="min-w-0 rounded-2xl bg-background p-3">
                <p className="flex items-center gap-1.5 truncate text-xs font-bold">
                  <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${color}`} aria-hidden />
                  {p.name}
                </p>
                {s.topMessages?.length ? (
                  <ol className="mt-2 flex flex-col gap-1.5">
                    {s.topMessages.map((m, i) => (
                      <li key={m.text} className="flex items-center gap-2 text-sm">
                        <span className="w-4 shrink-0 text-xs font-black text-brand-strong">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-bold">{m.text}</span>
                        <span className="shrink-0 text-[11px] text-muted">{m.count}번</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-xs text-muted">두 번 넘게 반복한 짧은 말이 없어요.</p>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-muted">
            15자 이하의 짧은 메시지만 셌어요. ㅋㅋㅋ·ㅋㅋㅋㅋ처럼 길이만 다른 말은 하나로 묶었어요.
          </p>
        </Section>
      ) : null}

      {/* 4. 대화 사고방식 */}
      <Section title="각자의 대화 사고방식" emoji="🧠" sample={data.deepIsSample} long>
        <div className="flex flex-col gap-4">
          {report.thinkingStyles.map((t) => {
            const p = personOf(t.participantId)!;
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

                {t.examples && (
                  <ExampleChats
                    examples={t.examples}
                    ownerId={t.participantId}
                    names={{ [a.participantId]: a.name, [b.participantId]: b.name }}
                  />
                )}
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

      {/* 5. 잘 맞는 점 / 엇갈리는 점 */}
      <Section title="이런 점이 잘 맞아요" emoji="💞" sample={data.deepIsSample}>
        <ul className="flex flex-col gap-3">
          {report.goodMatch.map((g) => (
            <li key={g.title}>
              <p className="text-sm font-bold">✔ {g.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{g.detail}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="이럴 때 엇갈리기 쉬워요" emoji="⚡" sample={data.deepIsSample}>
        <ul className="flex flex-col gap-3">
          {report.misunderstandings.map((m) => (
            <li key={m.title}>
              <p className="text-sm font-bold">! {m.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{m.detail}</p>
            </li>
          ))}
        </ul>
      </Section>

      {/* 6. 사이가 더 좋아지는 대화법 */}
      <Section title="사이가 더 좋아지는 대화법" emoji="🌱" sample={data.deepIsSample} long>
        <ul className="flex flex-col gap-4">
          {report.tips.map((tip) => {
            const p = personOf(tip.to);
            return (
              <li key={tip.title} className="rounded-2xl bg-background p-4">
                <p className="text-[11px] font-bold text-brand">{p ? `${p.name}님에게` : "두 사람 모두에게"}</p>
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

      <p className="text-center text-[11px] leading-relaxed text-muted">{report.disclaimer}</p>

      {/* PDF 에만 보이는 출처·날짜 */}
      <p className="hidden text-center text-[10px] text-muted print:block">톡궁합 · talkgunghap.com</p>
      </div>

      <SavePdfButton fileName={pdfName} />

      <Link href="/preview" className="text-center text-sm text-muted underline print:hidden">
        미리보기로 돌아가기
      </Link>
    </div>
  );
}
