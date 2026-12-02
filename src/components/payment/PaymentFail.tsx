"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { setPendingOrder } from "@/lib/chat-store";

const FRIENDLY: Record<string, string> = {
  PAY_PROCESS_CANCELED: "결제를 취소했어요.",
  PAY_PROCESS_ABORTED: "결제가 중단됐어요. 다시 시도해 주세요.",
  REJECT_CARD_COMPANY: "카드사에서 결제를 거절했어요. 다른 카드로 시도해 주세요.",
};

/** 토스 결제창이 실패·취소 시 보내 주는 페이지: /payment/fail?code&message&orderId */
export default function PaymentFail() {
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  // 외부에서 온 메시지는 글자로만 보여 준다 (React가 HTML로 해석하지 않음)
  const message = FRIENDLY[code] ?? params.get("message")?.slice(0, 200) ?? "결제가 완료되지 않았어요.";

  useEffect(() => setPendingOrder(null), []);

  return (
    <div className="mt-6 rounded-2xl border border-line bg-card p-6 text-center">
      <p className="text-3xl" aria-hidden>
        💳
      </p>
      <p className="mt-2 font-bold">결제가 완료되지 않았어요</p>
      <p className="mt-2 text-sm text-muted">{message}</p>
      <p className="mt-3 text-xs text-muted">결제되지 않았으니 요금은 청구되지 않아요.</p>
      <Link href="/preview" className="mt-4 inline-block font-bold text-brand">
        미리보기로 돌아가기
      </Link>
    </div>
  );
}
