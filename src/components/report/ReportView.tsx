"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import InAppBrowserNotice from "@/components/common/InAppBrowserNotice";
import RedirectHome from "@/components/common/RedirectHome";
import ReportActions from "@/components/report/ReportActions";
import { SharedBanner } from "@/components/report/SharedNotice";
import { CompatibilityScore, ReportCover, Section } from "@/components/report/ReportParts";
import { MatchSections, ThinkingStylesSection, TipsSection, TopMessagesSection } from "@/components/report/ReportSections";
import type { ParticipantStats } from "@/core/analysis/statistics";
import { requestDeep } from "@/lib/ai-client";
import { updateAnalysisResult, type LocalAnalysisResult } from "@/lib/chat-store";
import GroupReportContent from "@/components/report/GroupReportContent";
import { buildGroupReportData, buildPairReportData } from "@/lib/report-data";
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
  const group = data ? null : buildGroupReportData(result);
  if (!data && !group) return <Notice>이 결과로는 상세 리포트를 만들 수 없어요. 처음부터 다시 분석해 주세요.</Notice>;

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
          AI가 {group ? "멤버들의" : "두 사람의"} 상세 리포트를 쓰고 있어요.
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

  return data ? (
    <ReportContent data={data} free={result.payment.free} owner={result} />
  ) : (
    <GroupReportContent data={group!} free={result.payment.free} owner={result} />
  );
}

/**
 * 1:1 리포트 본문.
 * owner 가 있으면 내 리포트(공유·PDF 버튼), 없으면 공유 링크로 본 리포트(나도 해 보기).
 */
export function ReportContent({
  data,
  free,
  owner,
}: {
  data: NonNullable<ReturnType<typeof buildPairReportData>>;
  free?: "dev" | "beta";
  owner?: LocalAnalysisResult;
}) {
  const { a, b, sa, sb, report } = data;
  const today = new Date();
  const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  // 파일 이름에 쓸 수 없는 글자는 뺀다
  const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, "").slice(0, 20) || "이름";
  const pdfName = `톡궁합_리포트_${safe(a.name)}_${safe(b.name)}_${ymd}`;

  return (
    <div className="flex flex-col gap-5 pt-2 print:pt-0">
      {owner ? <InAppBrowserNotice /> : <SharedBanner />}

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

      {free && owner && (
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
      <TopMessagesSection people={[a, b]} stats={[sa, sb]} />

      {/* 4. 대화 사고방식 */}
      <ThinkingStylesSection report={report} people={[a, b]} sample={data.deepIsSample} />

      {/* 5. 잘 맞는 점 / 엇갈리는 점 */}
      <MatchSections report={report} sample={data.deepIsSample} />

      {/* 6. 사이가 더 좋아지는 대화법 */}
      <TipsSection report={report} people={[a, b]} sample={data.deepIsSample} />

      <p className="text-center text-[11px] leading-relaxed text-muted">{report.disclaimer}</p>

      {/* PDF 에만 보이는 출처·날짜 */}
      <p className="hidden text-center text-[10px] text-muted print:block">톡궁합 · talkgunghap.com</p>
      </div>

      <ReportActions owner={owner} pdfName={pdfName} />

      {owner && (
        <Link href="/preview" className="text-center text-sm text-muted underline print:hidden">
          미리보기로 돌아가기
        </Link>
      )}
    </div>
  );
}
