import Link from "next/link";
import { Suspense } from "react";
import BetaLogin from "@/components/beta/BetaLogin";
import SiteFooter from "@/components/common/SiteFooter";

export default function BetaPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>
      <section className="pt-10 text-center">
        <p className="inline-block rounded-full bg-kakao px-3 py-1 text-xs font-bold">베타 테스트</p>
        <h1 className="mt-4 text-2xl font-black leading-snug">
          베타 테스터
          <br />
          초대 코드
        </h1>
        <p className="mt-3 text-sm text-muted">
          초대 코드를 입력하면 990원 상세 리포트를 결제 없이 볼 수 있어요.
          <br />
          미리보기 화면의 결제 버튼 아래에서도 입력할 수 있어요.
        </p>
      </section>
      <Suspense>
        <BetaLogin />
      </Suspense>
      <SiteFooter className="mt-10" />
    </div>
  );
}
