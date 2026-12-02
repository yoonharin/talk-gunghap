"use client";

import { useState } from "react";

/**
 * 리포트를 PDF로 저장한다.
 * 브라우저 인쇄 창의 "PDF로 저장"을 쓴다 → 한글 글꼴·색이 그대로 나오고, 내용이 서버로 가지 않는다.
 * 인쇄용 모양은 globals.css 의 @media print 에서 정한다.
 */
export default function SavePdfButton({ fileName }: { fileName: string }) {
  const [tip, setTip] = useState<string | null>(null);

  function save() {
    const ua = navigator.userAgent;
    // 카카오톡·인스타그램 등 앱 안 브라우저는 인쇄 기능이 없는 경우가 많다
    if (/KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(ua)) {
      setTip("앱 안 브라우저에서는 PDF 저장이 안 될 수 있어요. 오른쪽 위 메뉴에서 '다른 브라우저로 열기'를 누른 뒤 다시 시도해 주세요.");
      return;
    }
    if (typeof window.print !== "function") {
      setTip("이 브라우저는 PDF 저장을 지원하지 않아요. 크롬이나 사파리에서 열어 주세요.");
      return;
    }

    // 인쇄 창의 기본 파일 이름 = 문서 제목
    const prevTitle = document.title;
    document.title = fileName;
    const restore = () => {
      document.title = prevTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    setTip("인쇄 창에서 '대상' 또는 '프린터'를 'PDF로 저장'으로 바꾼 뒤 저장해 주세요.");
    window.print();
  }

  return (
    <div className="print:hidden">
      <button
        type="button"
        onClick={save}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-card text-base font-bold text-brand-strong transition hover:bg-brand-soft"
      >
        <span aria-hidden>📄</span> PDF로 저장하기
      </button>
      {tip && <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">{tip}</p>}
    </div>
  );
}
