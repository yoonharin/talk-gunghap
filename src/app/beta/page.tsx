import Link from "next/link";
import { Suspense } from "react";
import BetaLogin from "@/components/beta/BetaLogin";

export default function BetaPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12">
      <header className="flex h-14 items-center">
        <span className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </span>
      </header>
      <section className="pt-10 text-center">
        <p className="inline-block rounded-full bg-kakao px-3 py-1 text-xs font-bold">베타 테스트</p>
        <h1 className="mt-4 text-2xl font-black leading-snug">
          초대받은 분만
          <br />
          들어올 수 있어요
        </h1>
        <p className="mt-3 text-sm text-muted">운영자에게 받은 초대 코드를 입력해 주세요.</p>
      </section>
      <Suspense>
        <BetaLogin />
      </Suspense>
      <Link href="/privacy" className="mt-10 text-center text-xs text-muted underline">
        개인정보처리방침
      </Link>
    </div>
  );
}
