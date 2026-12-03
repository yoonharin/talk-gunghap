"use client";

import { useState } from "react";

/**
 * 리포트를 PDF 파일로 바로 내려받는다 (인쇄 창 없음).
 * 리포트 화면을 브라우저 안에서 그림으로 찍어 A4 PDF로 만든다 → 대화 내용이 서버로 가지 않는다.
 * 만드는 방법은 lib/pdf-export.ts 참고.
 */
export default function SavePdfButton({ fileName }: { fileName: string }) {
  const [busy, setBusy] = useState(false);
  const [tip, setTip] = useState<string | null>(null);

  async function save() {
    const ua = navigator.userAgent;
    // 카카오톡·인스타그램 등 앱 안 브라우저는 파일 내려받기가 막힌 경우가 많다
    if (/KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(ua)) {
      setTip("앱 안 브라우저에서는 PDF 저장이 안 될 수 있어요. 오른쪽 위 메뉴에서 '다른 브라우저로 열기'를 누른 뒤 다시 시도해 주세요.");
      return;
    }
    const root = document.querySelector<HTMLElement>("[data-pdf-root]");
    if (!root) return;

    setBusy(true);
    setTip(null);
    try {
      const { exportReportPdf } = await import("@/lib/pdf-export");
      await exportReportPdf(root, fileName);
      setTip("PDF 파일을 저장했어요. 다운로드 폴더(휴대폰은 '파일' 앱)에서 확인해 주세요.");
    } catch {
      setTip("PDF를 만들지 못했어요. 잠시 후 다시 시도하거나 다른 브라우저(크롬·사파리)에서 열어 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="print-hide print:hidden">
      <button
        type="button"
        onClick={save}
        disabled={busy}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-card text-base font-bold text-brand-strong transition hover:bg-brand-soft disabled:opacity-60"
      >
        {busy ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" aria-hidden />
            PDF 만드는 중...
          </>
        ) : (
          <>
            <span aria-hidden>📄</span> PDF로 저장하기
          </>
        )}
      </button>
      {tip && <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">{tip}</p>}
    </div>
  );
}
