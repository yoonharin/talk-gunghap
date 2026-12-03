"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getPendingOrder, setPendingOrder, updateAnalysisResult } from "@/lib/chat-store";
import { confirmPaymentOnServer } from "@/lib/payment-client";
import { useAnalysisResult } from "@/lib/use-analysis-result";

/**
 * 결제창이 끝난 뒤 오는 페이지: /payment/success?paymentId=... (실패·취소면 &code=...&message=...)
 * 여기서 서버가 포트원에 결제를 조회·검증해야 결제가 최종 완료된다.
 */
export default function PaymentSuccess() {
  const router = useRouter();
  const params = useSearchParams();
  const result = useAnalysisResult();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (result === undefined || started.current) return;
    started.current = true;

    const orderId = params.get("paymentId") ?? "";
    const failCode = params.get("code");
    const pending = getPendingOrder();

    // 모바일에서 결제를 취소·실패하면 같은 주소에 code 가 붙어서 온다 → 실패 화면으로
    if (failCode) {
      const q = new URLSearchParams({ code: failCode, message: params.get("message") ?? "" });
      router.replace(`/payment/fail?${q}`);
      return;
    }

    (async () => {
      if (!result) return setError("분석 결과가 없어요. 결제한 창(탭)에서 다시 열어 주세요.");
      // 이미 승인된 주문이면(새로고침 등) 바로 리포트로
      if (result.payment?.orderId === orderId) return router.replace("/report");
      if (!pending || pending.orderId !== orderId) return setError("주문 정보를 찾을 수 없어요.");

      // 금액·상태는 서버가 포트원에 직접 조회해서 확인한다
      const r = await confirmPaymentOnServer({ paymentId: orderId, orderToken: pending.orderToken });
      if (!r.ok) return setError(r.message);
      setPendingOrder(null);
      updateAnalysisResult({ payment: r.payment, deep: { status: "none" } });
      router.replace("/report");
    })();
  }, [result, params, router]);

  if (error) {
    return (
      <div className="mt-6 rounded-2xl border border-line bg-card p-6 text-center">
        <p className="text-3xl" aria-hidden>
          ⚠️
        </p>
        <p className="mt-2 font-bold">결제를 확인하지 못했어요</p>
        <p className="mt-2 text-sm text-muted">{error}</p>
        <p className="mt-3 text-xs text-muted">
          카드에서 돈이 빠져나갔는데 이 화면이 보이면, 결제 내역의 주문번호와 함께 문의해 주세요.
        </p>
        <Link href="/preview" className="mt-4 inline-block font-bold text-brand">
          미리보기로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-10 flex flex-col items-center gap-4 text-center">
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" aria-hidden />
      <p className="text-lg font-black">결제를 확인하고 있어요</p>
      <p className="text-sm text-muted">잠시만 기다려 주세요. 창을 닫지 말아 주세요.</p>
    </div>
  );
}
