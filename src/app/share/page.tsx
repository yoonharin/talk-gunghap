import type { Metadata } from "next";
import Link from "next/link";
import SharedReportView from "@/components/report/SharedReportView";

export const metadata: Metadata = {
  title: "친구가 공유한 톡궁합 리포트",
  // 공유 링크마다 내용이 다르고 개인적인 결과라 검색에 노출하지 않는다
  robots: { index: false, follow: false },
};

export default function SharePage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>
      <SharedReportView />
    </div>
  );
}
