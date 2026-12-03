"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BUSINESS } from "@/lib/business-info";

/** 사업자 정보는 바로 보이지 않고, 버튼을 누르면 팝업으로 보여 준다 */
function BusinessInfoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const rows: [string, string][] = [
    ["상호", BUSINESS.name],
    ["대표자", BUSINESS.representative],
    ["사업자등록번호", BUSINESS.registrationNumber],
    ...(BUSINESS.mailOrderNumber ? ([["통신판매업 신고번호", BUSINESS.mailOrderNumber]] as [string, string][]) : []),
    ["사업장 주소", BUSINESS.address],
    ["전화번호", BUSINESS.phone],
    ["문의 이메일", BUSINESS.email],
  ];

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="business-info-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-card p-0 text-left text-foreground shadow-xl backdrop:bg-black/40"
    >
      <div className="p-5">
        <div className="flex items-center justify-between">
          <h2 id="business-info-title" className="text-base font-black">
            사업자 정보
          </h2>
          <button type="button" onClick={onClose} className="rounded-full px-2 text-xl leading-none text-muted" aria-label="닫기">
            ×
          </button>
        </div>
        <dl className="mt-4 flex flex-col gap-2.5 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-28 shrink-0 text-muted">{k}</dt>
              <dd className="min-w-0 break-all font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-11 w-full rounded-2xl bg-foreground text-sm font-bold text-white"
        >
          확인
        </button>
      </div>
    </dialog>
  );
}

/** 모든 공개 화면 아래에 두는 정책 링크 + 사업자 정보 팝업 */
export default function SiteFooter({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <footer className={`print-hide text-center text-[11px] leading-relaxed text-muted ${className}`}>
      <nav className="flex flex-wrap justify-center gap-x-3 gap-y-1" aria-label="약관 및 정책">
        <Link href="/terms" className="underline">
          이용약관
        </Link>
        <Link href="/privacy" className="font-bold underline">
          개인정보처리방침
        </Link>
        <Link href="/refund" className="underline">
          환불 정책
        </Link>
        <button type="button" onClick={() => setOpen(true)} className="underline">
          사업자 정보
        </button>
      </nav>
      <p className="mt-2">© {BUSINESS.name}</p>
      <BusinessInfoDialog open={open} onClose={() => setOpen(false)} />
    </footer>
  );
}
