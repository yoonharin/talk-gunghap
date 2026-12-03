import Link from "next/link";
import { BUSINESS } from "@/lib/business-info";

/**
 * 모든 공개 화면 아래에 두는 정책 링크 + 사업자 정보.
 * 전자결제(PG) 심사는 첫 화면 하단에 사업자 정보가 "바로 보이는지"를 확인하므로 팝업이 아니라 그대로 적는다.
 */
export default function SiteFooter({ className = "" }: { className?: string }) {
  const rows: [string, string][] = [
    ["상호", BUSINESS.name],
    ["대표자", BUSINESS.representative],
    ["사업자등록번호", BUSINESS.registrationNumber],
    ["통신판매업 신고", BUSINESS.mailOrderNumber],
    ["주소", BUSINESS.address],
    ["전화", BUSINESS.phone],
    ["이메일", BUSINESS.email],
  ];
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
      </nav>
      <address className="mt-3 not-italic">
        <p className="flex flex-wrap justify-center gap-x-2.5 gap-y-0.5">
          {rows.map(([k, v]) => (
            <span key={k} className="break-all">
              {k} {v}
            </span>
          ))}
        </p>
      </address>
      <p className="mt-2">© {BUSINESS.name}</p>
    </footer>
  );
}
