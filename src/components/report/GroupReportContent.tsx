"use client";

/** 단톡방 990원 상세 리포트 본문 */

import InAppBrowserNotice from "@/components/common/InAppBrowserNotice";
import { BestDuosSection, GroupChemistryScore, GroupCover, GroupHabitsSection } from "@/components/report/GroupParts";
import {
  MatchSections,
  ThinkingStylesSection,
  TipsSection,
  TopMessagesSection,
} from "@/components/report/ReportSections";
import ReportActions from "@/components/report/ReportActions";
import { SharedBanner } from "@/components/report/SharedNotice";
import type { LocalAnalysisResult } from "@/lib/chat-store";
import type { GroupReportData } from "@/lib/report-data";

export default function GroupReportContent({
  data,
  free,
  owner,
}: {
  data: GroupReportData;
  free?: "dev" | "beta";
  /** 내 리포트면 결과, 공유 링크로 본 리포트면 없음 */
  owner?: LocalAnalysisResult;
}) {
  const { members, stats, report } = data;
  const today = new Date();
  const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, "").slice(0, 20) || "단톡방";
  const pdfName = `톡궁합_단톡방리포트_${safe(report.nickname)}_${ymd}`;

  return (
    <div className="flex flex-col gap-5 pt-2 print:pt-0">
      {owner ? <InAppBrowserNotice /> : <SharedBanner />}

      {/* PDF로 저장되는 부분: 이 안의 바로 아래 자식(섹션)마다 그림으로 찍어 A4에 배치한다 */}
      <div data-pdf-root className="flex flex-col gap-5">
        <div className="pdf-only hidden border-b-2 border-brand pb-3 print:block">
          <p className="text-xs font-black tracking-wide text-brand">톡궁합 단톡방 상세 리포트</p>
          <p className="mt-1 text-2xl font-black">{members.map((m) => m.name).join(" · ")}</p>
          <p className="mt-1 text-xs text-muted">
            {today.getFullYear()}년 {today.getMonth() + 1}월 {today.getDate()}일 생성
          </p>
        </div>

        {free && owner && (
          <div className="print-hide rounded-2xl border border-line bg-card px-4 py-2 text-center text-[11px] font-bold text-muted print:hidden">
            {free === "beta" ? "🧪 베타 테스트 · 결제 없이 열린 리포트예요" : "개발 모드 · 결제 설정이 없어 결제 없이 연 리포트예요"}
          </div>
        )}

        <GroupCover data={data} />
        <GroupChemistryScore data={data} />
        <BestDuosSection data={data} />
        <GroupHabitsSection data={data} />
        <TopMessagesSection people={members} stats={stats} />
        <ThinkingStylesSection report={report} people={members} sample={data.deepIsSample} />
        <MatchSections report={report} sample={data.deepIsSample} goodTitle="우리 방이 잘 굴러가는 이유" />
        <TipsSection
          report={report}
          people={members}
          sample={data.deepIsSample}
          title="더 즐거운 단톡방 대화법"
          everyone="모두에게"
        />

        <p className="text-center text-[11px] leading-relaxed text-muted">{report.disclaimer}</p>
      </div>

      <ReportActions owner={owner} pdfName={pdfName} />
    </div>
  );
}
