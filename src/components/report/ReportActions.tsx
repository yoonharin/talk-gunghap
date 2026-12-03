"use client";

import SavePdfButton from "@/components/report/SavePdfButton";
import ShareLinkButton from "@/components/report/ShareLinkButton";
import { StartOwnCta } from "@/components/report/SharedNotice";
import type { LocalAnalysisResult } from "@/lib/chat-store";

/** 리포트 아래 버튼: 내 리포트면 공유·PDF, 공유 링크로 들어왔으면 나도 해 보기 */
export default function ReportActions({ owner, pdfName }: { owner?: LocalAnalysisResult; pdfName: string }) {
  if (!owner) return <StartOwnCta />;
  return (
    <div className="flex flex-col gap-3">
      <ShareLinkButton result={owner} title="톡궁합 리포트" />
      <SavePdfButton fileName={pdfName} />
    </div>
  );
}
