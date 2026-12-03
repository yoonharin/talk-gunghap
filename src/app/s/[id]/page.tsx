import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import SharedReportView from "@/components/report/SharedReportView";

export const metadata: Metadata = {
  title: "친구가 공유한 톡궁합 리포트",
  // 공유 링크마다 내용이 다르고 개인적인 결과라 검색에 노출하지 않는다
  robots: { index: false, follow: false },
};

async function Shared({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SharedReportView id={id} />;
}

/** 짧은 공유 링크: talkgunghap.com/s/xxxxxxxx (1일 뒤 만료) */
export default function ShortSharePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>
      <Suspense fallback={<p className="mt-10 text-center text-sm text-muted">불러오는 중...</p>}>
        <Shared params={params} />
      </Suspense>
    </div>
  );
}
